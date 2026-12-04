import { StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import Hero from "@/components/hero";
import AsciiBackground from "@/components/ui/ascii-background";
import ProjectsIndex from "@/components/projects-index";
import DotNameFooter from "@/components/ui/dot-name-footer";
import { initHighlightOnScroll } from "./highlight-on-scroll";
import "./index.css";

// React "islands": the rest of index.html stays static HTML.
const mount = (id: string, node: ReactNode) => {
  const el = document.getElementById(id);
  if (el) createRoot(el).render(<StrictMode>{node}</StrictMode>);
};

mount("ascii-bg-root", <AsciiBackground src="/ascii-source.jpg" />);
mount("hero-shader-root", <Hero />);
mount("music-portfolio-root", <ProjectsIndex />);
mount("footer-name-root", <DotNameFooter text="anantha" color="hsl(215, 100%, 65%)" fontFamily='"Fraunces", Georgia, serif' fontWeight={800} />);

initHighlightOnScroll();
