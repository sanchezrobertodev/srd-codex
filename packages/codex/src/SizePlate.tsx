import { useEffect, useRef, useState } from "react";
import { artFor, isArt } from "@dnd/assets";
import { ART_KIND } from "./art";
import { entry, raceById } from "./entries";
import type { createMiniature } from "./miniature";
import type { Model } from "./models";
import type { CodexChapter } from "./route";
import { characterHeights, measurePlate, type ReferenceRace } from "./scale";
import "./scale.css";

const choices = Object.keys(characterHeights) as ReferenceRace[];
const metres = (n: number) => Number(n.toFixed(2)).toString() + " m";
const preference = "codex:reference-race";
function lastRace(): ReferenceRace {
  try {
    const value = localStorage.getItem(preference);
    return choices.find(id => value === id) ?? "human";
  } catch {
    return "human";
  }
}

// The square art files have unequal transparent margins. Measure the ink,
// so the feet land on the baseline and the head reaches the stated height.
function Figure({ chapter, id, measure }: {
  chapter: CodexChapter; id: string; measure: (aspect: number) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const art = artFor(ART_KIND[chapter], id, "page");
    if (!isArt(art)) { setFailed(true); return; }
    const img = new Image();
    const canvas = ref.current!;
    img.onerror = () => setFailed(true);
    img.onload = () => {
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) { setFailed(true); return; }
      const w = canvas.width = img.naturalWidth;
      const h = canvas.height = img.naturalHeight;
      ctx.drawImage(img, 0, 0);
      let l = w, r = -1, t = h, b = -1;
      try {
        const pixels = ctx.getImageData(0, 0, w, h).data;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          if (pixels[4 * (y * w + x) + 3]! < 32) continue;
          l = Math.min(l, x); r = Math.max(r, x);
          t = Math.min(t, y); b = Math.max(b, y);
        }
      } catch { setFailed(true); return; }
      if (r < l || b < t) { setFailed(true); return; }
      canvas.width = r - l + 1;
      canvas.height = b - t + 1;
      ctx.drawImage(img, -l, -t);
      measure(canvas.width / canvas.height);
    };
    img.src = art.src;
    return () => { img.onload = img.onerror = null; };
  }, [chapter, id, measure]);
  return failed ? <span role="status">Art unavailable</span> : <canvas ref={ref} aria-hidden="true" />;
}

function Turntable({ model, measure }: { model: Model; measure: (aspect: number) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const controls = useRef<ReturnType<typeof createMiniature> | null>(null);
  const [message, setMessage] = useState("Loading miniature…");
  useEffect(() => {
    let done = false;
    import("./miniature").then(({ createMiniature }) => {
      if (!done) controls.current = createMiniature(host.current!, model, setMessage, { onScaleAspect: measure });
    }).catch(() => { if (!done) setMessage("3D unavailable. Choose the illustration."); });
    return () => {
      done = true;
      controls.current?.dispose();
      controls.current = null;
    };
  }, [model, measure]);
  return <>
    <div ref={host} className="scale-turn" tabIndex={0} role="group"
      aria-label={model.name + ". Drag or use the left and right arrows to rotate. Home resets."}
      onKeyDown={e => {
        if (e.key === "Home") controls.current?.reset();
        else if (e.key === "ArrowLeft" || e.key === "ArrowRight") controls.current?.turn(e.key === "ArrowLeft" ? -0.18 : 0.18);
        else return;
        e.preventDefault();
      }} />
    {message && <div role="status" className="scale-loading">{message}</div>}
  </>;
}

type PlateProps = {
  chapter: CodexChapter;
  id: string;
  model: Model | undefined;
  estimate: number;
  start3D: boolean;
  close: () => void;
};
export function SizePlate({ chapter, id, model, estimate, start3D, close }: PlateProps) {
  const [three, setThree] = useState(start3D && !!model);
  const [race, setRace] = useState(lastRace);
  const [custom, setCustom] = useState(String(estimate));
  const [artAspect, setArtAspect] = useState(0.8);
  const [modelAspect, setModelAspect] = useState(1);
  const [raceAspect, setRaceAspect] = useState(0.5);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const field = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const observer = new ResizeObserver(([e]) => {
      if (e) setBox({ width: e.contentRect.width, height: e.contentRect.height });
    });
    observer.observe(field.current!);
    return () => observer.disconnect();
  }, []);
  const name = entry(chapter, id)!.name;
  const refName = raceById.get(race)!.name;
  const a = characterHeights[race];
  const valid = Number(custom) >= 0.01 && Number(custom) <= 50;
  const b = valid ? Number(custom) : estimate;
  const aspect = three ? modelAspect : artAspect;
  const { gap, px, ticks } = measurePlate(box.width, box.height, a, b, raceAspect, aspect);
  const reference = a * px, subject = b * px;
  return <>
    <header className="studio-head">
      <h2>Size comparison</h2>
      <button type="button" className="studio-close" aria-label="Close comparison" onClick={close}>×</button>
    </header>
    <section className="scale-content">
      <div className="scale-tools">
        <label>Reference character
          <select value={race} onChange={e => {
            const next = e.target.value as ReferenceRace;
            setRace(next);
            try { localStorage.setItem(preference, next); } catch { /* This session still works without storage. */ }
          }}>
            {choices.map(key => <option key={key} value={key}>
              {raceById.get(key)!.name} · {metres(characterHeights[key])}
            </option>)}
          </select>
        </label>
        {model && <div role="group" aria-label="Comparison view" className="scale-toggle">
          <button aria-pressed={!three} onClick={() => setThree(false)}>2D</button>
          <button aria-pressed={three} onClick={() => setThree(true)}>3D</button>
        </div>}
      </div>
      <div className="scale-heading" aria-live="polite">
        <div><strong>{refName}</strong><span>{metres(a)}</span></div>
        <span aria-hidden="true">✦</span>
        <div><strong>{name}</strong><span>{metres(b)}</span></div>
      </div>
      <div className="scale-chart">
        <div className="scale-space" ref={field}>
        <div className="scale-field" style={{ gap, height: Math.max(reference, subject) }}>
          <div className="scale-rule" aria-hidden="true">
            <i style={{ bottom: 0 }}>0 m</i>
            {ticks.map(n => <i key={n} style={{ bottom: n * px }}>{Number(n.toFixed(2))} m</i>)}
          </div>
          <div className="scale-figure" style={{ width: reference * raceAspect, height: reference }}>
            <Figure chapter="races" key={race} id={race} measure={setRaceAspect} />
          </div>
          <div className="scale-figure" style={{ width: subject * aspect, height: subject }}>
            {three && model ? <Turntable model={model} measure={setModelAspect} />
              : <Figure chapter={chapter} id={id} measure={setArtAspect} />}
          </div>
        </div>
        </div>
      </div>
      <div className="scale-note">
        {three ? "Drag the model or use ← → to rotate. " : ""}
        Heights are estimates for the poses shown, including gear.
      </div>
      <div className="scale-adjust">
        <label>{chapter === "armory" ? "Item" : "Creature"} height
          <input type="number" inputMode="decimal" min="0.01" max="50" step="0.01" value={custom}
            aria-invalid={!valid} onChange={e => setCustom(e.target.value)}
            onBlur={() => { if (!valid) setCustom(String(estimate)); }} /> m
        </label>
        <button className="folio-button" disabled={valid && b === estimate} onClick={() => setCustom(String(estimate))}>Reset</button>
      </div>
    </section>
  </>;
}
