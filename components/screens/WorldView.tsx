/**
 * The box of the world the player sees between the docked chrome and panels: the window minus
 * the world insets (the whole window when the panels float). [world]'s stage frames the scene
 * in the same box, so an overlay placed inside it, such as the World Map's labels, lines up
 * with the scene. Pure CSS (shell.module.css), right before hydration. Static: no motion.
 */
import type { ReactElement, ReactNode, Ref } from "react";
import styles from "./shell.module.css";

export interface WorldViewProps {
  readonly children: ReactNode;
  readonly ref?: Ref<HTMLDivElement>;
}

export function WorldView({ children, ref }: WorldViewProps): ReactElement {
  return (
    <div ref={ref} data-world-view className={styles.worldView}>
      {children}
    </div>
  );
}
