"use client";
import { useState, type ReactNode } from "react";

export function KnowledgeTabs({ panels }: { panels: { id: string; label: string; content: ReactNode }[] }) {
  const [shown, setShown] = useState(panels[0].id);
  return (
    <section className="knowledge-texts" aria-labelledby="knowledge-texts-title">
      <header>
        <h2 id="knowledge-texts-title">{panels.find(({ id }) => id === shown)?.label}</h2>
        {panels.length > 1 && (
          <div className="segmented" role="group" aria-label="Loại bài">
            {panels.map(({ id, label }) => (
              <button key={id} type="button" aria-pressed={shown === id} onClick={() => setShown(id)}>
                {label}
              </button>
            ))}
          </div>
        )}
      </header>
      {panels.map(({ id, content }) => (
        <div key={id} hidden={shown !== id}>
          {content}
        </div>
      ))}
    </section>
  );
}
