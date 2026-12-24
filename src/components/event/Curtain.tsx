"use client";

import { useEffect, useRef, type HTMLAttributes, type RefObject } from "react";
import { prefersReduced } from "@/components/motion/kit";

/**
 * Velvet, worked out fold by fold on the graphics card in the event's own colours.
 * The cloth keeps its length: as it is drawn back, the same folds pack tighter and deeper,
 * and the hem trails behind the rail. If the browser cannot draw it, the plain CSS cloth shows.
 */
const VERT = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
const FRAG = `
precision highp float;
uniform vec2 size; uniform float dpr, open, time, half_, stack, folds, side;
uniform vec3 rich, deep, glow, gold; uniform float trim;

float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
// Where the free edge of one curtain hangs at height v (0 top, 1 floor)
float edge(float v, float s){
  float t=clamp(open*1.34-.34*v*v,0.,1.);
  t=t*t*t*(t*(t*6.-15.)+10.);
  float sway=sin(v*4.2+s*2.+time*.5)*(3.+7.*v)*v;
  return mix(half_+14., stack, t)+sway*mix(.55,.35,t);
}
// How far the cloth stands out from the wall, in pixels
float cloth(float x, float v, float e, float s){
  float q=x/e;
  float moving=4.*open*(1.-open);
  q=mix(q,pow(max(q,0.),1.5),moving*.75);
  // Drawn back, folds tuck behind one another, so fewer and fatter ones show
  float back=clamp((half_-e)/max(half_-stack,1.),0.,1.);
  float n_=folds*mix(1.,.52,back);
  float u=q*n_;
  u+=.95*(noise(vec2(u*.42+s*17.,v*.7+s))-.5);
  u+=.34*(noise(vec2(u*1.1+s*31.,v*1.6+time*.05))-.5)*(.3+v);
  u+=.16*moving*sin(v*5.-open*9.);
  u+=.06*sin(time*.6+u*1.3+v*2.)*v;
  float r=abs(sin(3.14159*u));
  float id=floor(u);
  float big=.62+.55*hash(vec2(id,s*9.+3.));
  // Zero in every crease, so neighbouring folds of different sizes meet cleanly
  float h=(sqrt(r*r+.012)-.1095)*(1.17-.3*r)*big;
  // Small gathers that start at the rail and die out on the way down
  float fine=noise(vec2(u*3.1+s*5.,v*1.3));
  h+=.16*fine*(1.-.55*v)+.05*noise(vec2(u*7.,v*2.5+4.));
  return h*(e/n_)*.62;
}
vec4 shade(float x, float y, float e, float s, float px){
  float v=y/size.y;
  float h=cloth(x,v,e,s);
  float hx=cloth(x+1.,v,e,s)-h;
  float hy=cloth(x,v+1.5/size.y,e,s)-h;
  hx=clamp(hx,-2.6,2.6);
  vec3 n=normalize(vec3(-hx,-hy*.8,.8));
  float lx=(size.x*.5-px)/size.x;
  if(side>.5) lx=.35*(side>1.5?-1.:1.);
  vec3 l=normalize(vec3(lx*.9-.22,.35,.78));
  float lam=max(dot(n,l),0.);
  float back=clamp((half_-e)/max(half_-stack,1.),0.,1.);
  float depth=clamp(h/((e/(folds*mix(1.,.52,back)))*.62),0.,1.2);
  float ao=smoothstep(-.12,.7,depth);
  // Velvet is darkest facing you and lights up where the pile turns away
  float pile=pow(1.-n.z,2.1)*smoothstep(-.1,.75,dot(n.xy,normalize(l.xy+vec2(.001))));
  vec3 c=mix(deep*.5,rich*1.04,ao*(.2+.8*lam*lam));
  c+=glow*pile*(.25+.75*ao)*.7;
  // Nap: fine marks brushed down the cloth
  float nap=noise(vec2(x*.55,y*.045)+s*40.)*.6+hash(floor(vec2(x,y)*dpr))*.4;
  c*=.93+.14*nap;
  // Stage light: a warm pool in the middle, dark at the rail and floor
  vec2 d=vec2((px-size.x*.5)/max(size.x*.62,420.),(v-.44)/.62);
  float pool=side>.5?.82:.34+.78*exp(-dot(d,d)*1.25);
  c*=pool*mix(.3,1.,smoothstep(0.,.2,v))*mix(1.,.5,smoothstep(.72,1.05,v));
  // Turned hem on the free edge
  float hem=e-x;
  c*=mix(.55,1.,smoothstep(0.,5.,abs(hem-11.)))*.35+.65;
  c+=glow*.05*smoothstep(9.,4.,hem)*smoothstep(0.,2.,hem)*pool;
  // Twisted gold cord sewn along the free edge
  float across=(hem-trim*.5)/(trim*.5);
  float cord=step(abs(across),1.)*smoothstep(0.,.12,open)*step(.5,trim);
  float round_=sqrt(max(1.-across*across,0.));
  float twist=.5+.5*sin(y*6.283/(trim*1.15)+across*1.9);
  vec3 rope=gold*(.22+.62*round_*twist+.5*pow(round_*twist,6.))*mix(.45,1.,pool);
  c=mix(c,rope*mix(1.,.5,smoothstep(.72,1.05,v)),cord);
  c*=mix(1.,.55,smoothstep(trim+9.,trim,hem)*step(trim,hem)*smoothstep(0.,.12,open)*step(.5,trim));
  float a=smoothstep(-.6,.6,hem);
  // Shadow the cloth throws on the scene behind it
  float sh=.62*exp(-max(-hem,0.)/26.)*step(hem,.6)*smoothstep(0.,.02,open);
  return vec4(c*a, a+(1.-a)*sh);
}
void main(){
  float px=gl_FragCoord.x/dpr, y=size.y-gl_FragCoord.y/dpr, v=y/size.y;
  float el=edge(v,.13), er=edge(v,.71);
  vec4 o;
  if(side>1.5) o=shade(size.x-px,y,er,.71,px);
  else if(side>.5) o=shade(px,y,el,.13,px);
  else {
    vec4 a=shade(px,y,el,.13,px), b=shade(size.x-px,y,er,.71,px);
    o=a+b*(1.-a.a);
  }
  gl_FragColor=o;
}`;

const NAMES = ["size", "dpr", "open", "time", "half_", "stack", "folds", "side", "rich", "deep", "glow", "gold", "trim"] as const;
type Loom = { gl: WebGLRenderingContext; at: Record<(typeof NAMES)[number], WebGLUniformLocation | null> };
let loom: Loom | null | undefined;

/** One drawing context for every curtain on the page; browsers only allow a few. */
function getLoom(): Loom | null {
  if (loom === null || (loom && !loom.gl.isContextLost())) return loom;
  loom = null;
  const gl = document.createElement("canvas").getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl) return null;
  const prog = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.warn("Curtain:", gl.getShaderInfoLog(sh));
      return null;
    }
    gl.attachShader(prog, sh);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(prog, 0, "p");
  const p = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  loom = { gl, at: Object.fromEntries(NAMES.map((k) => [k, gl.getUniformLocation(prog, k)])) as Loom["at"] };
  return loom;
}

let probe: CanvasRenderingContext2D | null = null;
function rgb(css: string): [number, number, number] {
  probe ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!probe) return [0.4, 0.1, 0.05];
  probe.fillStyle = css || "#5a1a08";
  probe.fillRect(0, 0, 1, 1);
  const [r, g, b] = probe.getImageData(0, 0, 1, 1).data;
  return [r / 255, g / 255, b / 255];
}

/** Width of one curtain once it has been drawn back. The opening screen and the hero share it. */
export const stackWidth = (w: number) => Math.min(190, Math.max(44, w * 0.115));
const foldCount = (w: number) => Math.min(9, Math.max(4.5, w / 2 / 78));

export function Curtain({
  side,
  drive,
  rest,
  folds,
  className = "",
  ...rest_
}: {
  side: "both" | "l" | "r";
  /** Set `current` from 0 (closed) to 1 (drawn back). Given, the cloth moves; without it, it is a still. */
  drive?: RefObject<{ open: number }>;
  /** For small previews: the drawn-back width as a share of the whole card. */
  rest?: number;
  folds?: number;
} & HTMLAttributes<HTMLSpanElement>) {
  const box = useRef<HTMLSpanElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const paint = useRef<((now: number) => void) | null>(null);

  useEffect(() => {
    const el = box.current;
    const cv = canvas.current;
    const ctx = cv?.getContext("2d");
    if (!el || !cv || !ctx) return;
    let raf = 0;
    const draw = (now: number) => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      const L = w && h ? getLoom() : null;
      if (!L) return;
      const { gl, at } = L;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const W = Math.round(w * dpr);
      const H = Math.round(h * dpr);
      if (cv.width !== W || cv.height !== H) Object.assign(cv, { width: W, height: H });
      // Curtains of several sizes share this surface, so it only ever grows
      if (gl.canvas.width < W) gl.canvas.width = W;
      if (gl.canvas.height < H) gl.canvas.height = H;
      gl.viewport(0, 0, W, H);
      const css = getComputedStyle(el);
      const rich = rgb(css.getPropertyValue("--ui-rich"));
      const deep = rgb(css.getPropertyValue("--ui-deep"));
      const accent = rgb(css.getPropertyValue("--ui-accent"));
      const stage = side === "both" ? w : window.innerWidth;
      gl.uniform2f(at.size, w, h);
      gl.uniform1f(at.dpr, dpr);
      gl.uniform1f(at.open, drive?.current ? drive.current.open : side === "both" ? 0 : 1);
      gl.uniform1f(at.time, drive ? now / 1000 : 0);
      gl.uniform1f(at.half_, stage / 2);
      gl.uniform1f(at.stack, rest ? w - 8 : stackWidth(stage));
      gl.uniform1f(at.folds, folds ?? foldCount(stage));
      gl.uniform1f(at.side, side === "both" ? 0 : side === "l" ? 1 : 2);
      gl.uniform3fv(at.rich, rich);
      gl.uniform3fv(at.deep, deep);
      gl.uniform3fv(at.glow, rich.map((c, i) => Math.min(1, c * 1.25 + accent[i] * 0.22 + 0.05)));
      gl.uniform3fv(at.gold, accent);
      gl.uniform1f(at.trim, rest ? 5 : w < 500 && side === "both" ? 7 : stage < 700 ? 7 : 11);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(gl.canvas, 0, gl.canvas.height - H, W, H, 0, 0, W, H);
      el.dataset.drawn = "";
    };
    paint.current = draw;
    const ro = new ResizeObserver(() => draw(0));
    ro.observe(el);
    // Moving cloth rests while it is off screen, and hangs at half speed once it is open
    let odd = false;
    const loop = (now: number) => {
      odd = !odd;
      if (odd || side === "both") draw(now);
      raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      if (e.isIntersecting) raf = requestAnimationFrame(loop);
    });
    if (drive && !prefersReduced()) io.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      paint.current = null;
    };
  }, [side, drive, rest, folds]);

  // A new colour pair arrives as CSS variables, so stills repaint with their parent
  useEffect(() => {
    if (!drive) paint.current?.(0);
  });

  return (
    <span
      ref={box}
      {...rest_}
      className={`ev-curtain ${className}`}
      style={rest ? { width: `${rest * 100}%`, ...rest_.style } : rest_.style}
      data-side={side}
      aria-hidden="true"
    >
      <canvas ref={canvas} />
    </span>
  );
}

/** Closed curtains behind a section, dimmed so the words stay easy to read. */
export function VelvetWall() {
  return (
    <span className="ev-clothwall" aria-hidden="true">
      <Curtain side="both" />
    </span>
  );
}
