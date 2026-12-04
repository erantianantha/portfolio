import { StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import Hero from "@/components/hero";
import AsciiBackground from "@/components/ui/ascii-background";
import ProjectsIndex from "@/components/projects-index";
import DotNameFooter from "@/components/ui/dot-name-footer";
import { initHighlightOnScroll } from "./highlight-on-scroll";
import { GB, useTheme } from "./theme";
import "./index.css";

// React "islands": the rest of index.html stays static HTML.
const mount = (id: string, node: ReactNode) => {
  const el = document.getElementById(id);
  if (el) createRoot(el).render(<StrictMode>{node}</StrictMode>);
};

function ThemedBackground() {
  const theme = useTheme();
  // Remount on theme change: the background bakes its colours when it builds.
  return theme === "gameboy" ? (
    <AsciiBackground
      key="gameboy"
      src="/ascii-source.jpg"
      palette={[GB.c0, GB.c1, GB.c2]}
      opacity={0.32}
      scrimColor="155, 188, 15"
      scrimStrength={0.55}
      lights={[]}
      pfx={{ filmGrain: { enabled: true, intensity: 25 }, glitch: { enabled: true, intensity: 20 } }}
    />
  ) : (
    <AsciiBackground key="default" src="/ascii-source.jpg" />
  );
}

function ThemedFooterName() {
  const theme = useTheme();
  return theme === "gameboy" ? (
    <DotNameFooter text="anantha" color={GB.c0} activeColor={GB.c2} fontFamily='"Press Start 2P", monospace' fontWeight={400} />
  ) : (
    <DotNameFooter text="anantha" color="hsl(215, 100%, 65%)" fontFamily='"Fraunces", Georgia, serif' fontWeight={800} />
  );
}

mount("ascii-bg-root", <ThemedBackground />);
mount("hero-shader-root", <Hero />);
mount("music-portfolio-root", <ProjectsIndex />);
mount("footer-name-root", <ThemedFooterName />);

initHighlightOnScroll();
