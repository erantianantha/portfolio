"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Dithering, type DitheringProps } from "@paper-design/shaders-react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ResumeEntry {
  /** First column, e.g. company. */
  org: string;
  /** Second column, e.g. role. Optional. */
  role?: string;
  /** Third column, e.g. "2022 → ....". */
  period: string;
}

export interface ResumeLink {
  label: string;
  href?: string;
}

export interface ResumePageProps {
  site?: string;
  name?: ReactNode;
  title?: string;
  /** Optional one-paragraph intro shown under the title. */
  summary?: ReactNode;
  /** Optional skill / focus tags shown under the intro. */
  tags?: string[];
  entries?: ResumeEntry[];
  links?: ResumeLink[];
  defaultDarkMode?: boolean;
  /** Dithering pattern shape; the shader package exports the valid names. */
  shape?: DitheringProps["shape"];
  className?: string;
  /** Dot colour of the shader in dark mode. */
  accentColor?: string;
  /** Shader background in dark mode (use a transparent colour to let the page show through). */
  backColor?: string;
  /** Let the shader drift gently toward the cursor (default false). */
  followCursor?: boolean;
  /** Show the light/dark toggle (default true). */
  showThemeToggle?: boolean;
  /** Extra classes for the text panel, e.g. top padding under a fixed nav. */
  panelClassName?: string;
}

const DEFAULT_ENTRIES: ResumeEntry[] = [
  { org: "Company", role: "Intern", period: "2022 → ...." },
  { org: "Company", role: "Intern", period: "2019 → 2021" },
  { org: "Company", role: "Intern", period: "2016 → 2019" },
  { org: "MISC", period: "2012 → 2016" },
];

const DEFAULT_LINKS: ResumeLink[] = [
  { label: "Twitter" },
  { label: "Email" },
  { label: "Blog" },
];

export default function ResumePage({
  site = "Jessi.cv",
  name = "JESSI REDACTED",
  title = "DESIGNER",
  summary,
  tags = [],
  entries = DEFAULT_ENTRIES,
  links = DEFAULT_LINKS,
  defaultDarkMode = true,
  shape = "sphere",
  className,
  panelClassName,
  showThemeToggle = true,
  followCursor = false,
  accentColor = "hsl(320, 100%, 70%)",
  backColor = "hsl(0, 0%, 0%)",
}: ResumePageProps) {
  const [isDarkMode, setIsDarkMode] = useState(defaultDarkMode);
  const offset = useCursorDrift(followCursor);

  return (
    <div className={cn("relative flex min-h-screen flex-col overflow-hidden md:flex-row", className)}>
      <div
        className={cn(
          "rp-panel relative z-10 flex min-h-[70vh] w-full flex-col p-8 font-mono transition-colors md:min-h-screen md:w-1/2",
          isDarkMode ? "bg-black text-white" : "bg-white text-black",
          panelClassName,
        )}
      >
        <header className="mb-12">
          <div className="mb-8 flex items-start justify-between gap-4">
            {site ? <p className="rp-site text-lg font-normal">{site}</p> : <span />}
            {showThemeToggle && (
            <button
              type="button"
              onClick={() => setIsDarkMode((d) => !d)}
              className={cn(
                "-mt-2 -mr-2 cursor-pointer rounded-full border-0 bg-transparent p-2 text-inherit transition-colors",
                isDarkMode ? "hover:bg-white/10" : "hover:bg-black/10",
              )}
              aria-label={isDarkMode ? "Switch to light theme" : "Switch to dark theme"}
            >
              {isDarkMode ? <Sun className="size-6" /> : <Moon className="size-6" />}
            </button>
            )}
          </div>
          <div className="mb-8">
            <h1 className="rp-name text-lg font-normal uppercase">{name}</h1>
            {title && <p className="rp-title text-lg font-normal uppercase">{title}</p>}
          </div>
          {summary && (
            <p className={cn("rp-summary max-w-md text-sm leading-relaxed", isDarkMode ? "text-white/60" : "text-black/60")}>
              {summary}
            </p>
          )}
        </header>

        {tags.length > 0 && (
          <ul className="rp-tags mb-12 grid list-none grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3 sm:text-base">
            {tags.map((t) => (
              <li key={t} className="break-words">
                <span className={cn("rp-bullet", isDarkMode ? "text-white/40" : "text-black/40")}>▪ </span>
                {t}
              </li>
            ))}
          </ul>
        )}

        {/* One shared grid so columns line up across rows. */}
        {entries.length > 0 && (
        <dl className="mb-12 grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto] gap-x-4 gap-y-2 text-sm sm:text-base">
          {entries.map((e, i) => (
            <div key={`${e.org}-${i}`} className="contents">
              <dt className="truncate">{e.org}</dt>
              <dd className="truncate">{e.role ?? ""}</dd>
              <dd className="whitespace-nowrap">{e.period}</dd>
            </div>
          ))}
        </dl>
        )}

        {/* Not a <nav>: host pages often style `nav` globally (e.g. a fixed header). */}
        <div role="navigation" aria-label="Links" className="rp-links mt-auto">
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-lg">
            <span className={cn("rp-links-label", isDarkMode ? "text-white/50" : "text-black/50")}>Links</span>
            {links.map((l) =>
              l.href ? (
                <a
                  key={l.label}
                  href={l.href}
                  className="text-inherit no-underline underline-offset-4 hover:underline"
                  {...(l.href.startsWith("mailto:") || l.href.startsWith("/")
                    ? {}
                    : { target: "_blank", rel: "noopener noreferrer" })}
                >
                  {l.label}
                </a>
              ) : (
                <span key={l.label}>{l.label}</span>
              ),
            )}
          </div>
        </div>
      </div>

      <div className="relative min-h-[50vh] w-full md:min-h-screen md:w-1/2" aria-hidden="true">
        <Dithering
          style={{ position: "absolute", inset: 0, height: "100%", width: "100%" }}
          colorBack={isDarkMode ? backColor : "hsl(0, 0%, 95%)"}
          colorFront={isDarkMode ? accentColor : "hsl(220, 100%, 70%)"}
          shape={shape}
          type="4x4"
          size={3}
          offsetX={offset.x}
          offsetY={offset.y}
          scale={0.8}
          rotation={0}
          speed={0.1}
        />
      </div>
    </div>
  );
}

/** Eased offset (about ±0.06 shader units) that drifts toward the pointer. */
function useCursorDrift(enabled: boolean) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  useEffect(() => {
    if (!enabled) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce), (hover: none)").matches) return;
    const target = { x: 0, y: 0 };
    const cur = { x: 0, y: 0 };
    let raf = 0;
    const tick = () => {
      cur.x += (target.x - cur.x) * 0.06;
      cur.y += (target.y - cur.y) * 0.06;
      setOffset({ x: cur.x, y: cur.y });
      if (Math.abs(target.x - cur.x) > 0.0005 || Math.abs(target.y - cur.y) > 0.0005) {
        raf = requestAnimationFrame(tick);
      } else {
        raf = 0;
      }
    };
    const onMove = (e: PointerEvent) => {
      target.x = (e.clientX / window.innerWidth - 0.5) * 0.12;
      target.y = (e.clientY / window.innerHeight - 0.5) * 0.12;
      if (!raf) raf = requestAnimationFrame(tick);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(raf);
    };
  }, [enabled]);
  return offset;
}
