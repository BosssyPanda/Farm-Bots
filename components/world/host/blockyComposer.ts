/**
 * The block island's post stack, with the sample's values (look-samples commit 6362a5d, main.js): bloom, AgX
 * tone mapping, saturation (eased off as night falls), contrast, vignette and grain in one pass, then FXAA in
 * place of the sample's SMAA (founder ruling a; port plan section 8: 1.4 KB against 57.9 KB gzipped).
 * The renderer itself does no tone mapping; this composer does it.
 */
import { HalfFloatType, type Camera, type Scene, type WebGLRenderer } from "three";
import {
  BlendFunction,
  BloomEffect,
  BrightnessContrastEffect,
  EffectComposer,
  EffectPass,
  FXAAEffect,
  HueSaturationEffect,
  NoiseEffect,
  RenderPass,
  ToneMappingEffect,
  ToneMappingMode,
  VignetteEffect,
} from "postprocessing";

const BLOOM = Object.freeze({ mipmapBlur: true, luminanceThreshold: 1.0, luminanceSmoothing: 0.25, intensity: 0.9, radius: 0.74, levels: 7 });
/** Saturation 0.34 by day, 0.10 at full night: moonlight is nearly colourless to the eye. */
const SATURATION = Object.freeze({ day: 0.34, nightDrop: 0.24 });
const CONTRAST = Object.freeze({ brightness: 0.02, contrast: 0.16 });
const VIGNETTE = Object.freeze({ offset: 0.3, darkness: 0.46 });
const GRAIN_OPACITY = 0.05;

export interface BlockyComposer {
  render(delta: number): void;
  setSize(width: number, height: number): void;
  /** Per frame: the night amount (0..1) from the env. */
  applyNight(night: number): void;
  /** Draws this scene from now on (the world map keeps one scene per island). */
  setScene(scene: Scene): void;
  /** Runs `work` with the composer's input buffer as the render target (the target the frames really draw into), then puts the old one back. */
  withInput(work: () => void): void;
  dispose(): void;
}

/** The passes a quality tier keeps (qualitySettings.ts); the tone mapping, colour grade, vignette and grain always stay. */
export interface ComposerOptions {
  /** Bloom's blur levels; 0 leaves the glow out. */
  readonly bloomLevels: number;
  readonly fxaa: boolean;
}

export const FULL_COMPOSER: ComposerOptions = Object.freeze({ bloomLevels: BLOOM.levels, fxaa: true });

export function createBlockyComposer(renderer: WebGLRenderer, scene: Scene, camera: Camera, options: ComposerOptions = FULL_COMPOSER): BlockyComposer {
  const composer = new EffectComposer(renderer, { frameBufferType: HalfFloatType, multisampling: 0 });
  composer.addPass(new RenderPass(scene, camera));
  const saturation = new HueSaturationEffect({ saturation: SATURATION.day });
  const grain = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY, premultiply: false });
  grain.blendMode.opacity.value = GRAIN_OPACITY;
  composer.addPass(
    new EffectPass(
      camera,
      ...(options.bloomLevels > 0 ? [new BloomEffect({ ...BLOOM, levels: options.bloomLevels })] : []),
      new ToneMappingEffect({ mode: ToneMappingMode.AGX }),
      saturation,
      new BrightnessContrastEffect(CONTRAST),
      new VignetteEffect(VIGNETTE),
      grain,
    ),
  );
  if (options.fxaa) composer.addPass(new EffectPass(camera, new FXAAEffect()));
  return {
    render: (delta) => composer.render(delta),
    setSize: (width, height) => composer.setSize(width, height),
    applyNight: (night) => {
      saturation.saturation = SATURATION.day - SATURATION.nightDrop * night;
    },
    setScene: (next) => composer.setMainScene(next),
    withInput: (work) => {
      const before = renderer.getRenderTarget();
      renderer.setRenderTarget(composer.inputBuffer);
      try {
        work();
      } finally {
        renderer.setRenderTarget(before);
      }
    },
    dispose: () => composer.dispose(),
  };
}

/** Whether the composer must be given the shown island's scene again: another island is shown, or a new composer took over (a quality step makes one on the stage's own, empty scene). */
export function needsScene(painted: { island: unknown; composer: unknown } | null, island: unknown, composer: unknown): boolean {
  return painted === null || painted.island !== island || painted.composer !== composer;
}
