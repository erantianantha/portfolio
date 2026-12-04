import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Canvas2D re-implementation of the 21st.dev ASCII effect in "cross" render mode,
 * used as a page background. A photo is sampled into a grid of `cellSize` px cells;
 * each cell draws a pixel cross sized by (tone-mapped, inverted, edge-boosted)
 * luminance and coloured by the cell. Animated with a "flicker" style, plus
 * post-effects (vignette, scan lines, chromatic aberration, bloom, film grain,
 * glitch) and light points.
 *
 * The background spans from the top of the page down to the element matched by
 * `stopBefore` (the footer); the canvas itself is a sticky, viewport-sized layer.
 */

export interface PfxSetting {
  enabled: boolean;
  intensity: number; // 0-100
}

export interface LightPoint {
  x: number; // 0-1
  y: number; // 0-1
  radius: number; // % of the viewport's larger side (100 = half of it)
  intensity: number; // 0-100
}

export interface AsciiBackgroundProps {
  src: string;
  cellSize?: number;
  coverage?: number; // % of cells drawn
  invert?: boolean;
  brightness?: number; // -100..100
  contrast?: number; // % (100 = unchanged)
  saturation?: number; // % (100 = unchanged)
  grayscale?: number; // 0-100
  edgeEmphasis?: number; // 0-100
  toneCurve?: { x: number; y: number }[];
  pfx?: {
    vignette?: PfxSetting;
    scanLines?: PfxSetting;
    chromatic?: PfxSetting;
    bloom?: PfxSetting;
    filmGrain?: PfxSetting;
    glitch?: PfxSetting;
  };
  animated?: boolean;
  animSpeed?: number; // 0-100
  animIntensity?: number; // 0-100
  lights?: LightPoint[];
  lightColor?: string;
  /** Base colour (r, g, b) added to every cross, so crosses in dark areas stay visible. */
  tint?: [number, number, number];
  /** Optional fixed palette (hex, darkest first): each cross takes the shade matching its luminance. */
  palette?: string[];
  /** Colour (r, g, b) of the readability scrim; match the page background. */
  scrimColor?: string;
  /** Overall layer opacity, so foreground text stays readable. */
  opacity?: number;
  /** CSS selector of the element the background must stop above. */
  stopBefore?: string;
  /** Darken a centred column (px wide) so text on top stays readable; 0 disables. */
  scrimWidth?: number;
  /** Darkness of that column, 0-1. */
  scrimStrength?: number;
  className?: string;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const clamp255 = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);

/** Deterministic 0-1 hash for an integer pair. */
function hash(a: number, b: number) {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

function makeToneCurve(points: { x: number; y: number }[]) {
  const pts = [...points].sort((p, q) => p.x - q.x);
  return (x: number) => {
    if (x <= pts[0].x) return pts[0].y;
    for (let i = 1; i < pts.length; i++) {
      if (x <= pts[i].x) {
        const a = pts[i - 1], b = pts[i];
        return a.y + ((x - a.x) / (b.x - a.x || 1)) * (b.y - a.y);
      }
    }
    return pts[pts.length - 1].y;
  };
}

function noiseTile(size = 128) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL();
}

export default function AsciiBackground({
  src,
  cellSize = 5,
  coverage = 93,
  invert = true,
  brightness = -18,
  contrast = 115,
  saturation = 100,
  grayscale = 0,
  edgeEmphasis = 35,
  toneCurve = [
    { x: 0, y: 0 },
    { x: 0.546703263305695, y: 0.582184428858443 },
    { x: 1, y: 1 },
  ],
  pfx = {
    vignette: { enabled: true, intensity: 38 },
    scanLines: { enabled: true, intensity: 28 },
    chromatic: { enabled: true, intensity: 40 },
    bloom: { enabled: true, intensity: 60 },
    filmGrain: { enabled: true, intensity: 40 },
    glitch: { enabled: true, intensity: 20 },
  },
  animated = true,
  animSpeed = 86,
  animIntensity = 43,
  lights = [
    { x: 0, y: 0.002, radius: 100, intensity: 31 },
    { x: 0.882, y: 0.122, radius: 100, intensity: 23 },
  ],
  lightColor = "77, 151, 255",
  tint = [46, 72, 120],
  palette,
  scrimColor = "0, 0, 0",
  opacity = 0.5,
  stopBefore = "footer",
  scrimWidth = 1240,
  scrimStrength = 0.62,
  className,
}: AsciiBackgroundProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bloomRef = useRef<HTMLCanvasElement>(null);
  const grainRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  const [grainUrl, setGrainUrl] = useState("");

  // Span from the page top to just above `stopBefore`.
  useEffect(() => {
    const measure = () => {
      const stop = document.querySelector(stopBefore);
      const h = stop ? stop.getBoundingClientRect().top + window.scrollY : document.body.scrollHeight;
      setHeight(Math.max(0, Math.round(h)));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(document.body);
    window.addEventListener("load", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("load", measure);
    };
  }, [stopBefore]);

  useEffect(() => {
    if (pfx.filmGrain?.enabled) setGrainUrl(noiseTile());
  }, [pfx.filmGrain?.enabled]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const bloom = bloomRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    const bctx = bloom?.getContext("2d") ?? null;
    if (!ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const animate = animated && !reduce;
    const curve = makeToneCurve(toneCurve);
    // Palette colours packed as ABGR (ImageData byte order on little-endian).
    const pal = palette?.map((hex) => {
      const n = parseInt(hex.replace("#", ""), 16);
      return (255 << 24) | ((n & 255) << 16) | (((n >> 8) & 255) << 8) | ((n >> 16) & 255);
    });
    const img = new Image();
    img.decoding = "async";
    img.src = src;

    let W = 0, H = 0, cols = 0, rows = 0;
    let level = new Float32Array(0); // 0-1 cross size per cell (0 = skip)
    let color = new Uint32Array(0); // packed ABGR per cell
    let frame: ImageData | null = null;
    let buf32 = new Uint32Array(0);
    let raf = 0;
    let last = 0;
    let visible = true;
    let ready = false;

    const build = () => {
      if (!img.complete || !img.naturalWidth) return;
      W = window.innerWidth;
      H = window.innerHeight;
      cols = Math.ceil(W / cellSize);
      rows = Math.ceil(H / cellSize);
      canvas.width = W;
      canvas.height = H;
      if (bloom) {
        bloom.width = Math.ceil(W / 4);
        bloom.height = Math.ceil(H / 4);
      }

      // 1-2. Draw the photo ("cover") into a cols x rows canvas: the browser's
      // downscale gives the average colour of each cell.
      const off = document.createElement("canvas");
      off.width = cols;
      off.height = rows;
      const octx = off.getContext("2d", { willReadFrequently: true })!;
      const ir = img.naturalWidth / img.naturalHeight;
      const cr = cols / rows;
      let sw = img.naturalWidth, sh = img.naturalHeight, sx = 0, sy = 0;
      if (ir > cr) { sw = sh * cr; sx = (img.naturalWidth - sw) / 2; }
      else { sh = sw / cr; sy = (img.naturalHeight - sh) / 2; }
      octx.imageSmoothingQuality = "high";
      octx.drawImage(img, sx, sy, sw, sh, 0, 0, cols, rows);
      const px = octx.getImageData(0, 0, cols, rows).data;

      const n = cols * rows;
      const lum = new Float32Array(n);
      const rgb = new Float32Array(n * 3);
      const bAdd = (brightness / 100) * 255 * 0.5;
      const cMul = contrast / 100;
      const sMul = saturation / 100;
      const gMix = grayscale / 100;
      for (let i = 0; i < n; i++) {
        // 4. Colour adjustments: brightness, contrast, saturation, grayscale.
        let r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2];
        r = (r + bAdd - 128) * cMul + 128;
        g = (g + bAdd - 128) * cMul + 128;
        b = (b + bAdd - 128) * cMul + 128;
        const gray = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        r = gray + (r - gray) * sMul;
        g = gray + (g - gray) * sMul;
        b = gray + (b - gray) * sMul;
        r += (gray - r) * gMix;
        g += (gray - g) * gMix;
        b += (gray - b) * gMix;
        r = clamp255(r); g = clamp255(g); b = clamp255(b);
        rgb[i * 3] = r; rgb[i * 3 + 1] = g; rgb[i * 3 + 2] = b;
        lum[i] = curve(clamp01((0.2126 * r + 0.7152 * g + 0.0722 * b) / 255));
      }

      level = new Float32Array(n);
      color = new Uint32Array(n);
      const keep = coverage / 100;
      const edgeK = edgeEmphasis / 100;
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = y * cols + x;
          // 3. Coverage: drop a stable random subset of cells.
          if (hash(x, y) > keep) continue;
          // Edge emphasis (Sobel on luminance).
          const L = (dx: number, dy: number) => {
            const xx = Math.min(cols - 1, Math.max(0, x + dx));
            const yy = Math.min(rows - 1, Math.max(0, y + dy));
            return lum[yy * cols + xx];
          };
          const gx = -L(-1, -1) - 2 * L(-1, 0) - L(-1, 1) + L(1, -1) + 2 * L(1, 0) + L(1, 1);
          const gy = -L(-1, -1) - 2 * L(0, -1) - L(1, -1) + L(-1, 1) + 2 * L(0, 1) + L(1, 1);
          const edge = clamp01(Math.hypot(gx, gy) / 4);
          const v = clamp01((invert ? 1 - lum[i] : lum[i]) + edge * edgeK);
          level[i] = v;
          if (pal) {
            // Fixed palette: pick the shade by luminance (darkest first).
            color[i] = pal[Math.min(pal.length - 1, Math.floor(lum[i] * pal.length))];
          } else {
            // Lift dark cells a little so inverted (large) crosses in shadows stay visible.
            const r = tint[0] + rgb[i * 3] * 0.9, g = tint[1] + rgb[i * 3 + 1] * 0.9, b = tint[2] + rgb[i * 3 + 2] * 0.85;
            color[i] = (255 << 24) | (clamp255(b) << 16) | (clamp255(g) << 8) | clamp255(r);
          }
        }
      }

      frame = ctx.createImageData(W, H);
      buf32 = new Uint32Array(frame.data.buffer);
      ready = true;
      draw(performance.now());
    };

    const maxArm = Math.max(1, Math.floor((cellSize - 1) / 2));
    const flickerRate = 2 + (animSpeed / 100) * 14; // state changes per second
    const flickerShare = (animIntensity / 100) * 0.55; // share of cells flickering at once
    const glitchOn = pfx.glitch?.enabled ? (pfx.glitch.intensity ?? 0) / 100 : 0;

    const draw = (t: number) => {
      if (!ready || !frame) return;
      buf32.fill(0);
      const phase = animate ? Math.floor((t / 1000) * flickerRate) : 0;
      const half = Math.floor(cellSize / 2);
      for (let y = 0; y < rows; y++) {
        const cy = y * cellSize + half;
        if (cy >= H) break;
        for (let x = 0; x < cols; x++) {
          const i = y * cols + x;
          let v = level[i];
          if (v <= 0) continue;
          // 8. Flicker animation: a random share of cells dims/shrinks each tick.
          if (animate && hash(i, phase) < flickerShare) v *= 0.25 + 0.6 * hash(phase, i);
          if (v < 0.14) continue;
          const arm = Math.round(v * maxArm);
          const cx = x * cellSize + half;
          if (cx >= W) continue;
          const c = color[i];
          const row = cy * W;
          buf32[row + cx] = c;
          for (let k = 1; k <= arm; k++) {
            if (cx - k >= 0) buf32[row + cx - k] = c;
            if (cx + k < W) buf32[row + cx + k] = c;
            if (cy - k >= 0) buf32[row - k * W + cx] = c;
            if (cy + k < H) buf32[row + k * W + cx] = c;
          }
        }
      }
      ctx.putImageData(frame, 0, 0);

      // 5. Glitch: occasionally shear a few horizontal bands.
      if (animate && glitchOn && Math.random() < glitchOn * 0.35) {
        const bands = 1 + Math.floor(Math.random() * 3);
        for (let b = 0; b < bands; b++) {
          const bh = 2 + Math.floor(Math.random() * 14);
          const by = Math.floor(Math.random() * (H - bh));
          const dx = Math.round((Math.random() - 0.5) * 24 * glitchOn * 2);
          ctx.drawImage(canvas, 0, by, W, bh, dx, by, W, bh);
        }
      }

      // Bloom source: a quarter-size copy, blurred and screen-blended by CSS.
      if (bctx && bloom) {
        bctx.clearRect(0, 0, bloom.width, bloom.height);
        bctx.drawImage(canvas, 0, 0, bloom.width, bloom.height);
      }

      // Film grain: jitter the noise tile.
      if (animate && grainRef.current) {
        grainRef.current.style.backgroundPosition = `${Math.floor(Math.random() * 128)}px ${Math.floor(Math.random() * 128)}px`;
      }
    };

    const fps = 24;
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible || document.hidden) return;
      if (t - last < 1000 / fps) return;
      last = t;
      draw(t);
    };

    img.onload = () => {
      build();
      if (animate) raf = requestAnimationFrame(loop);
    };
    if (img.complete && img.naturalWidth) img.onload(new Event("load"));

    let resizeTimer = 0;
    let lastW = window.innerWidth, lastH = window.innerHeight;
    const onResize = () => {
      // Ignore small height changes (mobile URL bar showing/hiding).
      if (window.innerWidth === lastW && Math.abs(window.innerHeight - lastH) < 120) return;
      lastW = window.innerWidth;
      lastH = window.innerHeight;
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(build, 150);
    };
    window.addEventListener("resize", onResize);

    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(wrap);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
      io.disconnect();
      img.onload = null;
    };
    // Settings are fixed for the page's lifetime; rebuild only if the photo changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  const k = (s?: PfxSetting) => (s?.enabled ? s.intensity / 100 : 0);
  const chroma = k(pfx.chromatic);
  const maxSide = "max(100vw, 100vh)";

  return (
    <div
      ref={wrapRef}
      className={cn("ascii-bg", className)}
      style={{ height: height ?? 0 }}
      aria-hidden="true"
    >
      <div className="ascii-bg-sticky" style={{ opacity }}>
        <canvas
          ref={canvasRef}
          className="ascii-bg-canvas"
          style={
            chroma
              ? {
                  filter: `drop-shadow(${(chroma * 2.5).toFixed(1)}px 0 0 rgba(255, 40, 90, ${0.5 * chroma})) drop-shadow(${(-chroma * 2.5).toFixed(1)}px 0 0 rgba(40, 200, 255, ${0.5 * chroma}))`,
                }
              : undefined
          }
        />
        {pfx.bloom?.enabled && (
          <canvas ref={bloomRef} className="ascii-bg-bloom" style={{ opacity: k(pfx.bloom) * 0.9 }} />
        )}
        {lights.length > 0 && (
          <div
            className="ascii-bg-layer"
            style={{
              background: lights
                .map(
                  (l) =>
                    `radial-gradient(circle at ${l.x * 100}% ${l.y * 100}%, rgba(${lightColor}, ${(l.intensity / 100) * 0.55}) 0, transparent calc(${maxSide} * ${l.radius / 200}))`,
                )
                .join(", "),
              mixBlendMode: "screen",
            }}
          />
        )}
        {scrimWidth > 0 && scrimStrength > 0 && (
          // Readability scrim: dark behind the content column, open at the sides.
          <div
            className="ascii-bg-layer"
            style={{
              background: `linear-gradient(90deg, rgba(${scrimColor},${scrimStrength * 0.25}) 0, rgba(${scrimColor},${scrimStrength}) calc(50% - ${scrimWidth / 2 - 40}px), rgba(${scrimColor},${scrimStrength}) calc(50% + ${scrimWidth / 2 - 40}px), rgba(${scrimColor},${scrimStrength * 0.25}) 100%)`,
            }}
          />
        )}
        {pfx.scanLines?.enabled && (
          <div
            className="ascii-bg-layer"
            style={{
              background: `repeating-linear-gradient(0deg, rgba(0,0,0,${k(pfx.scanLines) * 0.9}) 0 1px, transparent 1px 3px)`,
            }}
          />
        )}
        {pfx.filmGrain?.enabled && grainUrl && (
          <div
            ref={grainRef}
            className="ascii-bg-layer"
            style={{ backgroundImage: `url(${grainUrl})`, opacity: k(pfx.filmGrain) * 0.22, mixBlendMode: "overlay" }}
          />
        )}
        {pfx.vignette?.enabled && (
          <div
            className="ascii-bg-layer"
            style={{
              background: `radial-gradient(ellipse at center, transparent 35%, rgba(0,0,0,${Math.min(1, k(pfx.vignette) * 1.7)}) 100%)`,
            }}
          />
        )}
      </div>
    </div>
  );
}
