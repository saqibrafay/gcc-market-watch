import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useStrings } from "../i18n";
import { fmtPct } from "../lib/data";
import { SITE } from "../lib/site";
import { useTheme } from "../lib/theme";
import { FACE, PearlEngine } from "./engine";
import type { Pearl, Region } from "./layout";
import type { Spot, View } from "./scenes";

type Props = {
  view: View | null;
  marked?: string[];
  /** Describes the picture for people who can't see it. */
  label: string;
  onRegion: (r: Region) => void;
  onPick: (id: string) => void;
  /** Two taps on a marked pearl. */
  onPutBack?: (id: string) => void;
  describe: (id: string) => ReactNode;
  top: ReactNode;
  /** Headline text; above the pearls on a phone. */
  head: ReactNode;
  /** Choices and figures; below the pearls on a phone. */
  more?: ReactNode;
  controls?: ReactNode;
  /** Null when there is nothing to save. */
  picture: Picture | null;
};

/** The words on a saved picture. */
export type Picture = { title: string; why: string; note: string; /** Date of the prices, already written out. */ date: string; };

const parseHex = (hex: string): [number, number, number] => {
  const n = parseInt(hex.trim().replace("#", ""), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

/** The cloth: four stacked canvases behind the page's own text and controls. */
export default function PearlTable({ view, marked, label, onRegion, onPick, onPutBack, describe, top, head, more, controls, picture }: Props) {
  const box = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvases = useRef<(HTMLCanvasElement | null)[]>([]);
  const engine = useRef<PearlEngine | null>(null);
  const drag = useRef<{ x: number; y: number; moved: number } | null>(null);
  /** The last tap; `id` is the marked pearl it landed on, if any. */
  const tapped = useRef({ id: "", x: 0, y: 0, at: 0 });
  const [hover, setHover] = useState<{ p: Pearl | Spot; /** Set when it is a spot. */ spot?: Spot; x: number; y: number } | null>(null);
  const theme = useTheme();
  const t = useStrings();
  const measure = useRef(() => {});

  useLayoutEffect(() => {
    const [cloth, under, pearls, over] = canvases.current as HTMLCanvasElement[];
    const e = new PearlEngine({ cloth: cloth!, under: under!, pearls: pearls!, over: over! });
    engine.current = e;
    const read = () => {
      const b = box.current!.getBoundingClientRect();
      const s = stage.current!.getBoundingClientRect();
      e.resize(Math.round(b.width), Math.round(b.height));
      onRegion({ x: Math.round(s.left - b.left), y: Math.round(s.top - b.top), w: Math.round(s.width), h: Math.round(s.height) });
    };
    measure.current = read;
    read();
    const ro = new ResizeObserver(read);
    ro.observe(box.current!);
    ro.observe(stage.current!);
    window.addEventListener("resize", read);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", read);
      e.destroy();
      engine.current = null;
    };
  }, [onRegion]);

  // Switching direction moves the cloth without resizing it, which no observer reports.
  useLayoutEffect(() => measure.current(), [t.dir]);

  useEffect(() => {
    const cloth = getComputedStyle(document.documentElement).getPropertyValue("--cloth");
    engine.current?.setLook({ cloth: parseHex(cloth), night: theme === "dark" });
  }, [theme]);

  useEffect(() => {
    if (view) engine.current?.setScene(view.scene);
    setHover(null);
  }, [view]);

  const ringed = [...(marked ?? []), ...(hover ? [hover.p.id] : [])].join("|");
  useEffect(() => engine.current?.setMarked(ringed ? ringed.split("|") : []), [ringed]);

  // Names are drawn on canvas, so redraw once the typeface has arrived.
  useEffect(() => {
    void document.fonts.load(`600 20px ${FACE}`, t.dir === "rtl" ? "Aسوق" : "A").then(() => engine.current?.redraw());
  }, [t.dir]);

  const at = (e: React.PointerEvent) => {
    const b = box.current!.getBoundingClientRect();
    return { x: e.clientX - b.left, y: e.clientY - b.top };
  };
  const slack = (e: React.PointerEvent) => (e.pointerType === "mouse" ? 3 : 14);

  /** What is under the pointer: a marked pearl first, then the chart's nearest point, then any pearl. */
  const hitAt = (e: React.PointerEvent): { p: Pearl | Spot; spot?: Spot } | null => {
    const { x, y } = at(e);
    const pearl = engine.current?.pick(x, y, slack(e)) ?? null;
    const c = view?.chart;
    if (pearl && (!c || marked?.includes(pearl.id))) return { p: pearl };
    if (c && x >= c.x - 12 && x <= c.x + c.w + 12 && y >= c.y && y <= c.y + c.h) {
      const spot = view.spots?.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a));
      if (spot) return { p: spot, spot };
    }
    return pearl && { p: pearl };
  };

  const savePicture = () => {
    if (!picture) return;
    const shot = engine.current?.snapshot();
    if (!shot || !view) return;
    const ctx = shot.getContext("2d")!;
    const w = box.current!.clientWidth;
    const h = box.current!.clientHeight;
    ctx.textAlign = "center";
    for (const c of view.captions) {
      ctx.fillStyle = "#fff3ef";
      ctx.font = `600 13px ${FACE}`;
      ctx.fillText(c.title, c.x, c.y + 12);
      if (c.value != null) {
        ctx.font = `500 12px ${FACE}`;
        ctx.fillText(fmtPct(c.value), c.x, c.y + 28);
      }
    }
    // The words go where the rail was: left in English, right in Arabic.
    const small = w < 700;
    const x = t.dir === "rtl" ? w - 28 : 28;
    const room = small ? w - 56 : 300;
    ctx.direction = t.dir;
    ctx.textAlign = t.dir === "rtl" ? "right" : "left";
    ctx.fillStyle = "#fff3ef";
    ctx.font = `600 ${small ? 20 : 30}px ${FACE}`;
    fill(ctx, lines(ctx, picture.title, room), x, small ? 44 : 66, small ? 25 : 38);
    ctx.font = `500 13px ${FACE}`;
    const foot = [
      ...lines(ctx, picture.why, room),
      "",
      ...lines(ctx, picture.note, room),
      picture.date,
      SITE.replace(/^https:\/\/|\/$/g, ""),
    ];
    const top = h - 26 - (foot.length - 1) * 19;
    fill(ctx, foot, x, top, 19);
    ctx.font = `600 16px ${FACE}`;
    ctx.fillText(t.whyTitle, x, top - 24);
    shot.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "gulf-pearls.png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    });
  };

  return (
    <section ref={box} className="hero relative isolate overflow-hidden text-white">
      {[0, 1, 2, 3].map((i) => (
        <canvas
          key={i}
          ref={(c) => {
            canvases.current[i] = c;
          }}
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 h-full w-full"
        />
      ))}
      {top}
      <div className="hero-grid">
        <div className="hero-head">{head}</div>
        <div
          ref={stage}
          role="img"
          aria-label={label}
          className={`hero-stage ${hover ? "cursor-pointer" : ""}`}
          onPointerDown={(e) => {
            const p = at(e);
            drag.current = { ...p, moved: 0 };
          }}
          onPointerMove={(e) => {
            const p = at(e);
            const eng = engine.current;
            if (!eng) return;
            eng.aim(p.x, p.y);
            const d = drag.current;
            if (d && e.pointerType === "mouse") {
              const dx = p.x - d.x;
              const dy = p.y - d.y;
              d.moved += Math.hypot(dx, dy);
              d.x = p.x;
              d.y = p.y;
              if (d.moved > 6) {
                if (!e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.setPointerCapture(e.pointerId);
                eng.sweep(p.x, p.y, dx * 22, dy * 22);
                setHover(null);
              }
              return;
            }
            const hit = hitAt(e);
            setHover(hit && { ...hit, x: p.x, y: p.y });
          }}
          onPointerUp={(e) => {
            const d = drag.current;
            drag.current = null;
            engine.current?.lift();
            if (!d || d.moved > 6) return;
            const p = at(e);
            const hit = hitAt(e);
            const last = tapped.current;
            const again = e.timeStamp - last.at < DOUBLE && Math.hypot(p.x - last.x, p.y - last.y) < 24;
            const onMarked = !!hit && !!marked?.includes(hit.p.id);
            tapped.current = { id: onMarked ? hit.p.id : "", ...p, at: e.timeStamp };
            if (!hit) return setHover(null);
            if (onMarked) {
              // Both taps, so that double-clicking a pearl to follow it does not undo itself.
              if (again && last.id === hit.p.id) onPutBack?.(hit.p.id);
              else if (e.pointerType !== "mouse") setHover({ ...hit, ...p });
              return;
            }
            // The second tap of a double one lands where the first has just moved things.
            if (again) return;
            // A finger can't hover, so a tap on the chart shows what a mouse would see.
            if (hit.spot && e.pointerType !== "mouse") return setHover({ ...hit, ...p });
            onPick(hit.p.id);
          }}
          onPointerCancel={() => {
            drag.current = null;
            engine.current?.lift();
          }}
          onPointerLeave={(e) => !drag.current && (e.pointerType === "mouse" || !view?.chart) && setHover(null)}
        />
        {more && <div className="hero-more">{more}</div>}
        <div className="hero-controls">
          {controls}
          {view && (
            <button type="button" onClick={savePicture} className="cloth-link" hidden={!picture}>
              {t.savePicture}
            </button>
          )}
        </div>
      </div>

      {view?.captions.map((c) => {
        const body = (
          <>
            <span className="block font-semibold">{c.title}</span>
            {c.value != null && <span className="num block text-[12px] opacity-85">{fmtPct(c.value)}</span>}
          </>
        );
        const cls = "caption absolute z-10 w-max max-w-[150px] -translate-x-1/2 text-center text-[13px] leading-[1.25]";
        return c.href ? (
          <a key={`${view.scene.key}-${c.key}`} href={c.href} className={`${cls} rounded px-1.5 py-0.5 hover:bg-white/15`} style={{ left: c.x, top: c.y }}>
            {body}
          </a>
        ) : (
          <span key={`${view.scene.key}-${c.key}`} className={`${cls} pointer-events-none`} style={{ left: c.x, top: c.y }}>
            {body}
          </span>
        );
      })}

      {hover?.spot && view?.chart && (
        <span
          aria-hidden
          className="pointer-events-none absolute w-px bg-white/60"
          style={{ left: hover.spot.x, top: view.chart.y, height: view.chart.h }}
        />
      )}
      {hover?.spot && (
        <span
          aria-hidden
          className="pointer-events-none absolute z-10 size-[18px] -translate-1/2 rounded-full border-2 border-[#ffd98a]"
          style={{ left: hover.spot.x, top: hover.spot.y }}
        />
      )}
      {hover && (
        <div
          className="tip pointer-events-none absolute z-20"
          style={{
            left: tipLeft(hover.x, box.current?.clientWidth ?? 0),
            ...(hover.y > (box.current?.clientHeight ?? 0) / 2 ? { bottom: (box.current?.clientHeight ?? 0) - hover.y + 12 } : { top: hover.y + 18 }),
          }}
        >
          {describe(hover.p.id)}
        </div>
      )}
    </section>
  );
}

const DOUBLE = 500; // ms between two taps, as Windows has it
const TIP = 262; // .tip in index.css
/** Beside the pointer, on whichever side has room; on a phone, wherever it fits. */
const tipLeft = (x: number, w: number) => Math.max(8, Math.min(w - TIP - 8, x > w - TIP - 38 ? x - TIP - 16 : x + 16));

function lines(ctx: CanvasRenderingContext2D, text: string, max: number) {
  const out: string[] = [];
  let line = "";
  for (const w of text.split(" ")) {
    const next = line ? `${line} ${w}` : w;
    if (line && ctx.measureText(next).width > max) {
      out.push(line);
      line = w;
    } else line = next;
  }
  return [...out, line];
}
const fill = (ctx: CanvasRenderingContext2D, text: string[], x: number, y: number, lh: number) => text.forEach((l, i) => ctx.fillText(l, x, y + i * lh));
