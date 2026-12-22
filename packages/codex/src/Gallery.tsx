import { useEffect, useRef, useState } from "react";
import { Art, CompareSize, Cube, Dialog, standalone, useStudio } from "./Studio";
import { models, type Model } from "./models";
import type { createMiniature } from "./miniature";

export function Gallery({ initial, visit }: { initial: Model; visit: (model: Model) => void }) {
  const studio = useStudio()!;
  const [model, setModel] = useState(initial);
  const active = models.findIndex(m => m.id === model.assetId);
  const host = useRef<HTMLDivElement>(null);
  const controls = useRef<ReturnType<typeof createMiniature> | null>(null);
  const [message, setMessage] = useState("Loading miniature…");
  const [spin, setSpin] = useState(false);
  useEffect(() => {
    if (standalone) return;
    let cancelled = false;
    setMessage("Loading miniature…");
    setSpin(false);
    import("./miniature")
      .then(({ createMiniature }) => {
        if (!cancelled) controls.current = createMiniature(host.current!, model, setMessage);
      })
      .catch(() => {
        if (!cancelled) setMessage("3D is unavailable here. Try a browser with WebGL 2 enabled.");
      });
    return () => {
      cancelled = true;
      controls.current?.dispose();
      controls.current = null;
    };
  }, [model]);
  useEffect(() => {
    if (!spin) return;
    let frame = 0,
      last = performance.now();
    const tick = (now: number) => {
      controls.current?.turn(Math.min(50, now - last) * 0.00055);
      last = now;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [spin]);
  const close = () => studio.open(null);
  const steps: Record<string, [number, number, number]> = {
    ArrowLeft: [-0.2, 0, 1],
    ArrowRight: [0.2, 0, 1],
    ArrowUp: [0, -0.13, 1],
    ArrowDown: [0, 0.13, 1],
    "+": [0, 0, 0.84],
    "=": [0, 0, 0.84],
    "-": [0, 0, 1.19],
  };
  return (
    <Dialog title="3D gallery" className="gallery" close={close}>
      <header className="studio-head">
        <h2>
          <Cube /> 3D Gallery
        </h2>
        <button className="studio-close" onClick={close} aria-label="Close gallery">
          ×
        </button>
      </header>
      <div className="gallery-page">
        <section className="theatre">
          <div className="theatre-title">
            <span>
              {model.chapter === "bestiary" ? "Bestiary" : "Armory"} · {active + 1} / {models.length}
            </span>
            <h3>{model.name}</h3>
          </div>
          <div
            ref={host}
            className="sculpt"
            tabIndex={0}
            role="group"
            aria-label={`3D model of ${model.name}. Arrow keys rotate, plus and minus zoom, Home resets.`}
            onPointerDown={() => setSpin(false)}
            onKeyDown={(e) => {
              const step = steps[e.key];
              if (!step && e.key !== "Home") return;
              e.preventDefault();
              setSpin(false);
              if (step) controls.current?.turn(...step);
              else controls.current?.reset();
            }}
          />
          {message && (
            <div role="status" className="gallery-status">
              {message !== "Loading miniature…" && <Art chapter={model.chapter} id={model.id} />}
              {message}
            </div>
          )}
          <div className="viewer-actions">
            <button disabled={!!message} onClick={() => controls.current?.turn(0, 0, 1.2)} aria-label="Zoom out">
              −
            </button>
            <button disabled={!!message} onClick={() => controls.current?.turn(0, 0, 0.83)} aria-label="Zoom in">
              +
            </button>
            <button
              disabled={!!message}
              onClick={() => {
                setSpin(false);
                controls.current?.portrait();
              }}
            >
              {model.chapter === "bestiary" ? "Portrait" : "Detail"}
            </button>
            <button disabled={!!message} aria-pressed={spin} onClick={() => setSpin(!spin)}>
              {spin ? "Pause" : "Spin"}
            </button>
            <button
              disabled={!!message}
              onClick={() => {
                setSpin(false);
                controls.current?.reset();
              }}
            >
              Reset
            </button>
          </div>
        </section>
        <nav className="model-list scrollbar-thin" aria-label="Miniatures">
          {models.map((m) => (
            <button key={m.id} aria-pressed={model.assetId === m.id} onClick={() => setModel(m)}>
              <Art chapter={m.chapter} id={m.id} small />
              <span>{m.name}</span>
            </button>
          ))}
        </nav>
      </div>
      <footer className="studio-foot">
        <CompareSize chapter={model.chapter} id={model.id} gallery={model} pause={() => setSpin(false)} />
        <span className="gallery-hint">Drag to rotate. Scroll or pinch to zoom.</span>
        <button className="folio-button primary" onClick={() => visit(model)}>
          Open entry →
        </button>
      </footer>
    </Dialog>
  );
}
