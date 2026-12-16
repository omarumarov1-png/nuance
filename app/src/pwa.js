// Offline: install prompt + "download for offline" packs saved into the same Cache Storage
// buckets the service worker reads from (see vite.config.js runtimeCaching).
import { useEffect, useState } from "react";

export const abs = (p) => new URL(p, document.baseURI).href;

/* ---------- install ---------- */
let deferred = null;
const subs = new Set();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e; subs.forEach((f) => f()); });
  window.addEventListener("appinstalled", () => { deferred = null; subs.forEach((f) => f()); });
}
export const isStandalone = () => window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export function useInstall() {
  const [, set] = useState(0);
  useEffect(() => { const f = () => set((n) => n + 1); subs.add(f); return () => subs.delete(f); }, []);
  return {
    installed: isStandalone(),
    canPrompt: !!deferred,
    ios: isIOS(),
    prompt: async () => { if (!deferred) return false; deferred.prompt(); const r = await deferred.userChoice; deferred = null; subs.forEach((f) => f()); return r.outcome === "accepted"; },
  };
}

/* ---------- storage ---------- */
export async function persist() { try { return navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false; } catch { return false; } }
export async function usage() { try { const e = await navigator.storage.estimate(); return e; } catch { return null; } }
export const mb = (b) => (b >= 1e9 ? (b / 1e9).toFixed(1).replace(".", ",") + " ГБ" : Math.max(1, Math.round(b / 1e6)) + " МБ");

/* ---------- packs ---------- */
// how many of urls are already in cacheName
export async function countCached(cacheName, urls) {
  if (!("caches" in window)) return 0;
  const c = await caches.open(cacheName);
  const have = new Set((await c.keys()).map((r) => r.url));
  return urls.filter((u) => have.has(u)).length;
}
// download urls into cacheName (skips cached ones). onProgress(done, total, failed). Resolves {done, failed}.
export async function download(cacheName, urls, onProgress, signal, concurrency = 6) {
  const c = await caches.open(cacheName);
  const have = new Set((await c.keys()).map((r) => r.url));
  const todo = urls.filter((u) => !have.has(u));
  let done = urls.length - todo.length, failed = 0, i = 0;
  onProgress && onProgress(done, urls.length, failed);
  async function worker() {
    while (i < todo.length) {
      if (signal && signal.aborted) return;
      const u = todo[i++];
      let ok = false;
      for (let attempt = 0; attempt < 3 && !ok; attempt++) {
        try {
          const r = await fetch(u, { mode: "cors", cache: "no-store", signal });
          if (r.ok && r.status === 200) { await c.put(u, r); ok = true; }
        } catch (e) { if (signal && signal.aborted) return; await new Promise((res) => setTimeout(res, 800 * (attempt + 1))); }
      }
      if (ok) done++; else failed++;
      onProgress && onProgress(done, urls.length, failed);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  return { done, failed };
}
export async function removeAll(cacheName, urls) {
  const c = await caches.open(cacheName);
  await Promise.all(urls.map((u) => c.delete(u)));
}
// save one file in the background after it was played online ("keep what you listen to")
export function remember(cacheName, url) {
  if (!("caches" in window) || !navigator.onLine) return;
  caches.open(cacheName).then((c) => c.match(url, { ignoreVary: true }).then((m) => m || fetch(url, { mode: "cors" }).then((r) => (r.ok && r.status === 200 ? c.put(url, r) : null)))).catch(() => {});
}
