import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import ResumePage from "@/components/ui/portfolio-hero-with-paper-shaders";
import "./resume.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ResumePage
      site="anantha.dev"
      name="Anantha Datta"
      accentColor="hsl(215, 100%, 65%)"
      title="Software Engineer · CS Student"
      summary="Building low-latency voice agents, LLM / RAG systems and full-stack apps. Scaler School of Technology × BITS Pilani, Bengaluru."
      entries={[
        { org: "OpenEnv Hackathon", role: "Technical Mentor", period: "Apr 2026" },
        { org: "Independent / OSS", role: "AI & Systems Eng.", period: "2024 → 2025" },
        { org: "Scaler SST", role: "CS Student", period: "2024 → 2028" },
        { org: "BITS Pilani", role: "B.Sc. CS", period: "2024 → 2028" },
        { org: "Google Prompt Wars", role: "Top 5 Finalist", period: "—" },
        { org: "Google Fund My Crazy", role: "Top 50 Finalist", period: "Dec 2025" },
      ]}
      links={[
        { label: "Portfolio", href: "/" },
        { label: "GitHub", href: "https://github.com/erantianantha" },
        { label: "LinkedIn", href: "https://linkedin.com/in/ananthadattaeranti" },
        { label: "Email", href: "mailto:ananthadatta0623@gmail.com" },
      ]}
    />
  </StrictMode>,
);
