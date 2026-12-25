// A sheet of sunlight: 512x512 beams bent by the real surface, landing on the pool floor.
const N:u32=512u; override STEP:u32=1u; override COLOURS:bool=true; const L=2.4; const D=1.2;
@group(0) @binding(0) var surf:texture_2d<f32>;
struct V { @builtin(position) p:vec4f, @location(0) o:vec2f, @location(1) @interpolate(flat) c:vec3f };
@vertex fn vs(@builtin(vertex_index) vi:u32,@builtin(instance_index) ii:u32)->V{
  let q=vi/6u; let k=vi%6u; let cells=(N-2u)/STEP+1u; let cx=q%cells; let cy=q/cells;
  var o=array<vec2u,6>(vec2u(0,0),vec2u(1,0),vec2u(0,1),vec2u(0,1),vec2u(1,0),vec2u(1,1));
  let g=min((vec2u(cx,cy)+o[k])*STEP,vec2u(N-1u)); let s=textureLoad(surf,g,0);
  let uv=(vec2f(g)+.5)/f32(N);
  // Exact Snell refraction of a vertical ray; index differs slightly per colour (Cauchy dispersion)
  let ior=array<f32,3>(1.3295,1.3335,1.3385)[select(1u,ii,COLOURS)];
  let nrm=normalize(vec3f(-s.y,1.,-s.z)); let r=refract(vec3f(0.,-1.,0.),nrm,1./ior);
  let land=uv+r.xz/(-r.y)*(D+s.x*.1)/L;
  var v:V; v.p=vec4f(land.x*2.-1.,1.-land.y*2.,0.,1.); v.o=uv; v.c=select(vec3f(1.),vec3f(f32(ii==0u),f32(ii==1u),f32(ii==2u)),COLOURS); return v;
}
@fragment fn fs(v:V)->@location(0) vec4f{
  let a=dpdx(v.o); let b=dpdy(v.o); let dens=abs(a.x*b.y-a.y*b.x)*1024.*1024.;
  return vec4f(v.c*min(dens,24.),1.);
}

@group(0) @binding(1) var src:texture_2d<f32>; @group(0) @binding(2) var sm:sampler;
@vertex fn full(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{ return vec4f(f32(i&1u)*4.-1.,f32(i>>1u)*4.-1.,0.,1.); }
@fragment fn half(@builtin(position) p:vec4f)->@location(0) vec4f{ return textureSampleLevel(src,sm,p.xy*2./vec2f(textureDimensions(src)),0.); }
