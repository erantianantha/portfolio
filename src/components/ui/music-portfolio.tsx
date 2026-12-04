import { useCallback, useEffect, useRef, useState, type Ref } from "react";
import { gsap } from "gsap";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";
import { cn } from "@/lib/utils";

gsap.registerPlugin(ScrambleTextPlugin);

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** One row. The five text fields are rendered as columns, left to right. */
export interface PortfolioProject {
  id: string | number;
  artist: string;
  album: string;
  category: string;
  label: string;
  year: string;
  /** Full-bleed background shown while the row is hovered/focused. */
  image?: string;
  /** Optional link; when set the whole row becomes a link. */
  href?: string;
}

export interface PortfolioConfig {
  /** IANA time zone for the corner clock, e.g. "Asia/Kolkata". */
  timeZone?: string;
  timeUpdateInterval?: number;
  /** ms of inactivity before the idle flicker animation starts. */
  idleDelay?: number;
  /** ms grace period when moving between rows. */
  debounceDelay?: number;
}

/** Keys become link labels (github → "GitHub"); values are URLs. */
export type PortfolioSocialLinks = Record<string, string | undefined>;

export interface PortfolioLocation {
  latitude?: string;
  longitude?: string;
  display?: boolean;
}

export interface PortfolioCallbacks {
  onProjectHover?: (project: PortfolioProject) => void;
  onProjectLeave?: () => void;
  onContainerLeave?: () => void;
  onIdleStart?: () => void;
  onThemeChange?: (theme: string) => void;
}

export interface MusicPortfolioProps {
  PROJECTS_DATA?: PortfolioProject[];
  LOCATION?: PortfolioLocation;
  CALLBACKS?: PortfolioCallbacks;
  CONFIG?: PortfolioConfig;
  SOCIAL_LINKS?: PortfolioSocialLinks;
  /** Screen-reader heading for the list. */
  title?: string;
  className?: string;
}

const TEXT_KEYS = ["artist", "album", "category", "label", "year"] as const;
type TextKey = (typeof TEXT_KEYS)[number];

const DEFAULT_CONFIG: Required<PortfolioConfig> = {
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  timeUpdateInterval: 1000,
  idleDelay: 4000,
  debounceDelay: 100,
};

const LINK_LABELS: Record<string, string> = {
  github: "GitHub",
  linkedin: "LinkedIn",
  email: "Email",
  x: "X",
  spotify: "Spotify",
};

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------------------------------------------------------------------------
// Time display
// ---------------------------------------------------------------------------

const TimeDisplay = ({ timeZone, interval }: { timeZone: string; interval: number }) => {
  const [time, setTime] = useState({ hours: "", minutes: "", dayPeriod: "" });

  useEffect(() => {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour12: true,
      hour: "numeric",
      minute: "2-digit",
    });
    const update = () => {
      const parts = formatter.formatToParts(new Date());
      const get = (type: Intl.DateTimeFormatPartTypes) =>
        parts.find((p) => p.type === type)?.value ?? "";
      setTime({ hours: get("hour"), minutes: get("minute"), dayPeriod: get("dayPeriod") });
    };
    update();
    const id = setInterval(update, interval);
    return () => clearInterval(id);
  }, [timeZone, interval]);

  return (
    <time className="corner-item bottom-right">
      {time.hours}
      <span className="time-blink">:</span>
      {time.minutes} {time.dayPeriod}
    </time>
  );
};

// ---------------------------------------------------------------------------
// Project row
// ---------------------------------------------------------------------------

interface ProjectItemProps {
  project: PortfolioProject;
  index: number;
  isActive: boolean;
  isIdle: boolean;
  onActivate: (index: number) => void;
  onDeactivate: () => void;
  ref?: Ref<HTMLLIElement>;
}

const ProjectItem = ({
  project,
  index,
  isActive,
  isIdle,
  onActivate,
  onDeactivate,
  ref,
}: ProjectItemProps) => {
  const textRefs = useRef<Partial<Record<TextKey, HTMLSpanElement | null>>>({});

  useEffect(() => {
    TEXT_KEYS.forEach((key) => {
      const el = textRefs.current[key];
      if (!el) return;
      gsap.killTweensOf(el);
      if (isActive && !prefersReducedMotion()) {
        gsap.to(el, {
          duration: 0.8,
          scrambleText: {
            text: project[key],
            chars: "qwerty1337h@ck3r",
            revealDelay: 0.3,
            speed: 0.4,
          },
        });
      } else {
        el.textContent = project[key];
      }
    });
  }, [isActive, project]);

  const Row = project.href ? "a" : "div";
  const linkProps = project.href
    ? { href: project.href, target: "_blank", rel: "noopener noreferrer" }
    : {};

  return (
    <li
      ref={ref}
      className={cn("project-item", isActive && "active", isIdle && "idle")}
      onMouseEnter={() => onActivate(index)}
      onMouseLeave={onDeactivate}
    >
      <Row
        className="project-row"
        {...linkProps}
        onFocus={() => onActivate(index)}
        onBlur={onDeactivate}
      >
        {TEXT_KEYS.map((key) => (
          <span
            key={key}
            ref={(el) => {
              textRefs.current[key] = el;
            }}
            className={cn("project-data hover-text", key)}
          >
            {project[key]}
          </span>
        ))}
      </Row>
    </li>
  );
};

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

const MusicPortfolio = ({
  PROJECTS_DATA = [],
  LOCATION = {},
  CALLBACKS = {},
  CONFIG = {},
  SOCIAL_LINKS = {},
  title = "Portfolio",
  className,
}: MusicPortfolioProps) => {
  const config = { ...DEFAULT_CONFIG, ...CONFIG };

  const [activeIndex, setActiveIndex] = useState(-1);
  const [isIdle, setIsIdle] = useState(true);

  const backgroundRef = useRef<HTMLDivElement>(null);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idleAnimationRef = useRef<gsap.core.Timeline | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const projectItemsRef = useRef<(HTMLLIElement | null)[]>([]);

  // Refs mirror values read inside timers so the callbacks below stay stable
  // (and don't capture stale state).
  const activeIndexRef = useRef(activeIndex);
  activeIndexRef.current = activeIndex;
  const latest = useRef({ PROJECTS_DATA, CALLBACKS, config });
  latest.current = { PROJECTS_DATA, CALLBACKS, config };

  // Preload background images
  useEffect(() => {
    PROJECTS_DATA.forEach((p) => {
      if (p.image) new Image().src = p.image;
    });
  }, [PROJECTS_DATA]);

  const startIdleAnimation = useCallback(() => {
    if (idleAnimationRef.current || prefersReducedMotion()) return;
    const items = projectItemsRef.current.filter(Boolean) as HTMLLIElement[];
    const timeline = gsap.timeline({ repeat: -1, repeatDelay: 2 });
    items.forEach((item, index) => {
      const hideTime = index * 0.05;
      const showTime = items.length * 0.05 * 0.5 + index * 0.05;
      timeline.to(item, { opacity: 0.05, duration: 0.1, ease: "power2.inOut" }, hideTime);
      timeline.to(item, { opacity: 1, duration: 0.1, ease: "power2.inOut" }, showTime);
    });
    idleAnimationRef.current = timeline;
    latest.current.CALLBACKS.onIdleStart?.();
  }, []);

  const stopIdleAnimation = useCallback(() => {
    if (!idleAnimationRef.current) return;
    idleAnimationRef.current.kill();
    idleAnimationRef.current = null;
    projectItemsRef.current.forEach((item) => item && gsap.set(item, { opacity: 1 }));
  }, []);

  const stopIdleTimer = useCallback(() => {
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    idleTimerRef.current = null;
  }, []);

  const startIdleTimer = useCallback(() => {
    stopIdleTimer();
    idleTimerRef.current = setTimeout(() => {
      if (activeIndexRef.current === -1) {
        setIsIdle(true);
        startIdleAnimation();
      }
    }, latest.current.config.idleDelay);
  }, [startIdleAnimation, stopIdleTimer]);

  const showBackground = (imageUrl: string) => {
    const bg = backgroundRef.current;
    if (!bg) return;
    bg.style.transition = "none";
    bg.style.transform = "translate(-50%, -50%) scale(1.2)";
    bg.style.backgroundImage = `url("${imageUrl}")`;
    bg.style.opacity = "1";
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        bg.style.transition =
          "opacity 0.6s ease, transform 0.8s cubic-bezier(0.25, 0.46, 0.45, 0.94)";
        bg.style.transform = "translate(-50%, -50%) scale(1.0)";
      });
    });
  };

  const hideBackground = () => {
    if (backgroundRef.current) backgroundRef.current.style.opacity = "0";
  };

  const handleActivate = useCallback(
    (index: number) => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      stopIdleAnimation();
      stopIdleTimer();
      setIsIdle(false);
      if (activeIndexRef.current === index) return;

      const project = latest.current.PROJECTS_DATA[index];
      setActiveIndex(index);
      if (project?.image) showBackground(project.image);
      if (project) latest.current.CALLBACKS.onProjectHover?.(project);
    },
    [stopIdleAnimation, stopIdleTimer],
  );

  const handleDeactivate = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      latest.current.CALLBACKS.onProjectLeave?.();
    }, latest.current.config.debounceDelay);
  }, []);

  const handleContainerLeave = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setActiveIndex(-1);
    hideBackground();
    latest.current.CALLBACKS.onContainerLeave?.();
    startIdleTimer();
  }, [startIdleTimer]);

  // Kick off the idle cycle once, clean everything up on unmount.
  useEffect(() => {
    startIdleTimer();
    return () => {
      stopIdleTimer();
      stopIdleAnimation();
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [startIdleTimer, stopIdleTimer, stopIdleAnimation]);

  const links = Object.entries(SOCIAL_LINKS).filter(
    (entry): entry is [string, string] => Boolean(entry[1]),
  );
  const showLocation = LOCATION.display !== false && (LOCATION.latitude || LOCATION.longitude);

  return (
    <div className={cn("music-portfolio", className)}>
      <div
        className={cn("portfolio-container", activeIndex !== -1 && "has-active")}
        onMouseLeave={handleContainerLeave}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) handleContainerLeave();
        }}
      >
        <h3 className="sr-only">{title}</h3>
        <ul className="project-list" role="list">
          {PROJECTS_DATA.map((project, index) => (
            <ProjectItem
              key={project.id}
              project={project}
              index={index}
              isActive={activeIndex === index}
              isIdle={isIdle}
              onActivate={handleActivate}
              onDeactivate={handleDeactivate}
              ref={(el) => {
                projectItemsRef.current[index] = el;
              }}
            />
          ))}
        </ul>
      </div>

      <div ref={backgroundRef} className="background-image" aria-hidden="true" />

      <aside className="corner-elements">
        <div className="corner-item top-left">
          <div className="corner-square" aria-hidden="true" />
        </div>
        {links.length > 0 && (
          // Deliberately not a <nav>: host pages often style `nav` globally.
          <div className="corner-item top-right" role="navigation" aria-label="Social links">
            {links.map(([key, url], i) => (
              <span key={key}>
                {i > 0 && " | "}
                <a
                  href={url}
                  {...(url.startsWith("mailto:") ? {} : { target: "_blank", rel: "noopener noreferrer" })}
                >
                  {LINK_LABELS[key] ?? key}
                </a>
              </span>
            ))}
          </div>
        )}
        {showLocation && (
          <div className="corner-item bottom-left">
            {[LOCATION.latitude, LOCATION.longitude].filter(Boolean).join(", ")}
          </div>
        )}
        <TimeDisplay timeZone={config.timeZone} interval={config.timeUpdateInterval} />
      </aside>
    </div>
  );
};

export default MusicPortfolio;
