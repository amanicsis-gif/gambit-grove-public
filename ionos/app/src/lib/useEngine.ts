import type { SearchResult } from "./engine";
import { DIFFICULTY } from "./engine";

let worker: Worker | null = null;
let seq = 0;
const pending = new Map<number, { resolve: (v: unknown) => void; reject: (error: Error) => void }>();

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL("./engine.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<{ id: number; result?: unknown; error?: string }>) => {
      const entry = pending.get(e.data.id);
      pending.delete(e.data.id);
      if (e.data.error) entry?.reject(new Error(e.data.error));
      else entry?.resolve(e.data.result);
    };
    worker.onerror = () => {
      for (const entry of pending.values()) entry.reject(new Error("Chess engine worker failed"));
      pending.clear();
      worker?.terminate();
      worker = null;
    };
  }
  return worker;
}

function call<T>(msg: Record<string, unknown>): Promise<T> {
  const id = ++seq;
  return new Promise<T>((resolve, reject) => {
    const timeout = setTimeout(() => {
      pending.delete(id);
      reject(new Error("Chess engine request timed out"));
      // A synchronous worker search may be stuck; restart it for the next request.
      worker?.terminate();
      worker = null;
      for (const entry of pending.values()) entry.reject(new Error("Chess engine worker restarted"));
      pending.clear();
    }, 30000);
    pending.set(id, {
      resolve: (value) => { clearTimeout(timeout); resolve(value as T); },
      reject: (error) => { clearTimeout(timeout); reject(error); },
    });
    try {
      getWorker().postMessage({ ...msg, id });
    } catch (error) {
      const entry = pending.get(id);
      pending.delete(id);
      entry?.reject(error instanceof Error ? error : new Error(String(error)));
    }
  });
}

export const engine = {
  /** engine's move at a difficulty level */
  play: (fen: string, level: number) => {
    const d = DIFFICULTY[level] ?? DIFFICULTY[3];
    return call<SearchResult | null>({ type: "best", fen, depth: d.depth, timeMs: d.timeMs, noise: d.noise, randomChance: d.randomChance });
  },
  /** strongest move for hints / annotations */
  analyse: (fen: string, depth = 3, timeMs = 1200) => call<SearchResult | null>({ type: "best", fen, depth, timeMs }),
  /** a short principal line for demonstrations */
  line: (fen: string, plies = 3) => call<SearchResult[]>({ type: "line", fen, plies }),
};
