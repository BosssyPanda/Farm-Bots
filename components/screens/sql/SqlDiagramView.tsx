/**
 * A diagram of the tables of a task (docs/content/sql.md "Pictures of tables"): each table a paper card with its columns and key
 * marks, and a line from each foreign key to the table it points at. Players read it; nobody draws it. Plain SVG, drawn from
 * the step's own data, no scripts.
 */
import type { ReactElement } from "react";
import type { SqlDiagram } from "@/lib/ui/sqlTask";

const WIDTH = 320;
const GAP = 10;
const TITLE = 24;
const ROW = 20;
const LEVEL_GAP = 34;
const INK = "#2B1D14";

interface Placed {
  readonly name: string;
  readonly columns: SqlDiagram["tables"][number]["columns"];
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

function layout(diagram: SqlDiagram): { readonly cards: readonly Placed[]; readonly height: number } {
  const targets = new Set(diagram.lines.map((line) => line.to.split(".")[0]));
  const top = diagram.tables.filter((table) => targets.has(table.name));
  const bottom = diagram.tables.filter((table) => !targets.has(table.name));
  const rows = top.length === 0 || bottom.length === 0 ? [diagram.tables] : [top, bottom];
  const cards: Placed[] = [];
  let y = 4;
  for (const row of rows) {
    const w = (WIDTH - GAP * (row.length - 1) - 8) / row.length;
    const h = TITLE + Math.max(...row.map((table) => table.columns.length)) * ROW + 6;
    row.forEach((table, i) => cards.push({ name: table.name, columns: table.columns, x: 4 + i * (w + GAP), y, w, h }));
    y += h + LEVEL_GAP;
  }
  return { cards, height: y - LEVEL_GAP + 4 };
}

export function SqlDiagramView({ diagram, label }: { readonly diagram: SqlDiagram; readonly label: string }): ReactElement {
  const { cards, height } = layout(diagram);
  const byName = new Map(cards.map((card) => [card.name, card]));
  return (
    <svg viewBox={`0 0 ${WIDTH} ${height}`} role="img" aria-label={label} style={{ width: "100%", height: "auto", display: "block", margin: "4px 0 12px" }} data-kit-part="sqlDiagram">
      {diagram.lines.map((line, i) => {
        const from = byName.get(line.from.split(".")[0] ?? "");
        const to = byName.get(line.to.split(".")[0] ?? "");
        if (from === undefined || to === undefined || from === to) return null;
        // Several lines from one card leave it at different places.
        const same = diagram.lines.filter((other) => other.from.split(".")[0] === from.name);
        const at = same.indexOf(line);
        const x1 = from.x + (from.w * (at + 1)) / (same.length + 1);
        const x2 = to.x + to.w / 2;
        const up = from.y > to.y;
        const y1 = up ? from.y : from.y + from.h;
        const y2 = up ? to.y + to.h : to.y;
        const mid = (y1 + y2) / 2;
        return <path key={i} d={`M${x1} ${y1} L${x1} ${mid} L${x2} ${mid} L${x2} ${y2}`} fill="none" stroke={INK} strokeWidth="2" markerEnd="url(#sqlArrow)" />;
      })}
      <defs>
        <marker id="sqlArrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto">
          <path d="M0 0 L8 4 L0 8 z" fill={INK} />
        </marker>
      </defs>
      {cards.map((card) => (
        <g key={card.name}>
          <rect x={card.x} y={card.y} width={card.w} height={card.h} rx="4" fill="#FFFDF6" stroke={INK} strokeWidth="2" />
          <rect x={card.x} y={card.y} width={card.w} height={TITLE} rx="4" fill="#E4D6B8" stroke={INK} strokeWidth="2" />
          <text x={card.x + 8} y={card.y + 17} fontSize="14" fontWeight="700" fill={INK} fontFamily="var(--mono, monospace)">
            {card.name}
          </text>
          {card.columns.map((column, i) => (
            <g key={column.name}>
              <text x={card.x + 8} y={card.y + TITLE + i * ROW + 15} fontSize="13" fill={INK} fontFamily="var(--mono, monospace)">
                {column.name}
              </text>
              {column.key !== undefined && (
                <text x={card.x + card.w - 8} y={card.y + TITLE + i * ROW + 15} fontSize="13" fontWeight="700" textAnchor="end" fill={column.key === "primary" ? "#8A5A00" : "#245A8F"} fontFamily="var(--mono, monospace)">
                  {column.key === "primary" ? "PK" : column.key === "foreign" ? "FK" : "PK FK"}
                </text>
              )}
            </g>
          ))}
        </g>
      ))}
    </svg>
  );
}
