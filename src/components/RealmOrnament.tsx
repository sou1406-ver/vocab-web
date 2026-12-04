// Fill the rim in stages while leaving the lower-right quadrant clear for the badge.
const positions = [-34, 34, 0, -81, 81, 180, -132, -106, 58, -58, -156, 100];
type Motif = "leaf" | "stud" | "bead" | "kite" | "flame" | "crown";
type Placement = [Motif, number];

const placements = Array.from({ length: 12 }, (_, realm): Placement[] => {
  if (realm === 0) return [];
  return positions.slice(0, realm + 1).map((angle, index) => {
    if (realm === 11 && angle === 0) return ["crown", angle];
    if (realm >= 10) return [index % 2 === 0 || angle === 0 ? "flame" : "kite", angle];
    if (realm >= 7) return [index % 2 === 0 ? "kite" : "bead", angle];
    return [realm >= 4 ? "stud" : "leaf", angle];
  });
});

export const ornamentPlacements = (realm: number): readonly Placement[] => placements[realm] ?? [];

function Inlay({ motif }: { motif: Motif }) {
  switch (motif) {
    case "leaf":
      return <path d="M-4 1C-2-3 2-4 5-4c-1 4-4 6-9 5Z" />;
    case "stud":
      return <path d="M0-3.5 3.5-1v3L0 4l-3.5-2v-3Z" />;
    case "bead":
      return <circle r="2" />;
    case "kite":
      return <path d="M0-5 3 0 0 4-3 0Z" />;
    case "flame":
      return <path d="M0-6c2 4 4 5 4 8a4 4 0 0 1-8 0c0-2 1-4 4-8Z" />;
    case "crown":
      return <path className="realm-crown" d="M-10-6-5-2 0-8 5-2 10-6 7 4H-7Z M-7 6H7v2H-7Z" />;
  }
}

export function RealmOrnament({ realm }: { realm: number }) {
  const marks = ornamentPlacements(realm);
  if (!marks.length) return null;
  const radius = realm >= 10 ? 58 : realm >= 7 ? 55 : realm >= 4 ? 53 : 51;
  return (
    <svg className="realm-ornament" viewBox="-67 -67 134 134" aria-hidden="true" focusable="false">
      <g className="realm-trim">
        {realm >= 4 && <circle r="51.5" strokeWidth="1" />}
        {realm >= 7 && <circle r="54" strokeWidth="1.2" />}
        {realm >= 10 && <circle r="56.5" strokeWidth="1.5" />}
      </g>
      {marks.map(([motif, angle]) => (
        <g key={angle} transform={`rotate(${angle}) translate(0 ${-radius})`}>
          <Inlay motif={motif} />
        </g>
      ))}
    </svg>
  );
}
