// Progress + settings in localStorage, exposed through a tiny subscribe store.
import { useSyncExternalStore } from "react";
const KEY = "nuance-v1";
const DAY = 86400000;
const blank = () => ({ cards: {}, days: {}, xp: 0, settings: { newPerDay: 10, showRu: false, accent: "en-GB", rate: 0.95, autoAudio: true, levels: { C1: true, C2: true }, kinds: { w: true, pv: true, id: true, col: true, dm: true, sp: true } } });
let state;
try { state = { ...blank(), ...JSON.parse(localStorage.getItem(KEY) || "{}") }; state.settings = { ...blank().settings, ...state.settings }; } catch { state = blank(); }
const subs = new Set();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode */ } subs.forEach((f) => f()); };
export const getState = () => state;
export const useStore = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);
export const today = () => new Date(Date.now() - 4 * 3600000).toISOString().slice(0, 10);   // day starts at 4 am

// Scheduling: SM-2 variant with short in-session learning steps.
// grade: 0 = wrong, 1 = hard (typo / hint / slow), 2 = good, 3 = easy
export function review(id, grade) {
  const c = state.cards[id] || { ease: 2.5, ivl: 0, reps: 0, lapses: 0, due: 0, seen: Date.now() };
  let { ease, ivl, reps, lapses } = c;
  if (grade === 0) { lapses++; reps = Math.max(0, reps - 2); ivl = 0; ease = Math.max(1.3, ease - 0.2); }
  else {
    reps++;
    if (ivl < 1) ivl = grade === 3 ? 4 : grade === 2 ? 1 : 0.5;
    else ivl = ivl * (grade === 1 ? 1.2 : grade === 2 ? ease : ease * 1.3);
    ease = Math.min(3.0, Math.max(1.3, ease + (grade === 1 ? -0.15 : grade === 3 ? 0.1 : 0)));
  }
  const due = Date.now() + (grade === 0 ? 60000 : Math.round(ivl * DAY));
  state = { ...state, cards: { ...state.cards, [id]: { ...c, ease, ivl, reps, lapses, due, last: Date.now() } } };
  const d = today(); const day = state.days[d] || { n: 0, r: 0, ok: 0 };
  state.days = { ...state.days, [d]: { ...day, r: day.r + 1, ok: day.ok + (grade > 0 ? 1 : 0) } };
  state.xp += grade > 0 ? 10 : 2;
  save();
}
export function markNew(id) {
  const d = today(); const day = state.days[d] || { n: 0, r: 0, ok: 0 };
  state = { ...state, days: { ...state.days, [d]: { ...day, n: day.n + 1 } } };
  if (!state.cards[id]) state.cards = { ...state.cards, [id]: { ease: 2.5, ivl: 0, reps: 0, lapses: 0, due: Date.now(), seen: Date.now() } };
  save();
}
export function setSetting(k, v) { state = { ...state, settings: { ...state.settings, [k]: v } }; save(); }
export function resetAll() { state = blank(); save(); }
export const dueIds = () => Object.entries(state.cards).filter(([, c]) => c.due <= Date.now()).sort((a, b) => a[1].due - b[1].due).map(([id]) => +id);
export const newToday = () => (state.days[today()] || {}).n || 0;
export function streak() {
  let n = 0; const t = new Date(Date.now() - 4 * 3600000);
  for (let i = 0; i < 2000; i++) { const d = new Date(t - i * DAY).toISOString().slice(0, 10); if (state.days[d] && state.days[d].r > 0) n++; else if (i > 0) break; }
  return n;
}
// strength buckets for the progress bar
export function strength(c) { if (!c) return 0; if (c.ivl >= 21) return 3; if (c.ivl >= 3) return 2; return 1; }
export function exportProgress() { const { settings, ...d } = state; return "nuance1:" + btoa(unescape(encodeURIComponent(JSON.stringify(d)))); }
export function importProgress(code) {
  const m = String(code || "").trim().match(/^nuance1:([A-Za-z0-9+/=\s]+)$/); if (!m) return false;
  let d; try { d = JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/\s/g, ""))))); } catch { return false; }
  const cards = { ...state.cards };
  for (const id in d.cards || {}) { const a = cards[id], b = d.cards[id]; if (!a || (b.reps || 0) > (a.reps || 0)) cards[id] = b; }
  state = { ...state, cards, days: { ...(d.days || {}), ...state.days }, xp: Math.max(state.xp, d.xp || 0) }; save(); return true;
}
