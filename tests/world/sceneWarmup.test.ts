// @vitest-environment node
import { describe, expect, it } from "vitest";
import { warmUp } from "@/components/world/scene/sceneWarmup";

describe("warmUp: one top-level object's shaders per task", () => {
  it("compiles every object in order, ending a task after each, and reports it finished", async () => {
    const log: string[] = [];
    const finished = await warmUp(["sky", "island", "bossy"], {
      compile: async (object) => {
        log.push(`compile ${object}`);
      },
      nextTask: async () => {
        log.push("task");
      },
      stopped: () => false,
    });
    expect(finished).toBe(true);
    expect(log).toEqual(["compile sky", "task", "compile island", "task", "compile bossy", "task"]);
  });

  it("waits for each compile before the next", async () => {
    const log: string[] = [];
    let release: () => void = () => undefined;
    const slow = new Promise<void>((resolve) => {
      release = resolve;
    });
    const run = warmUp(["sky", "island"], {
      compile: async (object) => {
        log.push(`start ${object}`);
        if (object === "sky") await slow;
        log.push(`done ${object}`);
      },
      nextTask: async () => undefined,
      stopped: () => false,
    });
    await Promise.resolve();
    expect(log).toEqual(["start sky"]);
    release();
    await run;
    expect(log).toEqual(["start sky", "done sky", "start island", "done island"]);
  });

  it("stops compiling once the view is gone or the context is lost, and says so", async () => {
    const compiled: string[] = [];
    let gone = false;
    const finished = await warmUp(["sky", "island", "bossy"], {
      compile: async (object) => {
        compiled.push(object);
        gone = object === "island";
      },
      nextTask: async () => undefined,
      stopped: () => gone,
    });
    expect(finished).toBe(false);
    expect(compiled).toEqual(["sky", "island"]);
  });

  it("finishes at once when there is nothing to compile", async () => {
    expect(await warmUp([], { compile: async () => undefined, nextTask: async () => undefined, stopped: () => false })).toBe(true);
  });

  it("passes a compile failure on", async () => {
    const failing = warmUp(["sky"], {
      compile: async () => {
        throw new Error("shader failed");
      },
      nextTask: async () => undefined,
      stopped: () => false,
    });
    await expect(failing).rejects.toThrow("shader failed");
  });
});
