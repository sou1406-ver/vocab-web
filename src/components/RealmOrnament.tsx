// The inlays sit on the rim. The lower-right sector is reserved for the rank badge.
type Motif = "dash" | "rivet" | "diamond";
type Placement = [Motif, number];

const inlay = (motif: Motif, angles: number[]): Placement[] => angles.map((angle) => [motif, angle]);

const realms: Placement[][] = [
  [],
  inlay("dash", [-32, 32]),
  inlay("dash", [-62, -30, 30, 62]),
  [...inlay("dash", [-62, 62]), ...inlay("rivet", [-28, 0, 28])],
  inlay("rivet", [-32, 32]),
  inlay("rivet", [-67, -32, 32, 67]),
  [...inlay("rivet", [-69, -33, 33, 69]), ...inlay("diamond", [0])],
  inlay("diamond", [-35, 35]),
  [...inlay("diamond", [-35, 35]), ...inlay("rivet", [-69, 69])],
  [...inlay("diamond", [-33, 0, 33]), ...inlay("rivet", [-69, 69, 180])],
  [...inlay("diamond", [-56, 0, 56]), ...inlay("dash", [-81, -25, 25, 81, 180])],
  [...inlay("diamond", [-60, -30, 0, 30, 60]), ...inlay("rivet", [-85, 85, 180])],
];

export const ornamentPlacements = (realm: number): readonly Placement[] => realms[realm] ?? [];

export function RealmOrnament({ realm }: { realm: number }) {
  const placements = ornamentPlacements(realm);
  if (!placements.length) return null;
  return (
    <svg className="realm-ornament" viewBox="-50 -50 100 100" aria-hidden="true" focusable="false">
      {placements.map(([motif, angle]) => (
        <g key={angle} transform={`rotate(${angle}) translate(0 -45.5)`}>
          {motif === "dash" && <rect x="-2.6" y="-1.1" width="5.2" height="2.2" rx="0.8" />}
          {motif === "rivet" && <circle r="1.45" />}
          {motif === "diamond" && <path d="M0 -2.5 3 0 0 2.5 -3 0Z" />}
        </g>
      ))}
    </svg>
  );
}
