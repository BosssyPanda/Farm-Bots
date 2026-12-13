/**
 * The one boundary between the screens and [world]'s stage (brief-ui-w3b step 5): the AppShell's
 * world layer mounts it on every screen, and the stage picks the map or an island from the
 * pathname (it renders nothing elsewhere). Unit tests mock this module, so they run without
 * WebGL and before [world]'s file lands.
 */
export { LazyWorldStage } from "@/components/world/stage/LazyWorldStage";
