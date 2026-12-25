struct Drop { x:f32, y:f32, t:f32, q:f32, r:f32, amul:f32, seed:f32, kind:f32 };
@group(0) @binding(4) var<storage,read> drops:array<Drop>;
const FALL=6.2; const CROWN=7u;
struct V { @builtin(position) p:vec4f, @location(0) uv:vec2f, @location(1) @interpolate(flat) c:vec3f, @location(2) @interpolate(flat) k:vec4f, @location(3) w:vec3f };
fn proj(w:vec3f)->vec3f{ let d=w-cam.eye; let z=dot(d,cam.fwd); return vec3f(dot(d,cam.right)/(z*cam.fov*cam.aspect),dot(d,cam.up)/(z*cam.fov),z); }
@vertex fn vs(@builtin(vertex_index) vi:u32,@builtin(instance_index) ii:u32)->V{
  var v:V; v.p=vec4f(0.,0.,2.,1.); let part=ii%CROWN; let d=drops[ii/CROWN]; if(d.kind<.5){return v;}
  let dt=d.t-cam.s; let xz=vec2f(d.x,d.y)*2.*W-W; let size=.0062*pow(clamp(d.q*d.q*(select(1.,8.,d.kind<1.5)),.12,2.4),.33)*(d.r/.022);
  var a:vec3f; var b:vec3f; var r=size*mix(1.,.46,smoothstep(0.,.6,cam.rate)); var alpha=1.; let shutter=cam.rate*.030;
  if(part==0u){ if(dt<0.||dt*FALL>RY-.02){return v;} a=vec3f(xz.x,dt*FALL,xz.y); b=a+vec3f(0.,FALL*shutter,0.); }
  else { // crown of spray thrown up by the impact, a pure function of time so it un-splashes too
    let age=-dt; if(age<=0.||age>.42){return v;} let f=f32(part); let s=fract(d.seed*vec3f(17.3,91.7,53.1)*(f+.37)); let an=6.2832*(f/6.+d.seed+.1*s.x);
    let vy=.55+1.15*s.y*(d.r/.022); let vr=.18+.35*s.z; let y=vy*age-4.905*age*age; if(y<0.){return v;}
    a=vec3f(xz.x+cos(an)*vr*age,y,xz.y+sin(an)*vr*age); b=a-vec3f(cos(an)*vr,vy-9.81*age,sin(an)*vr)*shutter; r=size*(.14+.2*s.x); }
  let pa=proj(a); let pb=proj(b); if(pa.z<.06||pb.z<.06){return v;}
  let px=2./(cam.res.y); let rs=r/(pa.z*cam.fov); let coc=abs(1./pa.z-1./cam.focus)*.0085/cam.fov; let R=max(rs+coc,px*.55);
  alpha=(rs*rs)/(R*R);
  let sa=pa.xy*vec2f(cam.aspect,1.); let sb=pb.xy*vec2f(cam.aspect,1.); let ax=sb-sa; let len=length(ax); let u=select(vec2f(0.,1.),ax/max(len,1e-6),len>1e-5); let n=vec2f(-u.y,u.x);
  alpha*=mix(1.,R*2./(R*2.+len),.62);
  let c=array<vec2f,6>(vec2f(-1.,-1.),vec2f(1.,-1.),vec2f(-1.,1.),vec2f(-1.,1.),vec2f(1.,-1.),vec2f(1.,1.))[vi];
  let q=select(sa,sb,c.y>0.)+n*c.x*R+u*c.y*R; v.p=vec4f(q/vec2f(cam.aspect,1.),.5,1.);
  v.uv=vec2f(c.x,select(c.y,c.y+len/R,c.y>0.)); v.c=a; v.k=vec4f(r,alpha,len/R,coc/R); v.w=vec3f(u,0.); return v;
}
@fragment fn fs(v:V)->@location(0) vec4f{
  let y=v.uv.y-clamp(v.uv.y,0.,v.k.z); let q=vec2f(v.uv.x,y); let d2=dot(q,q); if(d2>1.){discard;}
  let blur=v.k.w; let edge=mix(smoothstep(1.,.82,d2),smoothstep(1.,.75,d2),blur);
  // a real little ball lens: refract in, refract out, look at the world through it
  let u=v.w.xy; let s=vec2f(-u.y,u.x)*q.x*.985+u*q.y*.985; let nz=sqrt(max(1.-dot(s,s),0.)); let view=normalize(v.c-cam.eye);
  let sr=normalize(cross(view,cam.up)); let su=cross(sr,view); let n=normalize(sr*s.x+su*s.y-view*nz);
  let r1=refract(view,n,1./1.333); let n2=normalize(n+r1*(-2.*dot(n,r1))); var r2=refract(r1,-n2,1.333); if(dot(r2,r2)<.1){r2=reflect(r1,-n2);}
  let f=fres(nz); var col=world(v.c,normalize(r2),.5,0.)*(1.-f)+matte(v.c,reflect(view,n))*f;
  let hs=pow(clamp(dot(n,normalize(vec3f(0.,1.001,0.)-view)),0.,1.),90.); col+=vec3f(1.7,1.5,1.25)*hs*9.; // daylight pours down the shaft: every drop carries a bright cap and a glowing rim
  col+=SKY*.24+vec3f(1.5,1.45,1.35)*.8*pow(clamp(1.-nz,0.,1.),2.2)*(.35+.65*max(n.y,0.));
  // A falling drop is a smear of light, not a glass rod: as time speeds up the lens dissolves into a soft, tapered streak.
  let streak=smoothstep(.02,.38,v.k.z); let along=clamp((v.uv.y+1.)/(v.k.z+2.),0.,1.);
  let ends=pow(max(sin(PI*pow(along,mix(1.,.8,smoothstep(1.,6.,v.k.z)))),0.),mix(1.6,.7,smoothstep(1.,6.,v.k.z)));
  let soft=exp(-3.4*v.uv.x*v.uv.x)*(1.-v.uv.x*v.uv.x)*ends*1.15;
  let glow=SKY*.62+vec3f(1.,.93,.82)*.42; col=mix(col,glow,streak); let a=mix(edge,soft,streak)*v.k.y*mix(1.,1.25,streak);
  return clamp(vec4f(col,1.)*a,vec4f(0.),vec4f(20.));
}
