// Spike S3: decoder for recorder output and the canonical trace-table renderer.
//
// A recording is {v, main, methods[], events[], end}. Events are either output objects
// ({out} or {err}) or stop arrays [line, method, depth, sets?, order?, heap?] with 0 for "none"
// in the middle and trailing "none" entries dropped. See README, "Recording format".
//
// The renderer prints one row per stop: `<n> <Class>.<method>:<line> d<depth> | name=value; ...`
// and `out "<text>"` rows. Object ids are renumbered #1, #2, ... in order of first appearance,
// so expected tables can be written by hand.

const MAX_EXPANDED_ARRAY_LEVEL = 1;

function stripJavaLang(type) {
  return type.startsWith("java.lang.") ? type.slice("java.lang.".length) : type;
}

/** Applies one stop's heap delta to the decoder's heap (Map id -> {t, n, e, f}). */
function applyHeap(heap, delta) {
  for (const [id, change] of Object.entries(delta)) {
    const entry = heap.get(id) ?? {};
    if (change.t !== undefined) entry.t = change.t;
    if (change.n !== undefined) entry.n = change.n;
    if (Array.isArray(change.e)) entry.e = change.e.slice();
    else if (change.e) for (const [index, value] of Object.entries(change.e)) entry.e[Number(index)] = value;
    if (change.f) entry.f = { ...(entry.f ?? {}), ...change.f };
    heap.set(id, entry);
  }
}

/**
 * Replays a recording: calls onStop({n, method, line, depth, names, env, heap}) for every stop and
 * onOutput(kind, text) for output, with the decoder state as of that stop.
 */
export function replay(recording, { onStop, onOutput }) {
  const envs = [];
  const orders = [];
  const heap = new Map();
  let previousDepth = 0;
  let n = 0;
  for (const event of recording.events) {
    if (!Array.isArray(event)) {
      if (event.out !== undefined) onOutput("out", event.out);
      else onOutput("err", event.err);
      continue;
    }
    const [line, method, depth, sets, order, heapDelta] = event;
    for (let d = previousDepth; d < depth; d += 1) {
      envs[d] = new Map();
      orders[d] = [];
    }
    envs.length = depth;
    orders.length = depth;
    previousDepth = depth;
    if (heapDelta) applyHeap(heap, heapDelta);
    const env = envs[depth - 1];
    if (order) {
      orders[depth - 1] = order;
      for (const name of [...env.keys()]) if (!order.includes(name)) env.delete(name);
    }
    if (sets) for (const [name, value] of Object.entries(sets)) env.set(name, value);
    n += 1;
    onStop({ n, method: recording.methods[method], line, depth, names: orders[depth - 1], env, heap });
  }
  return n;
}

/** Renders a recording as the canonical trace table (array of lines). */
export function renderTable(recording) {
  const canonicalIds = new Map();
  const lines = [];
  const canonical = (id) => {
    if (!canonicalIds.has(id)) canonicalIds.set(id, canonicalIds.size + 1);
    return canonicalIds.get(id);
  };
  const renderValue = (value, level, heap) => {
    if (value === null) return "null";
    if (typeof value === "number" || typeof value === "boolean") return String(value);
    if (typeof value === "string") return JSON.stringify(value);
    if (value.c !== undefined) return `'${value.c}'`;
    if (value.j !== undefined) return `${value.j}L`;
    if (value.d !== undefined) return value.d;
    if (value.f !== undefined) return `${value.f}f`;
    const id = String(value.r);
    const entry = heap.get(id);
    if (!entry) throw new Error(`reference to unknown object ${id}`);
    const label = `${stripJavaLang(entry.t)}#${canonical(id)}`;
    if (entry.e !== undefined && level <= MAX_EXPANDED_ARRAY_LEVEL) {
      const shown = entry.e.map((element) => renderValue(element, level + 1, heap));
      const more = entry.n > entry.e.length ? [`...(${entry.n} total)`] : [];
      return `${label}[${[...shown, ...more].join(", ")}]`;
    }
    if (entry.f !== undefined && level === 0) {
      const fields = Object.entries(entry.f).map(([name, field]) => `${name}=${renderValue(field, 1, heap)}`);
      return `${label}{${fields.join(", ")}}`;
    }
    return label;
  };
  replay(recording, {
    onStop: ({ n, method, line, depth, names, env, heap }) => {
      const entries = names.map((name) => `${name}=${renderValue(env.get(name), 0, heap)}`);
      lines.push(`${n} ${method.c}.${method.n}:${line} d${depth} |${entries.length ? ` ${entries.join("; ")}` : ""}`);
    },
    onOutput: (kind, text) => lines.push(`${kind} ${JSON.stringify(text)}`),
  });
  return lines;
}
