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
import type { Bossy } from "@/components/world/blocky/bossy.mjs";
import { mountFarm, type FarmHandle } from "@/components/world/blocky/farm/farm.mjs";
import type { SceneActivity } from "@/components/world/scene/sceneBridge";
import { useFarmStage } from "@/lib/stores/farmStage";

/** The farm's tile (0, 0) sits at the north-west corner (-6, 1) of the island's field, metres (blocky/farm/farm.mjs X0, Z0); a tile is 1 m. */
const FIELD_X0 = -6;
const FIELD_Z0 = 1;

export function FarmInWorld({ activity, scene, camera, bossy }: { readonly activity: SceneActivity; readonly scene: Scene; readonly camera: Camera; readonly bossy: Bossy }): ReactElement | null {
  const port = useFarmStage((state) => state.port);
  const size = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);
  const handle = useRef<FarmHandle | null>(null);
  const speed = useRef(1);
  const sizeRef = useRef(size);
  useEffect(() => {
    sizeRef.current = size;
  }, [size]);
  useEffect(() => {
    if (port === null) return undefined;
    const farm = mountFarm({ scene, camera, land: scene.getObjectByName("island") ?? undefined, width: sizeRef.current.width, height: sizeRef.current.height, reducedMotion: port.reduced, field: port.field, opened: port.opened });
    handle.current = farm;
    const stopCoins = farm.onCoins(port.coins);
    // Bossy walks and works: a step puts him on its tile (a move walks, the others dip a little), at the playback speed.
    const stand = (x: number, y: number, seconds: number): void => {
      const wx = FIELD_X0 + x + 0.5;
      const wz = FIELD_Z0 + y + 0.5;
      if (port.reduced || seconds <= 0) bossy.place(wx, wz);
      else bossy.moveTo(wx, wz, seconds / speed.current);
    };
    const stopListening = port.listen((command) => {
      if (command.kind === "step") {
        const step = command.step;
        farm.apply(step);
        // a tractor's harvest is the tractor's work: Bossy does not walk to it
        if ("who" in step) {
          activity.setAmbient(true);
          invalidate();
          return;
        }
        if (step.kind === "move") stand(step.x, step.y, 0.15);
        else if (step.kind === "plant" || step.kind === "harvest" || step.kind === "water") {
          stand(step.x, step.y, 0.05);
          if (!port.reduced) bossy.dip();
        }
      } else if (command.kind === "settle") farm.settle(command.field);
      else if (command.kind === "stand") stand(command.x, command.y, command.seconds);
      else {
        speed.current = command.speed;
        farm.setSpeed(command.speed);
      }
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
  }, [port, scene, camera, activity, invalidate, bossy]);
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
