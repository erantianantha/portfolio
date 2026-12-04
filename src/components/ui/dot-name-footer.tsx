import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export interface DotNameFooterProps {
  /** Text rendered as a field of dots. */
  text?: string;
  /** Dot colour at rest. */
  color?: string;
  /** Dot colour right under the cursor. */
  activeColor?: string;
  /** CSS font family used to rasterise the text (load it on the page first). */
  fontFamily?: string;
  fontWeight?: number;
  /** Fraction of the letters' height that stays visible (the rest is cropped, like a horizon). */
  visibleRatio?: number;
  /** Cursor influence radius in CSS px. */
  radius?: number;
  className?: string;
}

type RGB = [number, number, number];

const BUCKETS = 6;

function parseColor(ctx: CanvasRenderingContext2D, c: string): RGB {
  ctx.fillStyle = c;
  const v = ctx.fillStyle; // normalised to #rrggbb by the browser
  if (v.startsWith("#")) {
    return [parseInt(v.slice(1, 3), 16), parseInt(v.slice(3, 5), 16), parseInt(v.slice(5, 7), 16)];
  }
  const m = v.match(/\d+(\.\d+)?/g)?.map(Number) ?? [255, 255, 255];
  return [m[0], m[1], m[2]];
}

/**
 * Giant name made of dots that scatter away from the cursor and spring back.
 * Canvas-based; the animation loop only runs while something is moving and the
 * footer is on screen.
 */
export default function DotNameFooter({
  text = "anantha",
  color = "hsl(320, 100%, 70%)",
  activeColor = "rgb(255, 223, 0)",
  fontFamily = '"Plus Jakarta Sans", system-ui, sans-serif',
  fontWeight = 800,
  visibleRatio = 0.82,
  radius = 110,
  className,
}: DotNameFooterProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const base = parseColor(ctx, color);
    const hot = parseColor(ctx, activeColor);
    const palette = Array.from({ length: BUCKETS }, (_, i) => {
      const t = i / (BUCKETS - 1);
      const c = base.map((b, k) => Math.round(b + (hot[k] - b) * t));
      return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
    });

    // Dot state (struct-of-arrays for speed)
    let n = 0;
    let hx = new Float32Array(0), hy = new Float32Array(0);
    let x = new Float32Array(0), y = new Float32Array(0);
    let vx = new Float32Array(0), vy = new Float32Array(0);
    let heat = new Float32Array(0);
    let dot = 3;
    let width = 0, height = 0;

    const mouse = { x: -9999, y: -9999, inside: false };
    let raf = 0;
    let running = false;
    let visible = true;

    const build = () => {
      width = wrap.clientWidth;
      if (!width) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      // Fit text to the full width
      const off = document.createElement("canvas");
      const octx = off.getContext("2d", { willReadFrequently: true })!;
      octx.font = `${fontWeight} 100px ${fontFamily}`;
      const m100 = octx.measureText(text);
      const fontSize = (100 * width * 0.98) / (m100.width || 1);
      octx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
      const m = octx.measureText(text);
      const ascent = m.actualBoundingBoxAscent || fontSize * 0.75;
      height = Math.ceil(ascent * visibleRatio);

      off.width = Math.ceil(width);
      off.height = Math.ceil(ascent + fontSize * 0.1);
      octx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
      octx.textBaseline = "alphabetic";
      octx.fillStyle = "#fff";
      const textW = m.width;
      octx.fillText(text, (width - textW) / 2, Math.ceil(ascent) + 2);

      // Sample a grid
      const gap = Math.max(3, Math.round(width / 240));
      dot = Math.max(2, Math.round(gap * 0.55));
      const img = octx.getImageData(0, 0, off.width, off.height).data;
      const pts: number[] = [];
      const top = 2; // matches the +2 baseline offset above
      for (let py = top + gap / 2; py < top + height; py += gap) {
        for (let px = gap / 2; px < off.width; px += gap) {
          const i = (Math.floor(py) * off.width + Math.floor(px)) * 4 + 3;
          if (img[i] > 128) pts.push(px, py - top);
        }
      }
      n = pts.length / 2;
      hx = new Float32Array(n); hy = new Float32Array(n);
      x = new Float32Array(n); y = new Float32Array(n);
      vx = new Float32Array(n); vy = new Float32Array(n);
      heat = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        hx[i] = x[i] = pts[i * 2];
        hy[i] = y[i] = pts[i * 2 + 1];
      }

      canvas.width = Math.ceil(width * dpr);
      canvas.height = Math.ceil(height * dpr);
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw();
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      const half = dot / 2;
      for (let b = 0; b < BUCKETS; b++) {
        ctx.fillStyle = palette[b];
        const lo = b / BUCKETS, hi = (b + 1) / BUCKETS;
        for (let i = 0; i < n; i++) {
          const h = heat[i];
          if (h >= lo && (h < hi || (b === BUCKETS - 1 && h >= hi))) {
            ctx.fillRect(x[i] - half, y[i] - half, dot, dot);
          }
        }
      }
    };

    const step = () => {
      const R = radius, R2 = R * R;
      let moving = false;
      for (let i = 0; i < n; i++) {
        let fx = (hx[i] - x[i]) * 0.07;
        let fy = (hy[i] - y[i]) * 0.07;
        let target = 0;
        if (mouse.inside) {
          const dx = x[i] - mouse.x, dy = y[i] - mouse.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < R2) {
            const d = Math.sqrt(d2) || 1;
            const f = (1 - d / R);
            fx += (dx / d) * f * 6;
            fy += (dy / d) * f * 6;
            target = f;
          }
        }
        vx[i] = (vx[i] + fx) * 0.8;
        vy[i] = (vy[i] + fy) * 0.8;
        x[i] += vx[i];
        y[i] += vy[i];
        heat[i] += (target - heat[i]) * 0.15;
        if (
          Math.abs(vx[i]) > 0.02 || Math.abs(vy[i]) > 0.02 ||
          Math.abs(hx[i] - x[i]) > 0.1 || Math.abs(hy[i] - y[i]) > 0.1 || heat[i] > 0.01
        ) moving = true;
      }
      draw();
      if ((moving || mouse.inside) && visible) {
        raf = requestAnimationFrame(step);
      } else {
        running = false;
      }
    };

    const kick = () => {
      if (reduceMotion || running || !visible) return;
      running = true;
      raf = requestAnimationFrame(step);
    };

    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      mouse.x = e.clientX - r.left;
      mouse.y = e.clientY - r.top;
      mouse.inside = mouse.x >= -radius && mouse.x <= r.width + radius && mouse.y >= -radius && mouse.y <= r.height + radius;
      if (mouse.inside) kick();
    };
    const onLeave = () => {
      mouse.inside = false;
      kick();
    };

    let resizeTimer: ReturnType<typeof setTimeout>;
    let lastW = 0;
    const ro = new ResizeObserver(() => {
      if (wrap.clientWidth === lastW) return;
      lastW = wrap.clientWidth;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(build, 120);
    });
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && mouse.inside) kick();
    });

    let cancelled = false;
    const fontSpec = `${fontWeight} 100px ${fontFamily}`;
    (document.fonts?.load(fontSpec, text) ?? Promise.resolve())
      .catch(() => undefined)
      .then(() => {
        if (cancelled) return;
        lastW = wrap.clientWidth;
        build();
        ro.observe(wrap);
        io.observe(wrap);
        window.addEventListener("pointermove", onMove, { passive: true });
        document.documentElement.addEventListener("pointerleave", onLeave);
      });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      clearTimeout(resizeTimer);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, [text, color, activeColor, fontFamily, fontWeight, visibleRatio, radius]);

  return (
    <div ref={wrapRef} className={cn("w-full overflow-hidden", className)}>
      <canvas ref={canvasRef} role="img" aria-label={text} className="block w-full" />
    </div>
  );
}
