import "./NewYearDecor.css";

// Snowfall is pure CSS; positions are fixed so the layout is stable between renders.
const flakes = Array.from({ length: 18 }, (_, i) => ({
  left: (i * 37) % 100,
  size: 1 + (i % 3),
  delay: -((i * 13) % 20),
  duration: 9 + ((i * 5) % 9)
}));

// Background decor: garland across the top, faint tree in the corner, falling snow.
export function NewYearSnow() {
  return (
    <div className="ny-snow" aria-hidden>
      <img className="ny-garland" src="/newyear/ornaments.webp" alt="" />
      <img className="ny-tree" src="/newyear/tree.webp" alt="" />
      {flakes.map((f, i) => (
        <i key={i} style={{ left: `${f.left}%`, width: f.size, height: f.size, animationDelay: `${f.delay}s`, animationDuration: `${f.duration}s` }} />
      ))}
    </div>
  );
}

export function NewYearHero() {
  return (
    <span className="ny-hero" aria-hidden>
      <img className="ny-santa" src="/newyear/santa.webp" alt="" width={104} height={104} />
      <img className="ny-gift" src="/newyear/gift.webp" alt="" width={66} height={60} />
    </span>
  );
}
