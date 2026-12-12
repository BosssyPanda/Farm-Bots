/** Layout pieces shared by the gallery sections. Static: no motion. */
import type { ReactElement, ReactNode } from "react";

const INDEX_DIGITS = 2;

export interface GallerySectionProps {
  readonly index: number;
  readonly id: string;
  readonly title: string;
  readonly children: ReactNode;
}

/** A numbered section: a small mono index above a display title, then the content. */
export function GallerySection({ index, id, title, children }: GallerySectionProps): ReactElement {
  const headingId = `section-${id}`;
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-6">
      <header className="flex items-baseline gap-4 border-b border-surface-3 pb-3">
        <span className="font-code text-code-sm text-muted">{String(index).padStart(INDEX_DIGITS, "0")}</span>
        <h2 id={headingId} className="font-display text-display-lg text-ink">
          {title}
        </h2>
      </header>
      {children}
    </section>
  );
}

export function SubHeading({ children }: { readonly children: ReactNode }): ReactElement {
  return <h3 className="font-ui text-ui-xs font-semibold tracking-[0.06em] text-muted uppercase">{children}</h3>;
}

export interface MatrixRow {
  readonly label: string;
  readonly cells: readonly ReactNode[];
}

export interface StateMatrixProps {
  readonly caption: string;
  readonly rowHeader: string;
  readonly columns: readonly string[];
  readonly rows: readonly MatrixRow[];
}

/** Variants down, states across: one cell per primitive in one state. */
export function StateMatrix({ caption, rowHeader, columns, rows }: StateMatrixProps): ReactElement {
  return (
    <table className="border-separate border-spacing-x-5 border-spacing-y-3 text-left">
      <caption className="pb-1 text-left font-ui text-ui-sm text-ink-dim">{caption}</caption>
      <thead>
        <tr>
          <th scope="col" className="font-ui text-ui-xs font-semibold text-muted">
            {rowHeader}
          </th>
          {columns.map((column) => (
            <th key={column} scope="col" className="font-ui text-ui-xs font-semibold whitespace-nowrap text-muted">
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.label}>
            <th scope="row" className="pr-2 font-ui text-ui-sm font-semibold whitespace-nowrap text-ink-dim">
              {row.label}
            </th>
            {row.cells.map((cell, index) => (
              <td key={columns[index]} className="align-middle">
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
