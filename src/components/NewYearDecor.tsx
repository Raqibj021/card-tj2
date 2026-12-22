import { Sparkles } from "lucide-react";

// Snowfall is pure CSS; positions are fixed so the layout is stable between renders.
const flakes = Array.from({ length: 28 }, (_, i) => ({
  left: (i * 37) % 100,
  size: 4 + ((i * 7) % 7),
  delay: -((i * 13) % 20),
  duration: 9 + ((i * 5) % 9)
}));

export function NewYearSnow() {
  return (
    <div className="ny-snow" aria-hidden>
      {flakes.map((f, i) => (
        <i key={i} style={{ left: `${f.left}%`, width: f.size, height: f.size, animationDelay: `${f.delay}s`, animationDuration: `${f.duration}s` }} />
      ))}
    </div>
  );
}

export function NewYearHero() {
  return (
    <div className="ny-hero" aria-hidden>
      <Sparkles className="ny-spark s1" size={18} />
      <svg className="ny-santa" viewBox="0 0 120 120" width="104" height="104">
        <g>
          <path d="M20 54 L60 6 L100 54 Z" fill="#dc2626" />
          <circle cx="60" cy="6" r="9" fill="#ffffff" />
          <path d="M14 50 Q60 38 106 50 L106 62 Q60 52 14 62 Z" fill="#ffffff" />
          <circle cx="60" cy="72" r="30" fill="#fcd9b6" />
          <path d="M30 76 Q60 130 90 76 Q92 112 60 114 Q28 112 30 76 Z" fill="#ffffff" />
          <circle cx="49" cy="68" r="3.2" fill="#1f2937" />
          <circle cx="71" cy="68" r="3.2" fill="#1f2937" />
          <ellipse cx="60" cy="80" rx="5" ry="4" fill="#ef4444" />
        </g>
      </svg>
      <svg className="ny-gift" viewBox="0 0 64 64" width="66" height="66">
        <rect x="10" y="24" width="44" height="32" rx="4" fill="#dc2626" />
        <rect x="7" y="15" width="50" height="11" rx="3" fill="#fbbf24" />
        <rect x="28.5" y="15" width="7" height="41" fill="#fbbf24" />
      </svg>
      <Sparkles className="ny-spark s2" size={14} />
    </div>
  );
}
