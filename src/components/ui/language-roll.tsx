import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export interface LanguageRollProps {
  /** Names in several scripts; the LAST entry is the one every letter lands on. */
  names: { lang: string; text: string }[];
  /** How many times each letter cycles through the other scripts before landing. */
  rounds?: number;
  /** Shortest / longest roll per letter, in ms. */
  minDuration?: number;
  maxDuration?: number;
  /** Extra start delay per letter (left to right), in ms. */
  stagger?: number;
  /** Delay before the first roll on mount, in ms. */
  startDelay?: number;
  /** Replay when the pointer enters. */
  replayOnHover?: boolean;
  className?: string;
}

const segmenter =
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null;

/** Split into user-perceived characters, dropping spaces and name separators. */
function glyphs(text: string): string[] {
  const parts = segmenter ? [...segmenter.segment(text)].map((s) => s.segment) : Array.from(text);
  return parts.filter((c) => c.trim() !== "" && c !== "·" && c !== "・");
}

const isLatin = (c: string) => /^[\p{Script=Latin}\d]+$/u.test(c);

function shuffled<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

interface Column {
  reel: string[]; // last item is the final letter
  duration: number;
  delay: number;
}

/**
 * Each letter of the final name rolls independently through characters taken
 * from the same position in the other scripts, then lands on the final letter.
 */
export default function LanguageRoll({
  names,
  rounds = 2,
  minDuration = 550,
  maxDuration = 1000,
  stagger = 45,
  startDelay = 350,
  replayOnHover = true,
  className,
}: LanguageRollProps) {
  const reduce =
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finalName = names[names.length - 1]?.text ?? "";

  // Each play gets an id; a play has "landed" once landedFor catches up with it.
  const [playId, setPlayId] = useState(0);
  const [landedFor, setLandedFor] = useState(reduce ? 0 : -1);
  const landed = landedFor === playId;
  const busyUntil = useRef(0);

  const columns = useMemo<(Column | null)[]>(() => {
    const finalChars = Array.from(finalName);
    const letterCount = finalChars.filter((c) => c.trim() !== "").length;
    const sources = names
      .slice(0, -1)
      .map((n) => glyphs(n.text))
      .filter((g) => g.length);
    let li = 0;
    return finalChars.map((ch, pos) => {
      if (ch.trim() === "") return null; // spaces stay put
      const pool = sources.map((g) => g[Math.min(g.length - 1, Math.floor((li * g.length) / letterCount))]);
      li++;
      const reel: string[] = [];
      for (let r = 0; r < rounds; r++) reel.push(...shuffled(pool));
      reel.push(ch);
      return {
        reel,
        duration: minDuration + Math.random() * (maxDuration - minDuration),
        delay: pos * stagger + Math.random() * 80,
      };
    });
    // playId is a dependency on purpose: every replay re-randomises reels and timings.
  }, [finalName, names, rounds, minDuration, maxDuration, stagger, playId]);

  const longest = Math.max(0, ...columns.map((c) => (c ? c.delay + c.duration : 0)));

  // Reels mount at the top (no transition); two frames later they roll to the final letter.
  useEffect(() => {
    if (reduce) return;
    let raf = 0;
    const t = window.setTimeout(
      () => {
        raf = requestAnimationFrame(() => {
          raf = requestAnimationFrame(() => {
            busyUntil.current = performance.now() + longest;
            setLandedFor(playId);
          });
        });
      },
      playId === 0 ? startDelay : 0,
    );
    return () => {
      window.clearTimeout(t);
      cancelAnimationFrame(raf);
    };
  }, [playId, reduce, startDelay, longest]);

  const replay = () => {
    if (reduce || !landed || performance.now() < busyUntil.current) return;
    setPlayId((n) => n + 1);
  };

  return (
    <span className={cn("language-roll", className)} onMouseEnter={replayOnHover ? replay : undefined}>
      <span className="sr-only">{finalName}</span>
      <span className="language-roll-word" aria-hidden="true">
        {columns.map((col, i) =>
          col === null ? (
            <span key={`space-${i}`} className="language-roll-space">
              {" "}
            </span>
          ) : (
            <span key={`${playId}-${i}`} className="language-roll-col">
              {/* Invisible final letter sets the column width, so spacing matches plain text. */}
              <span className="language-roll-sizer">{col.reel[col.reel.length - 1]}</span>
              <span
                className="language-roll-reel"
                style={{
                  transform: reduce
                    ? "none"
                    : landed
                    ? `translateY(calc(${-(col.reel.length - 1)} * var(--roll-h)))`
                    : "translateY(0)",
                  transition: landed && !reduce
                    ? `transform ${Math.round(col.duration)}ms cubic-bezier(0.15, 0.6, 0.2, 1) ${Math.round(col.delay)}ms`
                    : "none",
                }}
              >
                {(reduce ? col.reel.slice(-1) : col.reel).map((g, k) => (
                  <span key={k} className="language-roll-glyph">
                    <span className={isLatin(g) ? undefined : "is-foreign"}>{g}</span>
                  </span>
                ))}
              </span>
            </span>
          ),
        )}
      </span>
    </span>
  );
}
