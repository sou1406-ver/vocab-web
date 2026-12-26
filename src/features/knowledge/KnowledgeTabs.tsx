"use client";
import { useState, type ReactNode } from "react";

export function KnowledgeTabs({ panels }: { panels: { id: string; label: string; content: ReactNode }[] }) {
  const [shown, setShown] = useState(panels[0].id);
  return (
    <>
      <div className="page-heading">
        <h1 tabIndex={-1}>Kiến thức</h1>
        {panels.length > 1 && (
          <div className="segmented" role="group" aria-label="Loại bài">
            {panels.map(({ id, label }) => (
              <button key={id} type="button" aria-pressed={shown === id} onClick={() => setShown(id)}>
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
      {panels.map(({ id, content }) => (
        <div className="knowledge-panel" key={id} hidden={shown !== id}>
          {content}
        </div>
      ))}
    </>
  );
}
