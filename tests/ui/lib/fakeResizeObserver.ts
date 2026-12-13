/**
 * A ResizeObserver stand-in for jsdom, which has none. Tests call resize() to
 * report a content box for every observed element, as the browser would.
 */
export class FakeResizeObserver {
  static instances: FakeResizeObserver[] = [];
  private readonly callback: ResizeObserverCallback;
  private readonly targets = new Set<Element>();

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
    FakeResizeObserver.instances.push(this);
  }

  observe(target: Element): void {
    this.targets.add(target);
  }

  unobserve(target: Element): void {
    this.targets.delete(target);
  }

  disconnect(): void {
    this.targets.clear();
  }

  resize(width: number, height: number): void {
    const entries = [...this.targets].map((target) => ({ target, contentRect: { width, height } }) as unknown as ResizeObserverEntry);
    this.callback(entries, this as unknown as ResizeObserver);
  }

  /** The observer watching this element; throws when none or several do. */
  static of(target: Element): FakeResizeObserver {
    const watching = FakeResizeObserver.instances.filter((observer) => observer.targets.has(target));
    if (watching.length !== 1) throw new Error(`${watching.length} ResizeObservers watch this element, expected 1`);
    return watching[0];
  }

  static latest(): FakeResizeObserver {
    const last = FakeResizeObserver.instances.at(-1);
    if (!last) throw new Error("no ResizeObserver was created");
    return last;
  }

  static reset(): void {
    FakeResizeObserver.instances = [];
  }
}
