struct Drop { x:f32, y:f32, t:f32, q:f32, r:f32, amul:f32, seed:f32, kind:f32 };  // kind 0 empty, 1 planned, 2 free
struct Mode { m:u32, n:u32, w:f32, gam:f32, g:f32, k2:f32, W2:f32, pad:f32 };
struct U { s0:f32, s1:f32, T:f32, lead:f32, lo:u32, count:u32, nm:u32, dir:f32, budget:f32, bump:f32, lam:f32, pairs:u32, drag:f32, gap:f32, base:u32, p2:f32 };  // nm and pairs count the waves in use; base is where the diagonal ones start
struct Ctl { iter:f32, f:f32, err:f32, loss:f32, hits:atomic<u32>, freeN:atomic<u32>, bump:f32, p1:u32, list:array<u32,4096> };
const MM:u32 = 96u; const CAP:u32 = 16384u; const PI = 3.14159265359; const REFR = 0.3;
@group(0) @binding(0) var<uniform> u:U;
@group(0) @binding(1) var<storage,read> modes:array<Mode>;
@group(0) @binding(2) var<storage,read_write> drops:array<Drop>;
@group(0) @binding(3) var<storage,read_write> state:array<vec2f>;   // (h, quadrature) per mode
@group(0) @binding(4) var<storage,read_write> goal:array<vec2f>;    // (h*, weight)
@group(0) @binding(5) var<storage,read_write> resid:array<f32>;
@group(0) @binding(6) var<storage,read_write> tab:array<vec4f>;     // cos/sin tables, [m*CAP+slot]
@group(0) @binding(7) var<storage,read_write> adam:array<vec4f>;    // [2*i]=m, [2*i+1]=v; from 2*CAP: home x,y,t and how far a drop may stray (metres; 0 = anywhere)
@group(0) @binding(8) var<storage,read_write> ctl:Ctl;

/// the j-th wave in use
fn wave(j:u32)->u32 { return select(j-2u*u.pairs+u.base, j, j<2u*u.pairs); }
fn amp(d:Drop)->f32 { return d.q*d.q*d.amul; }

// ---- live pool: exact analytic evolution, forwards or backwards --------------------------------
@compute @workgroup_size(64) fn findHits(@builtin(global_invocation_id) id:vec3u) {
  let d = drops[id.x]; if (d.kind < .5) { return; }
  let a = min(u.s0,u.s1); let b = max(u.s0,u.s1);
  if (d.t > a && d.t <= b) { let h = atomicAdd(&ctl.hits,1u); if (h < 4096u) { ctl.list[h] = id.x; } }
}
@compute @workgroup_size(64) fn evolve(@builtin(global_invocation_id) id:vec3u) {
  if (id.x >= u.nm) { return; } let j = wave(id.x);
  let md = modes[j]; let dt = u.s1-u.s0; let gam = md.gam+u.drag; let e = exp(-gam*dt); let c = cos(md.w*dt); let s = sin(md.w*dt);
  let z = state[j]; var o = e*vec2f(z.x*c+z.y*s, z.y*c-z.x*s);
  let n = min(atomicLoad(&ctl.hits),4096u);
  for (var i=0u;i<n;i++) {
    let d = drops[ctl.list[i]]; let age = u.s1-d.t;
    let a = -amp(d)*md.g*cos(PI*f32(md.m)*d.x)*cos(PI*f32(md.n)*d.y)*exp(-gam*age-.5*d.r*d.r*md.k2);
    o += u.dir*a*vec2f(sin(md.w*age),cos(md.w*age));
  }
  state[j] = o;
}

// ---- the planner: gradient descent on where, when and how hard each future drop lands ------------
@compute @workgroup_size(64) fn tables(@builtin(global_invocation_id) id:vec3u) {
  if (id.x >= u.count) { return; }
  let i = (u.lo+id.x)%CAP; let d = drops[i];
  let cx = cos(PI*d.x); let sx = sin(PI*d.x); let cy = cos(PI*d.y); let sy = sin(PI*d.y);
  for (var m=0u;m<MM;m++) { let a = PI*f32(m); tab[m*CAP+id.x] = vec4f(cos(a*d.x),sin(a*d.x),cos(a*d.y),sin(a*d.y)); }
}
@compute @workgroup_size(64) fn predict(@builtin(global_invocation_id) id:vec3u) {
  // Mirror-pair modes share frequency and weighting; one trig evaluation serves two modes.
  var j = id.x; let paired = j < u.pairs; if (j >= u.nm-u.pairs) { return; } if (paired) { j *= 2u; } else { j = j-u.pairs+u.base; }
  let md = modes[j]; let dt = u.T-u.s1; let e = exp(-md.gam*dt); let c = cos(md.w*dt); let s = sin(md.w*dt);
  let om = md.m*CAP; let on = md.n*CAP; var h = vec2f(0.);
  for (var i=0u;i<u.count;i++) {
    let d = drops[(u.lo+i)%CAP]; let tau = u.T-d.t;
    if (d.kind < .5 || tau <= 0. || d.t <= u.s1) { continue; }
    let A = tab[om+i]; let B = tab[on+i];
    h -= amp(d)*sin(md.w*tau)*exp(-md.gam*tau-.5*d.r*d.r*md.k2)*vec2f(A.x*B.z, B.x*A.z);
  }
  h *= md.g;
  resid[j] = h.x+e*(state[j].x*c+state[j].y*s)-goal[j].x;
  if (paired) { resid[j+1u] = h.y+e*(state[j+1u].x*c+state[j+1u].y*s)-goal[j+1u].x; }
}
var<workgroup> part:array<vec4f,64>;
@compute @workgroup_size(64) fn measure(@builtin(local_invocation_index) li:u32) {
  var a=vec4f(0.);
  for (var i=li;i<u.nm;i+=64u) { let j=wave(i); let md=modes[j]; let e=resid[j]; let q=md.W2*md.k2*md.k2; a+=vec4f(goal[j].y*e*e, q*e*e, q*goal[j].x*goal[j].x, 0.); }
  part[li]=a; workgroupBarrier(); if (li != 0u) { return; }
  a=vec4f(0.); for (var i=0u;i<64u;i++) { a+=part[i]; }
  ctl.err = sqrt(a.y/max(a.z,1e-20)); ctl.loss = a.x; ctl.iter += 1.;
  // cosine cooling, re-heated whenever someone disturbs the water
  let x = clamp(ctl.iter/u.budget,0.,1.); ctl.bump = max(ctl.bump*.975, u.bump);
  ctl.f = max(.02+.49*(1.+cos(PI*x)), min(ctl.bump, 1.));
}
var<workgroup> pt:array<vec4f,96>;
@compute @workgroup_size(64) fn descend(@builtin(workgroup_id) wg:vec3u, @builtin(local_invocation_index) li:u32) {
  // One workgroup per drop: 64 threads each take a share of the 3,600 mode pairs.
  if (wg.x >= u.count) { return; }
  let i = (u.lo+wg.x)%CAP; var d = drops[i];
  let home = adam[2u*CAP+i]; let tied = home.w > 0.;
  let live = !(d.kind < .5 || d.kind > 1.5 || d.t < u.s1+select(u.lead,.004,tied));
  if (live) { for (var m=li;m<MM;m+=64u) { pt[m] = tab[m*CAP+wg.x]; } }
  workgroupBarrier();
  var g = vec4f(0.); let tau = u.T-d.t; let np = select(0u,u.nm-u.pairs,live);
  for (var p=li;p<np;p+=64u) {
    let paired = p < u.pairs; let j = select(p-u.pairs+u.base, 2u*p, paired);
    let md = modes[j]; let e = 2.*md.g*exp(-md.gam*tau-.5*d.r*d.r*md.k2);
    let e1 = goal[j].y*resid[j]; var e2 = 0.; if (paired) { e2 = goal[j+1u].y*resid[j+1u]; }
    let P=pt[md.m]; let Q=pt[md.n]; let ph=md.w*tau; let s=sin(ph);
    let both=e1*P.x*Q.z+e2*Q.x*P.z; let fm=f32(md.m); let fn_=f32(md.n);
    g += e*vec4f(-both*s, PI*s*(e1*fm*P.y*Q.z+e2*fn_*Q.y*P.z), PI*s*(e1*fn_*P.x*Q.w+e2*fm*Q.x*P.w), both*(md.w*cos(ph)-md.gam*s));
  }
  part[li]=g; workgroupBarrier(); if (li != 0u || !live) { return; }
  g=vec4f(0.); for (var k=0u;k<64u;k++) { g+=part[k]; }
  let a = amp(d);
  var gr = vec4f(g.x*2.*d.q*d.amul + 4.*u.lam*d.q*d.q*d.q/f32(u.count), g.yzw*a);
  let it = ctl.iter;
  let mo = .9*adam[2u*i]+.1*gr; let ve = .985*adam[2u*i+1u]+.015*gr*gr;
  adam[2u*i]=mo; adam[2u*i+1u]=ve;
  let mh = mo/(1.-pow(.9,it)); let vh = ve/(1.-pow(.985,it));
  let st = ctl.f*vec4f(.03,.0015,.0015,.0025)*mh/(sqrt(vh)+1e-12);
  d.q = clamp(abs(d.q-st.x),0.,4.); d.x = clamp(d.x-st.y,.004,.996); d.y = clamp(d.y-st.z,.004,.996);
  if (tied) { // part of a sculpture: stay within a few millimetres of home, and stay big enough to see
    let b = home.w/2.4; d.q = max(d.q,.25); d.x = clamp(d.x,home.x-b,home.x+b); d.y = clamp(d.y,home.y-b,home.y+b); d.t = clamp(d.t-st.w,home.z-home.w/6.2,home.z+home.w/6.2);
  } else { d.t = clamp(d.t-st.w, u.s1+u.lead, u.T-max(.03,u.gap)); }
  drops[i] = d;
}

// "The same storm, a blink out of step": shift every planned drop's landing by up to +-bump seconds. The opposite sign undoes it.
@compute @workgroup_size(64) fn jitter(@builtin(global_invocation_id) id:vec3u) {
  let d = drops[id.x]; if (d.kind < .5 || d.kind > 1.5) { return; }
  drops[id.x].t = d.t + u.bump*(2.*d.seed-1.);
}
// Call off every drop that has not yet entered the room.
@compute @workgroup_size(64) fn cancel(@builtin(global_invocation_id) id:vec3u) { if (drops[id.x].t > u.s1+u.lead) { drops[id.x].kind = 0.; } }
