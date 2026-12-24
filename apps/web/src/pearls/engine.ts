import { flatPainter, glPainter, STRIDE, type Look, type Painter } from "./gl";
import type { Pearl } from "./layout";
import { tick } from "./sound";

// Moves and draws the pearls. A scene says where pearls belong; the engine drops
// new ones onto the cloth, rolls the rest across and lets removed ones fall
// through. It only runs while something is moving.

export type DrawState = { w: number; h: number; /** 0 → 1 as the scene settles in. */ appear: number; /** Beam angle, radians. */ beam: number; look: Look; /** Where a pearl is right now, on its way or not. */ at: (id: string) => { x: number; y: number; r: number } | undefined };
export type Scene = {
  /** Changes when the drawing under/over the pearls should fade in again. */
  key: string;
  pearls: Pearl[];
  /** Company names on pearls large enough to hold them. */
  engrave?: boolean;
  /** Pearls slide slowly between places instead of hopping; for scenes that change continuously. */
  glide?: boolean;
  under?: (ctx: CanvasRenderingContext2D, s: DrawState) => void;
  over?: (ctx: CanvasRenderingContext2D, s: DrawState) => void;
  beam?: { angle: number; /** Vertical and sideways shift of each pan at a beam angle. */ shift: (angle: number, pan: 0 | 1) => { x: number; y: number } };
};

type Body = Pearl & {
  cx: number;
  cy: number;
  cz: number;
  vx: number;
  vy: number;
  vz: number;
  cr: number;
  ct: number;
  alpha: number;
  delay: number;
  hop: number;
  speed: number;
  seed: number;
  leaving: boolean;
};

const GRAVITY = 2600;
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10007) / 10007;
}

export class PearlEngine {
  private painter: Painter;
  private bodies = new Map<string, Body>();
  private order: Body[] = [];
  private data = new Float32Array(STRIDE * 1024);
  private scene: Scene | null = null;
  private w = 0;
  private h = 0;
  private dpr = 1;
  private raf = 0;
  private last = 0;
  private appear = 0;
  private beam = 0;
  private beamV = 0;
  private light: [number, number, number] = [-0.48, 0.62, 0.95];
  private lightTo: [number, number] = [-0.48, 0.62];
  private hand: { x: number; y: number; vx: number; vy: number } | null = null;
  private clothDirty = true;
  private marked = new Set<string>();
  private look: Look = { cloth: [0.6, 0.1, 0.18], night: false };

  constructor(
    private readonly layers: {
      cloth: HTMLCanvasElement;
      under: HTMLCanvasElement;
      pearls: HTMLCanvasElement;
      over: HTMLCanvasElement;
    },
  ) {
    this.painter = this.makePainter();
    layers.pearls.addEventListener("webglcontextlost", this.onLost);
    layers.pearls.addEventListener("webglcontextrestored", this.onRestored);
  }

  private makePainter(): Painter {
    return glPainter(this.layers.pearls) ?? flatPainter(this.layers.pearls);
  }

  /** A canvas that has held a WebGL context can't switch to 2D, so swap in a fresh one. */
  private useFlat(why: unknown) {
    console.warn("WebGL pearls unavailable, using the simple renderer.", why);
    const old = this.layers.pearls;
    const fresh = old.cloneNode() as HTMLCanvasElement;
    old.replaceWith(fresh);
    this.layers.pearls = fresh;
    this.painter = flatPainter(fresh);
  }
  private onLost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  };
  private onRestored = () => {
    this.painter = this.makePainter();
    this.clothDirty = true;
    this.wake();
  };

  resize(w: number, h: number) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (w === this.w && h === this.h && dpr === this.dpr) return;
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.clothDirty = true;
    this.wake();
  }

  setLook(look: Look) {
    this.look = look;
    this.clothDirty = true;
    this.wake();
  }

  /** Draw again, for example once the typeface has arrived. */
  redraw() {
    this.wake();
  }

  setMarked(ids: string[]) {
    this.marked = new Set(ids);
    this.wake();
  }

  setScene(scene: Scene) {
    const calm = reducedMotion();
    const first = this.bodies.size === 0;
    if (this.scene?.key !== scene.key) this.appear = calm ? 1 : 0;
    this.scene = scene;
    const next = new Set<string>();
    const cx = this.w / 2;
    for (const p of scene.pearls) {
      next.add(p.id);
      const old = this.bodies.get(p.id);
      if (old && !old.leaving) {
        const far = Math.hypot(p.x - old.x, p.y - old.y);
        Object.assign(old, p);
        old.hop = far > 40 && !scene.glide ? Math.min(90, far * 0.14) : 0;
        old.pan = p.pan;
        if (calm) this.settle(old);
        continue;
      }
      const seed = hash(p.id);
      const b: Body = {
        ...p,
        cx: p.x + (seed - 0.5) * 60 + (first ? (cx - p.x) * 0.25 : 0),
        cy: p.y + (hash(p.id + "y") - 0.5) * 40,
        cz: (500 + seed * 700) * Math.min(1, this.w / 900),
        vx: 0,
        vy: 0,
        vz: 0,
        cr: p.r,
        ct: p.tone,
        alpha: 0,
        // Big pearls land first, then the small ones rain down around them.
        delay: p.id.startsWith("day:") ? 0.15 + (p.x / Math.max(1, this.w)) * 0.8 : first ? 0.15 + seed * 1.1 + Math.max(0, 0.5 - p.r / 60) : seed * 0.35,
        hop: 0,
        speed: 6 + seed * 3,
        seed,
        leaving: false,
      };
      if (calm) this.settle(b);
      this.bodies.set(p.id, b);
    }
    for (const [id, b] of this.bodies) {
      if (next.has(id)) continue;
      if (calm) this.bodies.delete(id);
      else if (!b.leaving) {
        b.leaving = true;
        b.delay = b.seed * 0.25;
      }
    }
    if (calm && scene.beam) this.beam = scene.beam.angle;
    // Large pearls are drawn last so nothing small hides on top of their names.
    this.order = [...this.bodies.values()].sort((a, b) => a.r - b.r);
    this.wake();
  }

  private settle(b: Body) {
    b.cx = b.x;
    b.cy = b.y;
    b.cz = b.vx = b.vy = b.vz = b.hop = b.delay = 0;
    b.cr = b.r;
    b.ct = b.tone;
    b.alpha = 1;
  }

  /** Aim the light at the pointer, so the lustre follows the hand. */
  aim(x: number, y: number) {
    if (reducedMotion()) return;
    this.lightTo = [(x / Math.max(1, this.w) - 0.5) * 1.5 - 0.12, (0.5 - y / Math.max(1, this.h)) * 1.3 + 0.3];
    this.wake();
  }

  /** A hand sweeping the cloth pushes pearls aside; they roll back. */
  sweep(x: number, y: number, vx: number, vy: number) {
    this.hand = { x, y, vx, vy };
    this.wake();
  }
  lift() {
    this.hand = null;
    this.wake();
  }

  pick(x: number, y: number, slack = 3): Pearl | null {
    let best: Body | null = null;
    let score = Infinity;
    for (const b of this.order) {
      if (b.leaving || b.alpha < 0.5) continue;
      const s = this.panShift(b);
      const d = Math.hypot(b.cx + s.x - x, b.cy + s.y - y) - b.cr;
      if (d < slack && d < score) {
        score = d;
        best = b;
      }
    }
    return best;
  }

  private panShift(b: Pearl) {
    return b.pan != null && this.scene?.beam ? this.scene.beam.shift(this.beam, b.pan) : ZERO;
  }

  private wake() {
    if (this.raf || !this.w) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  private frame = (now: number) => {
    this.raf = 0;
    try {
      if (!this.painter.ready()) {
        this.last = now;
        this.raf = requestAnimationFrame(this.frame);
        return;
      }
    } catch (e) {
      this.useFlat(e);
    }
    // Keep to real time even when frames are slow: several small steps per frame.
    const elapsed = Math.min(0.25, Math.max(0.001, (now - this.last) / 1000));
    this.last = now;
    const steps = Math.ceil(elapsed / 0.017);
    let moving = false;
    for (let i = 0; i < steps; i++) moving = this.step(elapsed / steps);
    this.draw();
    if (moving) this.raf = requestAnimationFrame(this.frame);
  };

  private step(dt: number) {
    let moving = false;
    const scene = this.scene;

    for (const i of [0, 1] as const) {
      const d = this.lightTo[i] - this.light[i];
      this.light[i] += d * Math.min(1, dt * 7);
      if (Math.abs(d) > 0.004) moving = true;
    }
    if (this.appear < 1) {
      this.appear = Math.min(1, this.appear + dt * 1.6);
      moving = true;
    }
    if (scene?.beam) {
      // A loosely damped spring: the beam swings before it settles.
      const f = (scene.beam.angle - this.beam) * 26 - this.beamV * 3.2;
      this.beamV += f * dt;
      this.beam += this.beamV * dt;
      if (Math.abs(this.beamV) > 1e-4 || Math.abs(scene.beam.angle - this.beam) > 1e-4) moving = true;
    } else {
      this.beam = this.beamV = 0;
    }

    const hand = this.hand;
    let gone = false;
    for (const b of this.order) {
      if (b.delay > 0) {
        b.delay -= dt;
        moving = true;
        continue;
      }
      if (b.leaving) {
        b.cr -= b.cr * dt * 5;
        b.alpha -= dt * 3.6;
        moving = true;
        if (b.alpha <= 0) {
          this.bodies.delete(b.id);
          gone = true;
        }
        continue;
      }
      if (b.alpha < 1) b.alpha = Math.min(1, b.alpha + dt * 9);

      if (hand) {
        const dx = b.cx - hand.x;
        const dy = b.cy - hand.y;
        const reach = 46 + b.cr;
        const d = Math.hypot(dx, dy) || 1;
        if (d < reach) {
          const f = (1 - d / reach) * (26 / (14 + b.cr));
          b.vx += (dx / d) * f * 900 + hand.vx * f * 0.9;
          b.vy += (dy / d) * f * 900 + hand.vy * f * 0.9;
        }
      }
      // Critically damped roll towards the pearl's place.
      const w = scene?.glide ? b.speed * 0.6 : b.speed;
      const ax = (b.x - b.cx) * w * w - 2 * w * b.vx;
      const ay = (b.y - b.cy) * w * w - 2 * w * b.vy;
      b.vx += ax * dt;
      b.vy += ay * dt;
      b.cx += b.vx * dt;
      b.cy += b.vy * dt;

      if (b.hop > 0) {
        b.vz = Math.sqrt(2 * GRAVITY * 0.35 * b.hop);
        b.hop = 0;
      }
      if (b.cz > 0 || b.vz !== 0) {
        b.vz -= GRAVITY * (b.vz > 0 ? 0.35 : 1) * dt;
        b.cz += b.vz * dt;
        if (b.cz <= 0) {
          b.cz = 0;
          if (b.vz < -260) tick(b.cr, Math.min(1, -b.vz / 1800), b.cx / this.w);
          b.vz = b.vz < -240 ? -b.vz * 0.28 : 0;
        }
      }
      b.cr += (b.r - b.cr) * Math.min(1, dt * 8);
      b.ct += (b.tone - b.ct) * Math.min(1, dt * 6);
      if (
        b.cz > 0 ||
        b.alpha < 1 ||
        Math.abs(b.vx) + Math.abs(b.vy) > 0.6 ||
        Math.abs(b.x - b.cx) + Math.abs(b.y - b.cy) > 0.08 ||
        Math.abs(b.r - b.cr) > 0.03 ||
        Math.abs(b.tone - b.ct) > 0.004
      )
        moving = true;
    }
    if (hand) {
      hand.vx *= 0.8;
      hand.vy *= 0.8;
      moving = true;
    }
    if (gone) this.order = this.order.filter((b) => this.bodies.has(b.id));
    return moving;
  }

  private whereIs = (id: string) => {
    const b = this.bodies.get(id);
    return b && { x: b.cx, y: b.cy, r: b.cr };
  };

  private draw() {
    const { w, h, dpr, layers } = this;
    if (this.clothDirty) {
      this.painter.cloth(layers.cloth.getContext("2d")!, w, h, dpr, this.look);
      this.clothDirty = false;
    }
    if (this.data.length < this.order.length * STRIDE) this.data = new Float32Array(this.order.length * STRIDE * 2);
    let n = 0;
    for (const b of this.order) {
      if (b.delay > 0 && b.alpha === 0) continue;
      const s = this.panShift(b);
      this.data.set([b.cx + s.x, b.cy + s.y, b.cz, b.cr, b.ct, Math.max(0, b.alpha), b.seed, this.marked.has(b.id) ? 1 : 0], n * STRIDE);
      n++;
    }
    this.painter.pearls(this.data, n, w, h, dpr, this.light, this.look);

    const state: DrawState = { w, h, appear: this.appear, beam: this.beam, look: this.look, at: this.whereIs };
    const under = this.context(layers.under);
    this.scene?.under?.(under, state);
    const over = this.context(layers.over);
    if (this.scene?.engrave) this.engraveNames(over);
    this.scene?.over?.(over, state);
  }

  private context(c: HTMLCanvasElement) {
    const W = Math.round(this.w * this.dpr);
    const H = Math.round(this.h * this.dpr);
    if (c.width !== W || c.height !== H) {
      c.width = W;
      c.height = H;
    }
    const ctx = c.getContext("2d")!;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    return ctx;
  }

  private engraveNames(ctx: CanvasRenderingContext2D) {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const b of this.order) {
      if (b.r < 23 || !b.label || b.leaving || b.delay > 0) continue;
      const s = this.panShift(b);
      const near = Math.max(0, 1 - b.cz / 60);
      if (near === 0) continue;
      const fit = fitName(ctx, b.label, b.r, Boolean(b.sub));
      if (!fit) continue;
      const { size, lines } = fit;
      ctx.globalAlpha = near * Math.min(1, b.alpha);
      ctx.fillStyle = b.ct < -0.2 ? "#fbf6f5" : "#26060d";
      const sub = b.sub ? size * 0.92 : 0;
      const lh = size * 1.12;
      const total = lines.length * lh + sub;
      let y = b.cy + s.y - b.cz * 0.35 - total / 2 + lh / 2 + b.r * 0.12;
      ctx.font = `600 ${size}px ${FACE}`;
      for (const l of lines) {
        ctx.fillText(l, b.cx + s.x, y);
        y += lh;
      }
      if (b.sub) {
        ctx.font = `500 ${size * 0.86}px ${FACE}`;
        ctx.fillText(b.sub, b.cx + s.x, y - lh / 2 + sub / 2 + size * 0.12);
      }
    }
    ctx.globalAlpha = 1;
  }

  /** The table as it looks now, flattened, for saving as a picture. */
  snapshot(): HTMLCanvasElement | null {
    if (!this.painter.ready()) return null;
    this.draw();
    const out = document.createElement("canvas");
    out.width = Math.round(this.w * this.dpr);
    out.height = Math.round(this.h * this.dpr);
    const ctx = out.getContext("2d")!;
    for (const c of [this.layers.cloth, this.layers.under, this.layers.pearls, this.layers.over]) ctx.drawImage(c, 0, 0);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    return out;
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.layers.pearls.removeEventListener("webglcontextlost", this.onLost);
    this.layers.pearls.removeEventListener("webglcontextrestored", this.onRestored);
  }
}

const ZERO = { x: 0, y: 0 };
export const FACE = '"Kufam Variable", "Instrument Sans Variable", sans-serif';

const fits = new Map<string, { size: number; lines: string[] } | null>();
/** Largest type size at which the name wraps inside the pearl, or null. */
function fitName(ctx: CanvasRenderingContext2D, name: string, r: number, sub: boolean) {
  const key = `${name}|${Math.round(r)}|${sub}|${document.fonts.status}`;
  const known = fits.get(key);
  if (known !== undefined) return known;
  const words = name.split(" ");
  let found: { size: number; lines: string[] } | null = null;
  for (let size = Math.min(24, r * 0.34); size >= 8.5; size -= 0.5) {
    ctx.font = `600 ${size}px ${FACE}`;
    const maxW = r * 1.56;
    const lines: string[] = [];
    let line = "";
    let ok = true;
    for (const w of words) {
      const t = line ? `${line} ${w}` : w;
      if (ctx.measureText(t).width <= maxW) line = t;
      else {
        if (!line || ctx.measureText(w).width > maxW) {
          ok = false;
          break;
        }
        lines.push(line);
        line = w;
      }
    }
    if (!ok) continue;
    lines.push(line);
    const half = (lines.length * size * 1.12 + (sub ? size : 0)) / 2;
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width)) / 2;
    if (lines.length <= 3 && Math.hypot(half * 0.8, widest) <= r * 0.82) {
      found = { size, lines };
      break;
    }
  }
  fits.set(key, found);
  return found;
}
