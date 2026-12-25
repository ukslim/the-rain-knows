@group(0) @binding(0) var t0:texture_2d<f32>;
@group(0) @binding(1) var t1:texture_2d<f32>;
@group(0) @binding(2) var sm:sampler;
struct P { a:vec4f, b:vec4f }; @group(0) @binding(3) var<uniform> P0:P; // a: exposure, bloom, vignette, time ; b: fade, desat, res
struct V { @builtin(position) p:vec4f, @location(0) uv:vec2f };
@vertex fn vs(@builtin(vertex_index) i:u32)->V{ var v:V; let q=vec2f(f32(i&1u)*2.,f32(i>>1u)*2.); v.p=vec4f(q*2.-1.,0.,1.); v.uv=vec2f(q.x,1.-q.y); return v; }
@fragment fn down(v:V)->@location(0) vec4f{ let e=1./vec2f(textureDimensions(t0)); var s=vec4f(0.);
  for(var j=-1;j<=1;j++){for(var i=-1;i<=1;i++){ let w=f32((2-abs(i))*(2-abs(j)))/16.; let c=textureSampleLevel(t0,sm,v.uv+vec2f(f32(i),f32(j))*e*1.5,0.); s+=w*clamp(c,vec4f(0.),vec4f(14.)); }} return s; }
@fragment fn up(v:V)->@location(0) vec4f{ let e=1./vec2f(textureDimensions(t0)); var s=vec4f(0.);
  for(var j=-1;j<=1;j++){for(var i=-1;i<=1;i++){ let w=f32((2-abs(i))*(2-abs(j)))/16.; s+=w*textureSampleLevel(t0,sm,v.uv+vec2f(f32(i),f32(j))*e*1.3,0.); }} return s; }
fn agx(c0:vec3f)->vec3f{ // AgX-style filmic curve: keeps bright caustics from clipping to flat white
  let m=mat3x3f(vec3f(.842479,.0423282,.0423757),vec3f(.0784336,.878468,.0784336),vec3f(.0792237,.0791661,.879142));
  var c=clamp((log2(max(m*c0,vec3f(1e-10)))+12.47393)/16.5,vec3f(0.),vec3f(1.)); let x2=c*c; let x4=x2*x2;
  c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232;
  let l=dot(c,vec3f(.2126,.7152,.0722)); c=l+(pow(max(c,vec3f(0.)),vec3f(1.55))-l)*1.5;
  let im=mat3x3f(vec3f(1.19688,-.0528968,-.0529716),vec3f(-.0980208,1.1519,-.0980434),vec3f(-.0990297,-.0989611,1.15107)); return pow(max(im*c,vec3f(0.)),vec3f(2.2)); }
@fragment fn fin(v:V)->@location(0) vec4f{
  var c=textureSampleLevel(t0,sm,v.uv,0.).rgb; let b=textureSampleLevel(t1,sm,v.uv,0.).rgb; c=mix(c,b,P0.a.y);
  let q=v.uv-.5; c*=1.-P0.a.z*smoothstep(.12,.75,dot(q,q)*1.6); c=agx(c*P0.a.x*P0.b.x);
  c=pow(max(c,vec3f(0.)),vec3f(1./2.2)); let g=fract(sin(dot(v.p.xy+P0.a.w*61.,vec2f(12.9898,78.233)))*43758.5453)-.5; return vec4f(c+g*.011,1.);
}

// Edge smoothing for the scene before the drops are laid over it (FXAA-style, on tone-compressed colour so bright rims don't win)
fn sq(uv:vec2f)->vec3f{ let c=max(textureSampleLevel(t0,sm,uv,0.).rgb,vec3f(0.)); return c/(1.+max(c.r,max(c.g,c.b))); }
fn lu(c:vec3f)->f32{ return sqrt(dot(c,vec3f(.299,.587,.114))); }
fn unsq(c:vec3f)->vec4f{ return vec4f(c/max(1.-max(c.r,max(c.g,c.b)),1e-3),1.); }
@fragment fn smoothed(v:V)->@location(0) vec4f{
  let e=1./vec2f(textureDimensions(t0)); let m=sq(v.uv); let l=lu(m);
  let nw=lu(sq(v.uv+vec2f(-.5,-.5)*e)); let ne=lu(sq(v.uv+vec2f(.5,-.5)*e)); let sw=lu(sq(v.uv+vec2f(-.5,.5)*e)); let se=lu(sq(v.uv+vec2f(.5,.5)*e));
  let lo=min(l,min(min(nw,ne),min(sw,se))); let hi=max(l,max(max(nw,ne),max(sw,se))); if(hi-lo<max(.012,hi*.06)){ return unsq(m); }
  var d=vec2f((sw+se)-(nw+ne),(nw+sw)-(ne+se)); let k=1./(min(abs(d.x),abs(d.y))+max((nw+ne+sw+se)*.03,.004)); d=clamp(d*k,vec2f(-8.),vec2f(8.))*e;
  let a=.5*(sq(v.uv-d*.1667)+sq(v.uv+d*.1667)); let b=a*.5+.25*(sq(v.uv-d*.5)+sq(v.uv+d*.5)); let lb=lu(b); if(lb<lo||lb>hi){ return unsq(a); } return unsq(b);
}
