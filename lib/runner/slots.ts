/*
 * Run slots (AGENTS.md §5.2 "Abuse protection", M1 step 8): at most 8 runs in flight per server instance, with
 * no queue. A run takes a slot before the runner starts and gives it back when the run ends, whatever way it
 * ends (a reply, a throw, a client that went away). The 9th concurrent run is refused at once: the run API
 * answers runner_busy (HTTP 429) and nothing waits. The count is per instance (one module scope), so it bounds
 * what one function instance asks of the sandbox; the firewall rate limit and BotID bound the rest.
 */

/** Concurrent runs one server instance accepts. */
export const MAX_RUN_SLOTS = 8;

/** Gives one slot back. Calling it again does nothing. */
export type ReleaseSlot = () => void;

/** A counting semaphore that never waits: tryAcquire answers a release function or null. */
export class RunSlots {
  private inFlight = 0;
  readonly capacity: number;

  constructor(capacity: number = MAX_RUN_SLOTS) {
    if (!Number.isInteger(capacity) || capacity < 1) {
      throw new RangeError(`A slot count is a whole number from 1; got ${capacity}.`);
    }
    this.capacity = capacity;
  }

  /** Runs holding a slot right now. */
  get active(): number {
    return this.inFlight;
  }

  /** A release function when a slot was free, else null (the caller answers runner_busy). */
  tryAcquire(): ReleaseSlot | null {
    if (this.inFlight >= this.capacity) {
      return null;
    }
    this.inFlight += 1;
    let released = false;
    return () => {
      if (!released) {
        released = true;
        this.inFlight -= 1;
      }
    };
  }
}

/** The server instance's slots, shared by every request to this instance. */
export const runSlots = new RunSlots();
