/**
 * Motion's animation features for DsRoot's LazyMotion (motion.dev/docs/react-lazy-motion): a chunk
 * of its own, loaded after hydration, so no screen's first load carries it. domMax, not
 * domAnimation: Tabs and SegmentedControl animate with layoutId.
 */
import { domMax } from "motion/react";

export default domMax;
