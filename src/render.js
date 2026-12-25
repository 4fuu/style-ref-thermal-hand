const vertex = `#version 300 es
out vec2 uv;
void main(){
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv = vec2(p.x,1.-p.y);
  gl_Position = vec4(2.*p-1.,0.,1.);
}`;

const fragment = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 pixel;
uniform sampler2D shape0, shape1, heat0, heat1, camera;
uniform vec2 scale, center, velocity, pointer;
uniform float phase, fold, clock, warmth;
uniform bool live;
uniform vec3 waves[4];

vec3 spectrum(float t){
  return .52+.47*cos(6.28318*(t+vec3(.03,.33,.63)));
}

void main(){
  vec2 p=(uv-.5)*scale;
  float k=clamp(fold,0.,1.);
  vec2 q=p-center*k;
  vec2 axis=velocity/(.001+length(velocity));
  q-=axis*dot(axis,q)*min(.24,length(velocity)*.055)*k;
  float r=length(q);
  float radius=.10+.007*sin(clock*6.)+.035*(fold-k);
  vec2 warp=q;
  warp.y/=1.-.53*k-.92*min(0.,fold);
  warp.x/=1.-.22*k+.36*min(0.,fold);
  vec2 st=warp+.5;
  vec3 bg=vec3(.0196,.0118,.0275);
  vec2 silhouette=vec2(st.x,min(st.y,.766));
  float d=mix(texture(shape0,silhouette).r,texture(shape1,silhouette).r,phase);
  d=(d*255.-96.)/1440.;
  if(live) d=(texture(camera,st).r-.44)*.064;
  d=min(d,.5-max(abs(warp.x),abs(warp.y)));
  d=mix(d,radius-r,k*k*(3.-2.*k));
  float aa=max(.00065,fwidth(d)*.75);
  if(d<-.035){pixel=vec4(bg,1.);return;}
  vec3 c=mix(texture(heat0,st).rgb,texture(heat1,st).rgb,phase);
  c=clamp((c-.35)*1.13+.35,0.,1.);
  if(live){
    float t=warp.y*.87+.19*sin(6.*warp.x+clock*1.5)+clock*.11;
    c=spectrum(t+.24*exp(-max(d,0.)*90.))*(.76+.23*sin(9.*warp.y-clock));
  }
  float t=r/radius+.14*sin(17.*q.y+clock*4.)+.08*cos(20.*q.x-clock*3.);
  vec3 orb=mix(vec3(.29,1.,.8),vec3(.025,.012,.10),smoothstep(.26,.72,t));
  orb=mix(orb,vec3(1.,.22,.48),smoothstep(.65,1.13,t));
  orb=mix(orb,orb.brg,.5+.5*sin(clock*2.));
  c=mix(c,orb,k*k);
  float touch=exp(-55.*dot(p-pointer,p-pointer))*warmth;
  c=mix(c,spectrum(.55+touch*.58+clock*.2),touch*.75);
  for(int i=0;i<4;i++){
    float age=clock-waves[i].z;
    float x=length(p-waves[i].xy)-age*.42;
    float w=exp(-x*x*125.-age*1.8);
    c=mix(c,spectrum(7.*x+age*.34)*(.62+.38*cos(78.*x)),w);
  }
  float edge=exp(-abs(d)*180.);
  c+=edge*(vec3(.09,.16,.23)+.23*c.gbr);
  float fade=mix(1.-smoothstep(.275,.37,warp.y),1.,k);
  vec3 color=mix(bg,c,fade*smoothstep(-aa,aa,d));
  color+=.065*c*exp(-abs(d)*119.)*fade;
  pixel=vec4(color,1.);
}`;

export function renderer(canvas, data) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false });
  if (!gl) throw Error('WebGL 2 is required');
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const u = {};
  for (
    let i = 0;
    i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    i++
  ) {
    const name = gl.getActiveUniform(program, i).name.split('[')[0];
    u[name] = gl.getUniformLocation(program, name);
  }
  for (const [unit, name] of [
    'shape0',
    'heat0',
    'shape1',
    'heat1',
    'camera',
  ].entries()) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.uniform1i(u[name], unit);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, axis, gl.CLAMP_TO_EDGE);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.R8,
      1,
      1,
      0,
      gl.RED,
      gl.UNSIGNED_BYTE,
      null,
    );
  }
  const maskSize = 240 * 240,
    stride = maskSize + 72 * 72 * 3;
  const last = [-1, -1];
  return ({
    frames,
    phase,
    clock,
    fold,
    center,
    velocity,
    scale,
    pointer,
    warmth,
    waves,
    mask,
  }) => {
    frames.forEach((frame, i) => {
      if (last[i] === frame) return;
      last[i] = frame;
      gl.activeTexture(gl.TEXTURE0 + i * 2);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.R8,
        240,
        240,
        0,
        gl.RED,
        gl.UNSIGNED_BYTE,
        data,
        frame * stride,
      );
      gl.activeTexture(gl.TEXTURE0 + i * 2 + 1);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGB8,
        72,
        72,
        0,
        gl.RGB,
        gl.UNSIGNED_BYTE,
        data,
        frame * stride + maskSize,
      );
    });
    if (mask) {
      gl.activeTexture(gl.TEXTURE4);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mask);
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1i(u.live, !!mask);
    gl.uniform1f(u.phase, phase);
    gl.uniform1f(u.clock, clock);
    gl.uniform1f(u.fold, fold);
    gl.uniform1f(u.warmth, warmth);
    gl.uniform2fv(u.center, center);
    gl.uniform2fv(u.velocity, velocity);
    gl.uniform2fv(u.scale, scale);
    gl.uniform2fv(u.pointer, pointer);
    gl.uniform3fv(u.waves, waves);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
