struct V { @builtin(position) p:vec4f };
@vertex fn vs(@builtin(vertex_index) i:u32)->V{ var v:V; v.p=vec4f(f32(i&1u)*4.-1.,f32(i>>1u)*4.-1.,0.,1.); return v; }
@fragment fn fs(v:V)->@location(0) vec4f{
  let q=(v.p.xy/cam.res*2.-1.)*vec2f(1.,-1.); let rd=normalize(cam.fwd+cam.fov*(q.x*cam.aspect*cam.right+q.y*cam.up));
  let j=fract(52.9829189*fract(dot(v.p.xy,vec2f(.06711056,.00583715))));
  return vec4f(world(cam.eye,rd,j,2.*cam.fov/cam.res.y)*mix(1.,.42,cam.dive),1.);
}
