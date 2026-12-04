import LanguageRoll from "@/components/ui/language-roll";
import ResumePage from "@/components/ui/portfolio-hero-with-paper-shaders";
import { GB, useTheme } from "@/theme";

// Rolls through scripts and stops on English.
const NAMES = [
  { lang: "zh", text: "阿南塔·达塔" },
  { lang: "ja", text: "アナンタ・ダッタ" },
  { lang: "ru", text: "Ананта Датта" },
  { lang: "ta", text: "அனந்தா தத்தா" },
  { lang: "te", text: "అనంత దత్తా" },
  { lang: "hi", text: "अनंत दत्ता" },
  { lang: "en", text: "Anantha Datta" },
];

// Content mirrors the original #hero markup in index.html (kept there for print/PDF).
export default function Hero() {
  const theme = useTheme();
  return (
    <ResumePage
      site="Distributed Systems · Conversational AI · Full-Stack Architectures"
      showThemeToggle={false}
      followCursor
      name={<LanguageRoll names={NAMES} />}
      accentColor={theme === "gameboy" ? GB.c0 : "hsl(215, 80%, 58%)"}
      backColor="rgba(0, 0, 0, 0)"
      title=""
      summary={
        <>
          Computer Science student at Scaler School of Technology developing
          distributed full-stack architectures, <mark className="hl">low-latency conversational AI agents</mark>,
          and optimized software systems.
        </>
      }
      tags={["AI Agents", "Full-Stack / MERN", "Voice AI", "LLM Orchestration", "Spring Boot", "React", "System Design"]}
      entries={[]}
      links={[
        { label: "GitHub →", href: "https://github.com/erantianantha" },
        { label: "LinkedIn →", href: "https://linkedin.com/in/ananthadattaeranti" },
        { label: "Projects", href: "#projects" },
      ]}
      // Clear the fixed 75px site nav.
      panelClassName="pt-[123px] pb-12"
    />
  );
}
