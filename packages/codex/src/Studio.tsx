import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { artFor, isArt } from "@dnd/assets";
import { ART_KIND } from "./art";
import { estimatedHeight } from "./scale";
import { SizePlate } from "./SizePlate";
import { findModel, type Model } from "./models";
import { decodeBook, encodeBook, storageKey, type Brew } from "./homebrew";
import type { CodexChapter } from "./route";

declare const __CODEX_SINGLE__: boolean;
export const standalone = typeof __CODEX_SINGLE__ !== "undefined" && __CODEX_SINGLE__;
export const hasViewer = () => !standalone && typeof location !== "undefined" && /^https?:$/.test(location.protocol);

export type Tool = { page: "editor"; draft: Brew } | { page: "gallery"; model: Model };
type StudioState = {
  entries: Brew[];
  open: (tool: Tool | null) => void;
  persist: (next: Brew[]) => void;
  tool: Tool | null;
  warning: string;
};
const Studio = createContext<StudioState | null>(null);
export const useStudio = () => useContext(Studio);
function readBook() {
  try {
    const raw = localStorage.getItem(storageKey);
    return { raw, entries: raw ? decodeBook(raw) : [], warning: "" };
  } catch {
    return { raw: null, entries: [], warning: "Cannot read your homebrew collection. Check browser storage before saving." };
  }
}
export function StudioProvider({ children }: { children: ReactNode }) {
  const [book, setBook] = useState(readBook);
  const [tool, open] = useState<Tool | null>(null);
  useEffect(() => {
    // Catch up with edits from another tab once a draft closes.
    if (!tool) {
      const current = readBook();
      setBook((old) => (current.raw === old.raw && old.warning === current.warning ? old : current));
    }
    const refresh = (e: StorageEvent) => {
      if ((e.key === storageKey || e.key === null) && tool?.page !== "editor") setBook(readBook());
    };
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, [tool]);
  function persist(next: Brew[]) {
    if (book.warning) throw Error(book.warning);
    const raw = encodeBook(next);
    if (readBook().raw !== book.raw) throw Error("Your collection changed in another tab. Reload before editing.");
    try {
      localStorage.setItem(storageKey, raw);
    } catch {
      throw Error("Could not save. Check browser storage or use a smaller picture.");
    }
    setBook({ raw, entries: next, warning: "" });
  }
  return <Studio.Provider value={{ ...book, tool, open, persist }}>{children}</Studio.Provider>;
}

export function Dialog({
  title,
  close,
  children,
  className,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  className: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className={`studio ${className}`}
      aria-label={title}
      onCancel={(e) => {
        e.stopPropagation();
        e.preventDefault();
        close();
      }}
    >
      {children}
    </dialog>
  );
}
export function Art({ chapter, id, small = false }: { chapter: CodexChapter; id: string; small?: boolean }) {
  if (!id) return null;
  if (id.startsWith("data:image/")) return <img src={id} alt="" />;
  const art = artFor(chapter === "classes" && !small ? "class-art" : ART_KIND[chapter], id, small ? "thumb" : "page");
  return isArt(art) ? (
    <img
      src={art.src}
      alt=""
      onError={({ currentTarget }) => {
        const thumb = artFor(ART_KIND[chapter], id, "thumb");
        if (isArt(thumb) && currentTarget.getAttribute("src") !== thumb.src) currentTarget.src = thumb.src;
      }}
    />
  ) : null;
}
export function Cube() {
  return (
    <svg
      width="20"
      height="20"
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    >
      <path d="M12 2 22 7.5V17L12 22 2 17V7.5ZM2 7.5l10 5 10-5M12 12.5V22M7 5l10 5" />
    </svg>
  );
}
type Subject = { chapter: CodexChapter; id: string };
export function CompareSize({ chapter, id, gallery, pause }: Subject & { gallery?: Model; pause?: () => void }) {
  const [open, setOpen] = useState(false);
  const estimate = estimatedHeight(chapter, id);
  if (!estimate || !hasViewer()) return null;
  const close = () => setOpen(false);
  return <>
    <button type="button" className="folio-button size-button" onClick={() => { pause?.(); setOpen(true); }}>
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="m2 16 14-14 6 6L8 22Z M5 13l3 3 M8 10l2 2 M11 7l3 3 M14 4l2 2" />
      </svg>
      Compare size
    </button>
    {open && <Dialog title="Size comparison" className="size-plate" close={close}>
      <SizePlate chapter={chapter} id={id} model={gallery ?? findModel(chapter, id)}
        estimate={estimate} start3D={!!gallery} close={close} />
    </Dialog>}
  </>;
}

export function ViewModel({ chapter, id }: Subject) {
  const studio = useStudio();
  const found = findModel(chapter, id);
  if (!studio || !hasViewer() || (!found && !estimatedHeight(chapter, id))) return null;
  return (
    <div className="entry-tools">
      {found && <button className="view-model" onClick={() => studio.open({ page: "gallery", model: found })}>
        <Cube /> View in 3D
      </button>}
      <CompareSize chapter={chapter} id={id} />
    </div>
  );
}
