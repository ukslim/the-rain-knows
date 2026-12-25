struct Cam { eye:vec3f, fov:f32, right:vec3f, aspect:f32, up:vec3f, time:f32, fwd:vec3f, rate:f32, res:vec2f, s:f32, focus:f32, glow:f32, storm:f32, dive:f32, tail:f32 };
@group(0) @binding(0) var<uniform> cam:Cam;
@group(0) @binding(1) var surf:texture_2d<f32>;
@group(0) @binding(2) var caus:texture_2d<f32>;
@group(0) @binding(3) var samp:sampler;
const PI=3.14159265; const W=1.2; const DEEP=1.2; const RX=4.6; const RY=5.4;
const SUN=vec3f(2.35,1.42,.88); const SKY=vec3f(.72,.90,1.16);
fn h21(p:vec2f)->f32{ var q=fract(vec3f(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
fn vn(p:vec2f)->f32{ let i=floor(p); let f=fract(p); let u=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2f(1.,0.)),u.x),mix(h21(i+vec2f(0.,1.)),h21(i+vec2f(1.,1.)),u.x),u.y); }
fn fbm(p0:vec2f)->f32{ var p=p0; var a=.5; var s=0.; for(var i=0;i<5;i++){ s+=a*vn(p); p=p*2.03+vec2f(17.1,9.2); a*=.5;} return s; }

// ---- cast concrete, lit only by the opening above and the glow of the pool -----------------------
fn irradiance(p:vec3f,n:vec3f)->vec3f{
  let a=vec3f(0.,RY,0.)-p; let ra=dot(a,a); let da=a/sqrt(ra);
  let sky=SKY*1.9*max(dot(n,da)*.92+.08,0.)*max(da.y,.02)*(4.*W*W)/(ra+1.2);
  let b=vec3f(0.,-.1,0.)-p; let rb=dot(b,b); let db=b/sqrt(rb);
  let pool=vec3f(.46,.78,.95)*cam.glow*1.05*max(dot(n,db)*.85+.15,0.)*max(-db.y,.03)*(4.*W*W)/(rb+1.);
  return sky+pool+vec3f(.004,.005,.007);
}
fn concrete(uv:vec2f,seed:f32)->vec2f{ // albedo, wetness
  let c=uv/vec2f(1.8,1.35); let id=floor(c); let f=fract(c); let e=min(f,1.-f)*vec2f(1.8,1.35); let joint=smoothstep(.004,.012,min(e.x,e.y));
  var a=.30+.10*fbm(uv*1.3+seed)+.035*(h21(id+seed)-.5)+.03*(vn(uv*42.)-.5);
  let q=abs(f-.5)*vec2f(1.8,1.35)-vec2f(.55,.38); let hole=smoothstep(.018,.026,length(q)); // tie holes
  let drip=smoothstep(.45,.8,fbm(vec2f(uv.x*3.1+seed,uv.y*.22)));
  a*=mix(.62,1.,joint)*mix(.35,1.,hole)*(1.-.22*drip); return vec2f(a,drip);
}
fn roomHit(ro:vec3f,rd:vec3f)->vec4f{ // exit point of the chamber, face code
  let lo=vec3f(-RX,.0,-RX); let hi=vec3f(RX,RY,RX); let inv=1./rd; let t=max((lo-ro)*inv,(hi-ro)*inv);
  let m=min(t.x,min(t.y,t.z)); var c=0.; if(m==t.y){ c=select(2.,1.,rd.y>0.);} else if(m==t.x){c=3.;} else {c=4.;} return vec4f(ro+rd*m,c);
}
fn matte(ro:vec3f,rd:vec3f)->vec3f{ return chamber(ro,rd,0.); }
fn chamber(ro:vec3f,rd:vec3f,rough:f32)->vec3f{ // the room without its mirror floor; rough blurs the skylight's edge
  let h=roomHit(ro,rd); let p=h.xyz;
  if(h.w==1.&&rough>0.){ let e=smoothstep(vec2f(W+rough),vec2f(W-rough),abs(p.xz)); return SKY*(2.0*e.x*e.y+.10*min(rough,1.)); }
  if(h.w==1.){ if(max(abs(p.x),abs(p.z))<W){ let e=max(abs(p.x),abs(p.z))/W; return SKY*2.3*(1.-.12*e); }
    let c=concrete(p.xz+vec2f(.9,.67),7.); let r=max(abs(p.x),abs(p.z))-W; return c.x*(irradiance(p,vec3f(0.,-1.,0.))+SKY*.12*exp(-r*5.)); }
  if(h.w==2.){ let c=.10+.06*fbm(p.xz*2.); return c*irradiance(p,vec3f(0.,1.,0.)); }
  if(h.w==3.){ let c=concrete(vec2f(p.z,p.y),1.+sign(p.x)); return c.x*irradiance(p,vec3f(-sign(p.x),0.,0.))*(.45+.55*smoothstep(0.,1.2,min(p.y,RY-p.y)+.25)); }
  let c=concrete(vec2f(p.x,p.y),4.+sign(p.z)); return c.x*irradiance(p,vec3f(0.,0.,-sign(p.z)))*(.45+.55*smoothstep(0.,1.2,min(p.y,RY-p.y)+.25));
}
// ---- light under water -----------------------------------------------------------------------------
fn light(p:vec3f,lod:f32)->vec3f{ // sunlight reaching a point in the pool: flat at the surface, focused at the floor
  let d=clamp(-p.y/DEEP,0.,1.); let uv=clamp((p.xz+W)/(2.*W),vec2f(.004),vec2f(.996)); // always inside the box, so no fade at the rim: that drew a hairline
  return mix(vec3f(1.),textureSampleLevel(caus,samp,uv,lod).rgb,d*d);
}
const ABS=vec3f(.21,.06,.03);
fn facing(n:vec3f,rd:vec3f)->vec3f{ // a face turned from the eye would be hidden by its own crest: lean it back into view
  let away=dot(n,-rd); return normalize(n-rd*max(.22-away,0.)*smoothstep(.5,-.1,away)); }
fn landing(eye:vec3f,rd:vec3f)->vec2f{ // floor uv seen along a sight line, through the live surface
  let p=eye-rd*(eye.y/rd.y); let r=refract(rd,facing(waterN(p.xz).xyz,rd),1./1.333); return ((p+r*(DEEP/-min(r.y,-.05))).xz+W)/(2.*W); }
fn under(ro:vec3f,rd:vec3f,jit:f32,lod:f32)->vec3f{
  let inv=1./rd; let t3=max((vec3f(-W,-DEEP,-W)-ro)*inv,(vec3f(W,.0,W)-ro)*inv); let t=max(min(t3.x,min(t3.y,t3.z)),0.); let p=ro+rd*t;
  var c=vec3f(0.); let dn=clamp(-p.y/DEEP,0.,1.);
  if(p.y<-DEEP+.002){
    let g=.80+.09*(fbm(p.xz*5.)-.5)+.03*(vn(p.xz*60.)-.5); let e=W-max(abs(p.x),abs(p.z));
    c=vec3f(.98,.97,.93)*g*(pow(max(light(p,lod),vec3f(0.)),vec3f(1.3+.75*cam.tail))*SUN*(.50+.04*cam.tail)+vec3f(.004,.030,.078)*(1.-.5*exp(-e*7.)));
  } else {
    let u=select(p.x,p.z,abs(p.x)>abs(p.z)); let g=.55+.18*fbm(vec2f(u*2.,p.y*2.)+3.);
    // walls catch the spill of the floor and a grazing rim of sun
    let q=vec3f(p.x*.93,-DEEP,p.z*.93); let spill=textureSampleLevel(caus,samp,(q.xz+W)/(2.*W),max(lod,2.)).rgb;
    c=g*(SUN*(.035+.22*spill*dn*dn)+vec3f(.004,.028,.070));
  }
  c*=exp(-ABS*(t+.6*(-p.y)));
  // sunlight hanging in the water: shafts that lean and gather into the picture
  var s=vec3f(0.); let n=14; let dt=t/f32(n);
  for(var i=0;i<n;i++){ let l=(f32(i)+jit)*dt; let q=ro+rd*l; s+=light(q,max(lod,1.5))*exp(-ABS*(l-q.y))*dt; }
  return c+s*vec3f(.002,.022,.056);
}
fn waterN(p:vec2f)->vec4f{ let s=textureSampleLevel(surf,samp,(p+W)/(2.*W),0.); return vec4f(normalize(vec3f(-s.y,1.,-s.z)),s.x*.1); }
fn fres(c:f32)->f32{ let x=clamp(1.-c,0.,1.); return .02+.98*x*x*x*x*x; }
fn shaft(ro:vec3f,rd:vec3f,tmax:f32)->vec3f{ // mist in the column of daylight
  let inv=1./rd; let a=(vec3f(-W,0.,-W)-ro)*inv; let b=(vec3f(W,RY,W)-ro)*inv; let n=min(a,b); let f=max(a,b);
  let t0=max(max(n.x,max(n.y,n.z)),0.); let t1=min(min(f.x,min(f.y,f.z)),tmax); let l=max(t1-t0,0.);
  let m=ro+rd*(t0+l*.5); let v=.75+.5*fbm(vec2f(m.x*.8+m.z*.6,m.y*.7+cam.s*.25)); var thick=0.; // thins towards the sides, or the column's edge shows as a seam. Three Gauss points integrate it exactly.
  for(var i=-1;i<=1;i++){ let g=(m+rd*l*.5*.7745967*f32(i))/W; let c=max(1.-g.xz*g.xz,vec2f(0.)); thick+=c.x*c.y*select(5.,8.,i==0)/18.; }
  return vec3f(1.05,1.12,1.22)*l*v*thick*1.6*(.008+.008*cam.storm)*(.55+.45*m.y/RY);
}
/** Everything except falling drops. */
fn world(ro:vec3f,rd:vec3f,jit:f32,px:f32)->vec3f{ // px: angular size of a pixel, 0 = don't filter
  var col=vec3f(0.); var tEnd=1e3;
  if(rd.y<0.){
    let t=-ro.y/rd.y; var p=ro+rd*t; let r=max(abs(p.x),abs(p.z)); tEnd=t;
    if(r<W){
      var w=waterN(p.xz); p+=rd*(w.w/rd.y); w=waterN(clamp(p.xz,vec2f(-W),vec2f(W))); p.y=0.;
      let n=facing(w.xyz,rd);
      let f=fres(max(dot(n,-rd),0.)); var rl=reflect(rd,n); rl.y=max(rl.y,.02);
      let q=vec3f(p.x,.001,p.z); col=chamber(q,normalize(rl),.4)*f;
      var lod=0.; if(px>0.){ let a=landing(ro,rd); let dx=landing(ro,normalize(rd+cam.right*px))-a; let dy=landing(ro,normalize(rd+cam.up*px))-a; lod=clamp(.5*log2(max(max(dot(dx,dx),dot(dy,dy))*1048576.,1.))-.25,0.,5.); }
      col+=under(vec3f(p.x,-.0005,p.z),refract(rd,n,1./1.333),jit,lod)*(1.-f);
      col*=mix(.55,1.,smoothstep(0.,.02,W-r));
    } else if(max(abs(p.x),abs(p.z))<RX){
      // honed dark stone, wet from the spray
      let edge=r-W; let wet=smoothstep(1.7,.0,edge+.9*(fbm(p.xz*1.7)-.5)); let g=.085+.06*fbm(p.xz*2.3)+.02*vn(p.xz*70.);
      let j=min(abs(fract(p.x/1.2+.5)-.5),abs(fract(p.z/1.2+.5)-.5))*1.2; let foot=t*cam.fov/cam.res.y*2.6/max(-rd.y,.12); let lip=smoothstep(.0,max(.012,foot),edge);
      col=g*mix(1.,.55,wet)*irradiance(p,vec3f(0.,1.,0.))*mix(.5,1.,smoothstep(.002,.006,j));
      let b=(vec2f(vn(p.xz*9.),vn(p.xz*9.+40.))-.5)*mix(.05,.012,wet); let n=normalize(vec3f(b.x,1.,b.y));
      col+=chamber(p+vec3f(0.,.002,0.),normalize(reflect(rd,n)+vec3f(0.,.001,0.)),1.1)*fres(dot(n,-rd))*mix(.3,1.,wet);
      col=mix(vec3f(.55,.62,.62)*(.10+.5*cam.glow),col,lip*.85+.15);
    } else { col=matte(ro,rd); tEnd=roomHit(ro,rd).w; tEnd=length(roomHit(ro,rd).xyz-ro); }
  } else { col=matte(ro,rd); tEnd=length(roomHit(ro,rd).xyz-ro); }
  return col+shaft(ro,rd,tEnd);
}
