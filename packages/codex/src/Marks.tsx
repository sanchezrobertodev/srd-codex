import { artFor, creatureTypeIcon, isArt } from "@dnd/assets";
import { costLabel } from "./entries";
import type { CodexChapter } from "./route";

// Marks always accompany a written label. Only the text contributes to its accessible name.
export function CreatureMark({ type }: { type: string }) {
  const icon = creatureTypeIcon(type);
  return icon ? <span aria-hidden="true" className="book-mark creature-mark" style={{ maskImage: `url("${icon}")` }} /> : null;
}

export function SchoolMark({ school }: { school: string }) {
  const art = artFor("school", school.toLowerCase(), "thumb");
  return isArt(art) ? <img className="book-mark codex-school-mark" src={art.src} alt="" aria-hidden="true" loading="lazy" decoding="async" /> : null;
}

// Relative silhouettes for the six categories, not literal heights.
const sizes: Record<string, number> = { tiny: 0.38, small: 0.51, medium: 0.64, large: 0.77, huge: 0.89, gargantuan: 1 };
export function SizeMark({ size }: { size: string }) {
  const scale = sizes[size.toLowerCase()];
  if (!scale) return null;
  return (
    <svg aria-hidden="true" className="book-mark size-mark" viewBox="0 0 24 24" fill="currentColor">
      <path d="M3 2v20m0-19h5M3 8h3m-3 4h5m-5 5h3m-3 4h18" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <g transform={`translate(14.5 21) scale(${scale})`}>
        <circle cy="-17" r="2.45" />
        <path d="M-2-14h4q3 .3 3.3 3.5L6-6H4l-1.3-5L3 0H.8L0-6-.8 0H-3l.3-11L-4-6h-2l.7-4.5Q-5-13.7-2-14Z" />
      </g>
    </svg>
  );
}

function Coin({ metal = "gp" }: { metal?: string }) {
  return <span className="book-mark coin-mark" data-metal={metal} aria-hidden="true" />;
}

export function Price({ gp }: { gp: number }) {
  const label = costLabel(gp);
  return <span className="book-price"><Coin metal={label.slice(-2)} />{label}</span>;
}

export function WeightMark() {
  return (
    <svg className="book-mark" aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
      <circle cx="12" cy="6" r="3.5" stroke="currentColor" strokeWidth="2.3" fill="none" />
      <path d="M6 8h12l4 13H2z" />
    </svg>
  );
}

export function FilterMark({ chapter, field, value }: { chapter: CodexChapter; field: string; value: string }) {
  if (field === "size") return <SizeMark size={value} />;
  if (field === "type" && chapter === "bestiary") return <CreatureMark type={value} />;
  if (field === "school") return <SchoolMark school={value} />;
  if (field === "cost") return <Coin />;
  if (field === "wt") return <WeightMark />;
  return null;
}
