// Cosine series -> height + gradient on a 512 grid (separable, two passes)
struct Mode { m:u32, n:u32, w:f32, gam:f32, g:f32, k2:f32, W2:f32, pad:f32 };
const MM:u32=96u; override BAND:u32=96u; const N:u32=512u; const PI=3.14159265359; const L=2.4;
@group(0) @binding(0) var<storage,read> modes:array<Mode>;
@group(0) @binding(1) var<storage,read> state:array<vec2f>;
@group(0) @binding(2) var<storage,read_write> grid:array<f32>;
@group(0) @binding(3) var<storage,read_write> tmp:array<vec2f>;
@group(0) @binding(4) var<storage,read_write> cs:array<vec2f>;
@group(0) @binding(5) var out:texture_storage_2d<rgba16float,write>;
@compute @workgroup_size(64) fn init(@builtin(global_invocation_id) id:vec3u){ let m=id.x/N; let x=id.x%N; let a=PI*f32(m)*(f32(x)+.5)/f32(N); cs[id.x]=vec2f(cos(a),sin(a)); }
@compute @workgroup_size(64) fn scatter(@builtin(global_invocation_id) id:vec3u){ if(id.x>=arrayLength(&modes)){return;} let md=modes[id.x]; grid[md.n*MM+md.m]=select(0.,state[id.x].x,md.m*md.m+md.n*md.n<BAND*BAND); }
@compute @workgroup_size(8,8) fn rows(@builtin(global_invocation_id) id:vec3u){ let x=id.x; let n=id.y; var s=vec2f(0.);
  if(n>=BAND){return;} let mm=u32(sqrt(f32(BAND*BAND-n*n)))+1u;
  for(var m=0u;m<min(mm,BAND);m++){ let c=cs[m*N+x]; let f=grid[n*MM+m]; s+=f*vec2f(c.x,-PI/L*f32(m)*c.y);} tmp[n*N+x]=s; }
@compute @workgroup_size(8,8) fn cols(@builtin(global_invocation_id) id:vec3u){ var s=vec3f(0.);
  for(var n=0u;n<BAND;n++){ let c=cs[n*N+id.y]; let t=tmp[n*N+id.x]; s+=vec3f(t.x*c.x,t.y*c.x,-PI/L*f32(n)*c.y*t.x);} textureStore(out,id.xy,vec4f(s*vec3f(10.,1.,1.),0.)); }
