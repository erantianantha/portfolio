import MusicPortfolio, {
  type PortfolioConfig,
  type PortfolioLocation,
  type PortfolioProject,
} from "@/components/ui/music-portfolio";

const img = (id: string) =>
  `https://images.unsplash.com/photo-${id}?w=1920&q=80&auto=format&fit=crop`;

const GITHUB = "https://github.com/erantianantha";

// Column order: name | stack | domain | status | link
const projects: PortfolioProject[] = [
  { id: "voxa", artist: "Voxa", album: "SwiftUI · Python · FastAPI", category: "Voice AI", label: "Open source", year: "Repo ↗", href: `${GITHUB}/Voxa`, image: img("1478737270239-2f02b77fc618") },
  { id: "lexguard", artist: "LexGuard AI", album: "Python · LLM · NLP", category: "AI / ML", label: "Open source", year: "Repo ↗", href: `${GITHUB}/lexguard-ai`, image: img("1589829545856-d10d557cf95f") },
  { id: "rl-debate", artist: "RL Debate Simulator", album: "Next.js · FastAPI · RL", category: "AI / ML", label: "Open source", year: "Repo ↗", href: `${GITHUB}/Rl_debate_simulator`, image: img("1677442136019-21780ecad995") },
  { id: "rag-doc-seek", artist: "RAG Doc Seek", album: "TypeScript · Embeddings", category: "AI / ML", label: "Open source", year: "Repo ↗", href: `${GITHUB}/Rag--doc-seek-`, image: img("1526374965328-7f61d4dc18c5") },
  { id: "ai-calling-agent", artist: "AI Calling Agent", album: "Python · STT / TTS · LLM", category: "Voice AI", label: "In progress", year: "WIP", image: img("1531297484001-80022131f5a1") },
  { id: "expense-sync", artist: "Expense Sync", album: "React · Express · MongoDB", category: "Full-stack", label: "Open source", year: "Repo ↗", href: `${GITHUB}/expensesync-frontend`, image: img("1554224155-6726b3ff858f") },
  { id: "commerce-api", artist: "Commerce API", album: "Java · Spring Boot · JPA", category: "Systems", label: "Open source", year: "Repo ↗", href: `${GITHUB}/commerce-api`, image: img("1558494949-ef010cbdcc31") },
  { id: "daily-zen", artist: "Daily Zen Streak", album: "React · PWA · Hooks", category: "Full-stack", label: "Open source", year: "Repo ↗", href: `${GITHUB}/daily-zen-streak`, image: img("1555066931-4365d14bab8c") },
  { id: "warrior-game", artist: "Warrior Game", album: "Godot · GDScript", category: "Game dev", label: "Open source", year: "Repo ↗", href: `${GITHUB}/warrior-game`, image: img("1511512578047-dfb367046420") },
];

const config: PortfolioConfig = {
  timeZone: "Asia/Kolkata",
  timeUpdateInterval: 1000,
  idleDelay: 4000,
  debounceDelay: 100,
};

// Bengaluru
const location: PortfolioLocation = {
  latitude: "12.9716° N",
  longitude: "77.5946° E",
  display: true,
};

export default function ProjectsIndex() {
  return (
    <MusicPortfolio
      title="Project index"
      PROJECTS_DATA={projects}
      CONFIG={config}
      LOCATION={location}
    />
  );
}
