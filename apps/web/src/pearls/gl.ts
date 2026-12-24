// WebGL2 drawing: a woven cloth, soft shadows and up to a few thousand pearls.
// Every pearl is one instanced quad shaded as a sphere, so there is no mesh and
// no 3D library. Positions are CSS pixels.

/** Floats per pearl: x, y, height above the cloth, radius, tone, alpha, seed, ring. */
export const STRIDE = 8;

const VERT_HEAD = `#version 300 es
precision highp float;
layout(location=0) in vec2 q;
layout(location=1) in vec4 a;
layout(location=2) in vec4 b;
uniform vec2 uSize;
uniform vec3 uLight;
vec4 clip(vec2 p){ return vec4(p.x/uSize.x*2.-1., 1.-p.y/uSize.y*2., 0., 1.); }
`;

const PEARL_VERT = `${VERT_HEAD}
out vec2 v; flat out float vTone; flat out float vAlpha; flat out float vSeed; flat out float vRing; flat out float vR;
void main(){
  float grow = 1. + a.z*.0011;
  float r = a.w*grow;
  float pad = b.w>0. ? 1.+7./max(r,1.) : 1.+1.5/max(r,1.);
  v = q*pad;
  vTone=b.x; vAlpha=b.y; vSeed=b.z; vRing=b.w; vR=r;
  gl_Position = clip(a.xy - vec2(0., a.z*.35) + q*r*pad);
}`;

const PEARL_FRAG = `#version 300 es
precision highp float;
in vec2 v; flat in float vTone; flat in float vAlpha; flat in float vSeed; flat in float vRing; flat in float vR;
uniform vec3 uLight; uniform vec3 uCloth; uniform float uNight; uniform float uDpr;
out vec4 o;
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
// An arched window, the way it curls across a pearl. Returns coverage.
float window(vec2 p, float soft, float bars){
  p*=vec2(1.25,1.);
  float body = max(abs(p.x)-.30, max(-p.y-.42, p.y-.10));
  float arch = max(length(p-vec2(0.,.10))-.30, .10-p.y);
  float d = min(body, arch);
  float w = 1.-smoothstep(-soft,soft,d);
  float bar = smoothstep(.012,.012+soft, abs(p.x)) * smoothstep(.012,.012+soft, abs(p.y+.12));
  return w*mix(1.,bar,.6*bars);
}
void main(){
  float d=length(v);
  float px=1./(vR*uDpr);
  float cov=1.-smoothstep(1.-px*1.2,1.+px*.6,d);
  vec3 col=vec3(0.); 
  if(d<1.3){
    float dd=min(d,.9995);
    vec3 N=vec3(v.x,-v.y,0.)*(dd/max(d,1e-4)); N.z=sqrt(1.-dd*dd);
    // Growth ripples in the nacre, only worth it on pearls big enough to show them.
    float big=smoothstep(18.,70.,vR);
    vec2 sp=N.xy*2.2+vSeed*17.;
    float rip=noise(sp*1.7)+.5*noise(sp*4.1);
    vec3 n=normalize(N+big*.012*vec3(noise(sp*2.+3.)-.5,noise(sp*2.+9.)-.5,0.));
    vec3 L=normalize(uLight);
    vec3 R=2.*n.z*n-vec3(0.,0.,1.);
    float wrap=clamp(dot(n,L)*.5+.5,0.,1.);
    float fres=pow(1.-n.z,3.);

    float up=smoothstep(.0,.35,vTone), dn=smoothstep(.0,.35,-vTone), m=abs(vTone);
    // Body colours: white pearls, black pearls, and dull grey for unchanged.
    vec3 white=mix(vec3(.80,.755,.74),vec3(1.0,.985,.965),smoothstep(.4,1.,m));
    vec3 black=mix(vec3(.205,.215,.235),vec3(.035,.042,.055),smoothstep(.4,1.,m));
    vec3 grey=vec3(.50,.465,.47);
    vec3 body=mix(mix(grey,white,up),black,dn);

    // Orient: the slow colour drift under a pearl's skin.
    float film=n.z*2.4+rip*.35*big+vSeed*.8+dot(n.xy,vec2(.35,-.6));
    vec3 orient=cos(6.2831*(film*vec3(.55,.60,.68)+vec3(.02,.36,.66)));
    vec3 c=body*(.30+.86*pow(wrap,1.25));
    c+=orient*mix(.018+.030*up, .050, dn)*(.35+.65*(1.-n.z));
    // Light held inside white pearls keeps the shaded side from going dead.
    c+=body*(.13*up)*(1.-wrap);
    // Red light coming back up off the cloth.
    float under=clamp(-n.y*.55-n.x*.18+.35,0.,1.);
    c+=uCloth*under*(.18+.9*fres)*mix(.8,.75,dn);
    c*=1.-.45*smoothstep(.72,1.,d)*(1.-.5*under);
    // Sky glow and the window.
    float sky=pow(clamp(dot(R,L),0.,1.),3.);
    c+=vec3(1.,.97,.93)*sky*mix(.13,.20,dn);
    // On pearls just big enough for a name the window slides to the rim, clear of the letters.
    float named=smoothstep(20.,24.,vR)*(1.-smoothstep(45.,100.,vR));
    vec3 W=normalize(uLight*vec3(1.5,1.5,mix(.42,-.34,named)));
    vec3 X=normalize(vec3(W.z,0.,-W.x)); vec3 Y=cross(W,X);
    vec2 wp=vec2(dot(R,X),dot(R,Y))/max(.25,dot(R,W));
    float win=dot(R,W)>0.?window(wp*mix(1.05,1.7,named),mix(.22,.05,big),smoothstep(34.,60.,vR)):0.;
    c+=vec3(1.,.985,.96)*win*mix(.62,.72,dn);
    c+=vec3(.9,.93,1.)*fres*mix(.05,.16,dn);
    c*=mix(1.,.86,uNight);
    col=c;
  }
  // Brass ring around the chosen pearl.
  float ring=0.;
  if(vRing>0.){
    float w=2.2/vR, g=1.+3.6/vR;
    ring=(1.-smoothstep(w*.5,w*.5+px*1.5,abs(d-g)))*vRing;
  }
  vec3 brass=vec3(.94,.74,.36);
  float al=max(cov,ring);
  vec3 outc=ring>0.&&cov<.999?mix(brass,col,cov):col;
  o=vec4(outc*al,al)*vAlpha;
}`;

const SHADOW_VERT = `${VERT_HEAD}
out vec2 v; flat out float vA; flat out float vS;
void main(){
  float r=a.w; float lift=a.z;
  vec2 off=vec2(-uLight.x,uLight.y)*(r*.42+lift*.42);
  float s=r*1.62+lift*.10+1.;
  v=q; vS=clamp(lift/260.,0.,1.);
  vA=b.y*mix(.62,.10,vS)*smoothstep(0.,3.5,r);
  gl_Position=clip(a.xy+off+q*s);
}`;
const SHADOW_FRAG = `#version 300 es
precision highp float;
in vec2 v; flat in float vA; flat in float vS; uniform float uNight; out vec4 o;
void main(){
  float d=length(v);
  float k=pow(1.-smoothstep(mix(.18,.0,vS),1.,d),1.5);
  o=vec4(vec3(.09,.0,.015)*(1.-uNight)*k*vA,k*vA);
}`;

const CLOTH_VERT = `#version 300 es
layout(location=0) in vec2 q; void main(){ gl_Position=vec4(q,0.,1.); }`;
const CLOTH_FRAG = `#version 300 es
precision highp float;
uniform vec2 uSize; uniform float uDpr; uniform vec3 uCloth; uniform float uNight; out vec4 o;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*noise(p); p=mat2(.8,.6,-.6,.8)*p*2.03; a*=.5; } return s; }
// Height of the cloth: slow ripples, plus the creases left by folding it away.
float fold(vec2 p){
  float h=fbm(p*.0021+vec2(3.1,8.4))*34.+fbm(p*.0062)*7.;
  vec2 g=vec2(430.,390.);
  vec2 w=p+vec2(noise(p*.005)*26.,noise(p*.005+7.)*26.);
  vec2 e=abs(fract(w/g+.37)-.5)*g;
  vec2 cr=min(e,vec2(60.));
  h+=1.9*(exp(-cr.x*.10)+exp(-cr.y*.10));
  return h;
}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uSize.y*uDpr-gl_FragCoord.y)/uDpr;
  // Slope from screen derivatives: one height lookup instead of four.
  float H=fold(p);
  vec2 g=vec2(dFdx(H),-dFdy(H))*uDpr;
  float light=1.-dot(g,vec2(.62,.78))*1.5;
  // Plain weave: over and under, with uneven hand-spun yarn.
  vec2 t=p/2.1+g*3.;
  vec2 id=floor(t); vec2 f=fract(t)-.5;
  float over=mod(id.x+id.y,2.);
  float warp=cos(f.x*3.1416), weft=cos(f.y*3.1416);
  float yarn=mix(warp,weft,over);
  float slub=mix(noise(vec2(id.x*1.7,p.y*.045)),noise(vec2(p.x*.045,id.y*1.7)),over);
  float weave=.85+.15*yarn; weave*=.90+.20*slub; weave*=.96+.08*hash(id);
  vec2 c=(p/uSize-vec2(.40,.34))*vec2(1.,1.05);
  float pool=1.10-.62*smoothstep(.05,1.05,length(c));
  vec3 col=uCloth*weave*clamp(light,.45,1.5)*pool*1.12;
  col+=vec3(1.,.72,.6)*pow(clamp(light-1.,0.,1.),1.4)*.07;
  col+=(hash(gl_FragCoord.xy)-.5)/255.;
  o=vec4(col,1.);
}`;

/**
 * Compiles without waiting. Drivers can take a second or more over a shader, so
 * nothing asks for the result until ready() says it is there; asking early would
 * freeze the page.
 */
function program(gl: WebGL2RenderingContext, vs: string, fs: string) {
  const p = gl.createProgram()!;
  const shaders = ([[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const).map(([type, src]) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(p, s);
    return s;
  });
  gl.linkProgram(p);
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const cache = new Map<string, WebGLUniformLocation | null>();
  let done = false;
  return {
    p,
    ready() {
      if (done) return true;
      if (parallel && !gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR)) return false;
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) {
        throw new Error([gl.getProgramInfoLog(p), ...shaders.map((s) => gl.getShaderInfoLog(s))].filter(Boolean).join("\n"));
      }
      return (done = true);
    },
    u(name: string) {
      if (!cache.has(name)) cache.set(name, gl.getUniformLocation(p, name));
      return cache.get(name)!;
    },
  };
}

export type Look = { cloth: [number, number, number]; night: boolean };

export interface Painter {
  /** False while shaders are still compiling. Throws if they failed. */
  ready(): boolean;
  cloth(target: CanvasRenderingContext2D, w: number, h: number, dpr: number, look: Look): void;
  pearls(data: Float32Array, count: number, w: number, h: number, dpr: number, light: [number, number, number], look: Look): void;
  dispose(): void;
}

export function glPainter(canvas: HTMLCanvasElement): Painter | null {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const pearl = program(gl, PEARL_VERT, PEARL_FRAG);
  const shadow = program(gl, SHADOW_VERT, SHADOW_FRAG);
  const cloth = program(gl, CLOTH_VERT, CLOTH_FRAG);
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const inst = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, inst);
  for (const [loc, off] of [
    [1, 0],
    [2, 16],
  ] as const) {
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, STRIDE * 4, off);
    gl.vertexAttribDivisor(loc, 1);
  }

  const size = (w: number, h: number, dpr: number) => {
    const W = Math.round(w * dpr);
    const H = Math.round(h * dpr);
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
    gl.viewport(0, 0, W, H);
  };

  return {
    ready: () => [cloth, shadow, pearl].every((x) => x.ready()),
    cloth(target, w, h, dpr, look) {
      size(w, h, dpr);
      gl.disable(gl.BLEND);
      gl.useProgram(cloth.p);
      gl.uniform2f(cloth.u("uSize"), w, h);
      gl.uniform1f(cloth.u("uDpr"), dpr);
      gl.uniform3fv(cloth.u("uCloth"), look.cloth);
      gl.uniform1f(cloth.u("uNight"), look.night ? 1 : 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      target.canvas.width = canvas.width;
      target.canvas.height = canvas.height;
      target.drawImage(canvas, 0, 0);
    },
    pearls(data, count, w, h, dpr, light, look) {
      size(w, h, dpr);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (count === 0) return;
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindBuffer(gl.ARRAY_BUFFER, inst);
      gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, count * STRIDE), gl.DYNAMIC_DRAW);
      for (const prog of [shadow, pearl]) {
        gl.useProgram(prog.p);
        gl.uniform2f(prog.u("uSize"), w, h);
        gl.uniform3fv(prog.u("uLight"), light);
        gl.uniform3fv(prog.u("uCloth"), look.cloth);
        gl.uniform1f(prog.u("uNight"), look.night ? 1 : 0);
        gl.uniform1f(prog.u("uDpr"), dpr);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      }
    },
    dispose() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}

/** Plain canvas version for browsers without WebGL2: same table, simpler pearls. */
export function flatPainter(canvas: HTMLCanvasElement): Painter {
  const ctx = canvas.getContext("2d")!;
  const rgb = (c: number[], f = 1) => `rgb(${c.map((v) => Math.round(Math.min(1, v * f) * 255)).join(" ")})`;
  return {
    ready: () => true,
    cloth(target, w, h, dpr, look) {
      target.canvas.width = Math.round(w * dpr);
      target.canvas.height = Math.round(h * dpr);
      const g = target.createRadialGradient(w * dpr * 0.4, h * dpr * 0.3, 0, w * dpr * 0.4, h * dpr * 0.3, Math.max(w, h) * dpr);
      g.addColorStop(0, rgb(look.cloth, 1.1));
      g.addColorStop(1, rgb(look.cloth, 0.55));
      target.fillStyle = g;
      target.fillRect(0, 0, target.canvas.width, target.canvas.height);
    },
    pearls(data, count, w, h, dpr) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (let i = 0; i < count; i++) {
        const [x, y0, z, r, tone, alpha, , ring] = data.subarray(i * STRIDE, (i + 1) * STRIDE) as unknown as number[];
        if (!r || r < 0.2) continue;
        const y = y0! - z! * 0.35;
        const base = tone! > 0 ? [0.96, 0.94, 0.92] : tone! < 0 ? [0.09, 0.1, 0.12] : [0.52, 0.49, 0.49];
        ctx.globalAlpha = alpha!;
        const g = ctx.createRadialGradient(x! - r * 0.35, y - r * 0.4, r * 0.05, x!, y, r);
        g.addColorStop(0, "#fff");
        g.addColorStop(0.25, rgb(base));
        g.addColorStop(1, rgb(base, 0.6));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x!, y, r, 0, 7);
        ctx.fill();
        if (ring) {
          ctx.strokeStyle = "#efbd5c";
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    },
    dispose() {},
  };
}
