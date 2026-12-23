"use client";
/**
 * The player's own farm in the running Home Farm world: mounts the 3D farm (components/world/blocky/farm, through its typed border
 * only) into the island's scene while the farm page has a port, plays the steps the page sends, and hands the coin flights back.
 * Renders nothing itself. While the farm has moves left it keeps the frame loop awake (the activity's ambient flag), as the island's
 * own animations do.
 */
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef, type ReactElement } from "react";
import type { Camera, Scene } from "three";
import { mountFarm, type FarmHandle } from "@/components/world/blocky/farm/farm.mjs";
import type { SceneActivity } from "@/components/world/scene/sceneBridge";
import { useFarmStage } from "@/lib/stores/farmStage";

export function FarmInWorld({ activity, scene, camera }: { readonly activity: SceneActivity; readonly scene: Scene; readonly camera: Camera }): ReactElement | null {
  const port = useFarmStage((state) => state.port);
  const size = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);
  const handle = useRef<FarmHandle | null>(null);
  const sizeRef = useRef(size);
  useEffect(() => {
    sizeRef.current = size;
  }, [size]);
  useEffect(() => {
    if (port === null) return undefined;
    const farm = mountFarm({ scene, camera, land: scene.getObjectByName("island") ?? undefined, width: sizeRef.current.width, height: sizeRef.current.height, reducedMotion: port.reduced, field: port.field, opened: port.opened });
    handle.current = farm;
    const stopCoins = farm.onCoins(port.coins);
    const stopListening = port.listen((command) => {
      if (command.kind === "step") farm.apply(command.step);
      else if (command.kind === "settle") farm.settle(command.field);
      else farm.setSpeed(command.speed);
      activity.setAmbient(true);
      invalidate();
    });
    port.mounted(true);
    invalidate();
    return () => {
      stopListening();
      stopCoins();
      farm.dispose();
      handle.current = null;
      port.mounted(false);
      activity.setAmbient(false);
      invalidate();
    };
  }, [port, scene, camera, activity, invalidate]);
  useEffect(() => {
    handle.current?.resize(size.width, size.height);
  }, [size.width, size.height]);
  useFrame((_, delta) => {
    const farm = handle.current;
    if (farm === null) return;
    if (farm.update(delta)) invalidate();
  });
  return null;
}
