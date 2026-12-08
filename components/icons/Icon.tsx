import type { ReactElement, SVGProps } from "react";
import { ICON_PATHS, type IconName } from "./paths";

const GRID_PX = 24;
const STROKE_PX = 2;

export interface IconProps
  extends Omit<SVGProps<SVGSVGElement>, "children" | "viewBox" | "fill" | "stroke" | "strokeWidth" | "ref"> {
  readonly name: IconName;
  /** Rendered size in px; the drawing grid stays 24 px. */
  readonly size?: number;
  /** Names the icon for assistive tech. Without it the icon is decorative (aria-hidden). */
  readonly title?: string;
}

/**
 * One icon from the in-house set (components/icons/paths.ts): 24 px grid, one
 * 2 px round stroke, coloured by currentColor so it follows the text it sits in.
 */
export function Icon({ name, size = GRID_PX, title, ...rest }: IconProps): ReactElement {
  const paths = ICON_PATHS[name];
  if (!paths) throw new Error(`"${name}" is not an icon in components/icons/paths.ts`);
  const named = title !== undefined && title.length > 0;
  return (
    <svg
      {...rest}
      viewBox={`0 0 ${GRID_PX} ${GRID_PX}`}
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={STROKE_PX}
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
      role={named ? "img" : undefined}
      aria-label={named ? title : undefined}
      aria-hidden={named ? undefined : true}
      data-icon={name}
    >
      {paths.map((path) => (
        <path
          key={path.d}
          d={path.d}
          fill={path.fill || path.solid ? "currentColor" : undefined}
          stroke={path.solid ? "none" : undefined}
        />
      ))}
    </svg>
  );
}
