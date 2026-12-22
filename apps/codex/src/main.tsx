import React from "react";
import ReactDOM from "react-dom/client";
import { Codex } from "@dnd/codex";
import cinzelLicense from "@fontsource-variable/cinzel/LICENSE?raw";
import crimsonLicense from "@fontsource-variable/crimson-pro/LICENSE?raw";
import "./index.css";

// Dev builds only: `await axeCheck()` in the console runs axe on the current screen (as in the game, DAG-53).
if (import.meta.env.DEV) {
  Object.assign(window, {
    axeCheck: async () => {
      const { default: axe } = await import("axe-core");
      const { violations } = await axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] });
      console.table(violations.map((v) => ({ rule: v.id, impact: v.impact, count: v.nodes.length, first: v.nodes[0]?.target.join(" ") })));
      return violations;
    },
  });
}

function Colophon() {
  const dialog = React.useRef<HTMLDialogElement>(null);
  return (
    <footer className="colophon">
      <span>System Reference Document 5.1</span>
      <button onClick={() => dialog.current?.showModal()}>Credits &amp; licenses</button>
      <dialog ref={dialog} aria-labelledby="credits-title">
        <h2 id="credits-title">Credits &amp; licenses</h2>
        <p>
          This work includes material from the System Reference Document 5.1 by Wizards of the Coast LLC, licensed under CC-BY-4.0. Data via 5e-bits/5e-database. Class and creature-type silhouettes by Lorc and Delapouite from{" "}
          <a className="underline" href="https://game-icons.net">game-icons.net</a>, licensed under{" "}
          <a className="underline" href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a>. Illustrations by Roberto Sanchez, made with AI image generation and reviewed by hand, licensed under{" "}
          <a className="underline" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Not affiliated with or endorsed by Wizards of the Coast.{" "}
          <a className="underline" href="https://github.com/sanchezrobertodev/srd-codex">Source</a>. Installable; works offline.
        </p>
        <details className="mt-3">
          <summary className="cursor-pointer">Font licenses</summary>
          <p className="whitespace-pre-wrap text-base">{cinzelLicense}</p>
          <p className="whitespace-pre-wrap text-base">{crimsonLicense}</p>
        </details>
        <form method="dialog"><button>Close</button></form>
      </dialog>
    </footer>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <main className="h-screen">
      <Codex footer={<Colophon />} />
    </main>
  </React.StrictMode>,
);
