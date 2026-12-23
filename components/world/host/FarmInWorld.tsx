"use client";
/**
 * The player's own farm in the running Home Farm world: mounts the 3D farm (components/world/blocky/farm, through its typed border
 * only) into the island's scene while the farm page has a port, plays the steps the page sends, and hands the coin flights back.
 * Renders nothing itself. While the farm has moves left it keeps the frame loop awake (the activity's ambient flag), as the island's
 * own animations do.
 */
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef, type ReactElement } from "react";
import { Plane, Raycaster, Vector2, Vector3, type Camera, type Scene } from "three";
import { MACHINE_AT } from "@/components/world/blocky/farm/models.mjs";
import type { Bossy } from "@/components/world/blocky/bossy.mjs";
import { mountFarm, type FarmHandle } from "@/components/world/blocky/farm/farm.mjs";
import type { SceneActivity } from "@/components/world/scene/sceneBridge";
import type { WorldAudio } from "@/lib/audio/worldAudio";
import { useFarmStage } from "@/lib/stores/farmStage";

/** The farm's tile (0, 0) sits at the north-west corner (-6, 1) of the island's field, metres (blocky/farm/farm.mjs X0, Z0); a tile is 1 m. */
const FIELD_X0 = -6;
const FIELD_Z0 = 1;

/** From the ground to the middle of Bossy's head, metres. */
const HEAD_UP = 2.2;

export interface FarmInWorldProps {
  readonly activity: SceneActivity;
  readonly scene: Scene;
  readonly camera: Camera;
  readonly bossy: Bossy;
  readonly audio: Pick<WorldAudio, "play">;
  /** Lays the island's whole field (blockyRuntime.ts): a challenge played before may have left its small plot, with its number boards and its camera. */
  readonly wholeField: () => void;
}

export function FarmInWorld({ activity, scene, camera, bossy, audio, wholeField }: FarmInWorldProps): ReactElement | null {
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
    wholeField();
    const farm = mountFarm({ scene, camera, land: scene.getObjectByName("island") ?? undefined, width: sizeRef.current.width, height: sizeRef.current.height, reducedMotion: port.reduced, field: port.field, opened: port.opened, head: () => [bossy.state.x, bossy.state.baseY + HEAD_UP, bossy.state.z] });
    handle.current = farm;
    const stopCoins = farm.onCoins(port.coins);
    const stopLand = farm.onLand(port.landed);
    // Harvests in a row: the same pluck, one step higher each time.
    const stopTone = farm.onTone((streak, golden) => {
      audio.play("pluck", { step: streak - 1 });
      if (golden) audio.play("bell", { delay: 0.35 });
    });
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
      stopLand();
      stopTone();
      farm.dispose();
      handle.current = null;
      port.mounted(false);
      activity.setAmbient(false);
      invalidate();
    };
  }, [port, scene, camera, activity, invalidate, bossy, audio, wholeField]);
  // Pointing at a crop or an open machine: a name tag and a pointer; a click that is no drag opens its page.
  const gl = useThree((state) => state.gl);
  useEffect(() => {
    if (port === null) return undefined;
    const element = gl.domElement;
    const ray = new Raycaster();
    const ground = new Plane(new Vector3(0, 1, 0), -0.07);
    const spot = new Vector3();
    const ndc = new Vector2();
    const hit = (event: PointerEvent): string | null => {
      const box = element.getBoundingClientRect();
      ndc.set(((event.clientX - box.left) / box.width) * 2 - 1, -((event.clientY - box.top) / box.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      if (ray.ray.intersectPlane(ground, spot) === null) return null;
      const tx = Math.floor(spot.x - FIELD_X0);
      const ty = Math.floor(spot.z - FIELD_Z0);
      if (tx >= 0 && ty >= 0 && tx < port.field.width && ty < port.field.height) {
        const crop = port.cropAt(tx, ty);
        if (crop !== null) return crop;
      }
      for (const id of port.opened.machines) {
        const at = MACHINE_AT[id];
        if (at !== undefined && Math.abs(spot.x - at.x) < 1.2 && Math.abs(spot.z - at.z) < 1.2) return id;
      }
      return null;
    };
    let down: { x: number; y: number; at: number } | null = null;
    const onDown = (event: PointerEvent): void => {
      down = { x: event.clientX, y: event.clientY, at: performance.now() };
    };
    const onMove = (event: PointerEvent): void => {
      const id = port.canPick() && event.buttons === 0 ? hit(event) : null;
      element.style.cursor = id === null ? "" : "pointer";
      port.hover(id === null ? null : { id, x: event.clientX, y: event.clientY });
    };
    const onUp = (event: PointerEvent): void => {
      const start = down;
      down = null;
      if (start === null || !port.canPick()) return;
      if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 5 || performance.now() - start.at > 450) return;
      const id = hit(event);
      if (id !== null) port.pick(id);
    };
    const onLeave = (): void => port.hover(null);
    element.addEventListener("pointerdown", onDown);
    element.addEventListener("pointermove", onMove);
    element.addEventListener("pointerup", onUp);
    element.addEventListener("pointerleave", onLeave);
    return () => {
      element.removeEventListener("pointerdown", onDown);
      element.removeEventListener("pointermove", onMove);
      element.removeEventListener("pointerup", onUp);
      element.removeEventListener("pointerleave", onLeave);
      element.style.cursor = "";
      port.hover(null);
    };
  }, [port, gl, camera]);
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
