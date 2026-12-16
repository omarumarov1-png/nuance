import { useEffect, useMemo, useState } from "react";
import Study from "./screens/Study";
import Offline from "./Offline";
import WordCard, { KIND } from "./WordCard";
import { dueIds, exportProgress, importProgress, newToday, resetAll, setSetting, streak, strength, useStore } from "./store";

const route = () => location.hash.replace(/^#\/?/, "");
export default function App() {
  const [r, setR] = useState(route()); const [data, setData] = useState(null); const [err, setErr] = useState(false);
  useEffect(() => { const f = () => { setR(route()); window.scrollTo(0, 0); }; addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  useEffect(() => { fetch(import.meta.env.BASE_URL + "data/cards.json").then((x) => x.json()).then((cards) => setData({ cards, byId: Object.fromEntries(cards.map((c) => [c.id, c])) })).catch(() => setErr(true)); }, []);
  const go = (p) => { location.hash = "/" + p; };
  if (err) return <div className="page center"><p>Couldn't load the word list. Check your connection and reload.</p></div>;
  if (!data) return <div className="page center"><div className="spinner" /></div>;
  const [a, b] = r.split("/");
  const full = a === "study";
  let screen;
  if (a === "study") screen = <Study data={data} go={go} />;
  else if (a === "words" && b) screen = <WordPage c={data.byId[+b]} go={go} />;
  else if (a === "words") screen = <Browse data={data} go={go} />;
  else if (a === "settings") screen = <Settings />;
  else screen = <Home data={data} go={go} />;
  const tab = (id, label, d) => <button aria-current={(a || "") === id} onClick={() => go(id)}><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d={d} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>{label}</button>;
  return (
    <div className={"app" + (full ? " full" : "")}>
      <main>{screen}</main>
      {!full && <nav className="tabs">
        {tab("", "Today", "M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z")}
        {tab("words", "Dictionary", "M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11")}
        {tab("settings", "Settings", "M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4")}
      </nav>}
    </div>
  );
}

function Home({ data, go }) {
  const st = useStore(); const s = st.settings;
  const due = dueIds().length;
  const pool = data.cards.filter((c) => s.levels[c.l] && s.kinds[c.k]);
  const unseen = pool.filter((c) => !st.cards[c.id]).length;
  const fresh = Math.min(unseen, Math.max(0, s.newPerDay - newToday()));
  const learned = Object.keys(st.cards).length;
  const by = [0, 0, 0, 0]; data.cards.forEach((c) => by[strength(st.cards[c.id])]++);
  const kinds = Object.keys(KIND).map((k) => { const cs = data.cards.filter((c) => c.k === k); return { k, n: cs.length, got: cs.filter((c) => st.cards[c.id]).length }; }).filter((x) => x.n);
  const week = [...Array(7)].map((_, i) => { const d = new Date(Date.now() - 4 * 3600000 - (6 - i) * 86400000).toISOString().slice(0, 10); return { d, r: (st.days[d] || {}).r || 0 }; });
  const max = Math.max(10, ...week.map((w) => w.r));
  return (
    <div className="page home">
      <header className="brand"><span className="logo">N</span><div><h1>Nuance</h1><p>C1–C2 vocabulary that sticks</p></div></header>
      <section className="today">
        <div className="tnums"><div><b>{due}</b><span>to review</span></div><div><b>{fresh}</b><span>new today</span></div><div><b>{streak()}</b><span>day streak</span></div></div>
        <button className="btn big" disabled={!due && !fresh} onClick={() => go("study")}>{due || fresh ? `Start · ${due + fresh} items` : "All caught up"}</button>
        {!due && !fresh && <p className="muted small">Come back later, or raise the daily new limit in Settings.</p>}
      </section>
      <section className="card">
        <h3>Your vocabulary</h3>
        <div className="meter">{[3, 2, 1].map((k) => <i key={k} className={"m" + k} style={{ width: (by[k] / data.cards.length) * 100 + "%" }} />)}</div>
        <div className="legend"><span><i className="m3" />mastered {by[3]}</span><span><i className="m2" />familiar {by[2]}</span><span><i className="m1" />learning {by[1]}</span><span><i />not started {by[0]}</span></div>
        <p className="muted small">{learned} of {data.cards.length} items started · {data.cards.reduce((n, c) => n + c.s.length, 0)} meanings in the course</p>
      </section>
      <section className="card">
        <h3>This week</h3>
        <div className="week">{week.map((w) => <div key={w.d}><i style={{ height: (w.r / max) * 100 + "%" }} /><span>{new Date(w.d).toLocaleDateString("en-GB", { weekday: "narrow" })}</span></div>)}</div>
      </section>
      <section className="card">
        <h3>Sections</h3>
        {kinds.map((x) => <div key={x.k} className="krow"><span>{KIND[x.k]}s</span><div className="kbar"><i style={{ width: (x.got / x.n) * 100 + "%" }} /></div><small>{x.got}/{x.n}</small></div>)}
      </section>
    </div>
  );
}

function Browse({ data, go }) {
  const st = useStore();
  const [q, setQ] = useState(() => sessionStorage.getItem("nq") || ""); const [k, setK] = useState(() => sessionStorage.getItem("nk") || "all");
  useEffect(() => { sessionStorage.setItem("nq", q); sessionStorage.setItem("nk", k); }, [q, k]);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return data.cards.filter((c) => (k === "all" || c.k === k || c.l === k) && (!t || c.h.toLowerCase().includes(t) || c.s.some((s) => s.d.toLowerCase().includes(t) || s.r.toLowerCase().includes(t))));
  }, [q, k, data]);
  const filters = ["all", "C1", "C2", ...Object.keys(KIND).filter((x) => data.cards.some((c) => c.k === x))];
  return (
    <div className="page">
      <h1 className="ptitle">Dictionary</h1>
      <input className="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search words, meanings, перевод…" />
      <div className="filters">{filters.map((f) => <button key={f} className={"chip" + (k === f ? " on" : "")} onClick={() => setK(f)}>{f === "all" ? "All" : KIND[f] ? KIND[f] + "s" : f}</button>)}</div>
      <p className="muted small">{list.length} items</p>
      <div className="list">{list.slice(0, 300).map((c) => <button key={c.id} className="lrow" onClick={() => go("words/" + c.id)}>
        <span className={"dot s" + strength(st.cards[c.id])} /><span className="lw"><b>{c.h}</b><small>{c.s[0].d}</small></span><span className="lm">{c.s.length > 1 ? c.s.length + " senses" : ""}</span></button>)}</div>
      {list.length > 300 && <p className="muted small">Refine the search to see more.</p>}
    </div>
  );
}
function WordPage({ c, go }) {
  if (!c) return <div className="page center"><p>Not found.</p></div>;
  return <div className="page"><button className="back" onClick={() => history.length > 1 ? history.back() : go("words")}>← Dictionary</button><WordCard c={c} /></div>;
}

function Settings() {
  const st = useStore(); const s = st.settings; const [code, setCode] = useState(""); const [msg, setMsg] = useState("");
  const seg = (k, vals, label) => <div className="srow"><span>{label}</span><div className="seg">{vals.map(([v, l]) => <button key={String(v)} className={s[k] === v ? "on" : ""} onClick={() => setSetting(k, v)}>{l}</button>)}</div></div>;
  const toggles = (k, keys, labels) => <div className="seg wrap">{keys.map((x, i) => <button key={x} className={s[k][x] ? "on" : ""} onClick={() => setSetting(k, { ...s[k], [x]: !s[k][x] })}>{labels[i]}</button>)}</div>;
  return (
    <div className="page settings">
      <h1 className="ptitle">Settings</h1>
      <Offline />
      <section className="card">
        {seg("newPerDay", [[5, "5"], [10, "10"], [15, "15"], [20, "20"], [30, "30"]], "New items a day")}
        {seg("accent", [["en-GB", "British"], ["en-US", "American"]], "Voice")}
        {seg("rate", [[0.8, "Slow"], [0.95, "Normal"], [1.1, "Fast"]], "Speech speed")}
        {seg("autoAudio", [[true, "On"], [false, "Off"]], "Auto-play & listening drills")}
        {seg("showRu", [[false, "On tap"], [true, "Always"]], "Russian translation")}
      </section>
      <section className="card"><h3>What to study</h3>{toggles("levels", ["C1", "C2"], ["C1", "C2"])}
        {toggles("kinds", Object.keys(KIND), Object.values(KIND).map((x) => x + "s"))}</section>
      <section className="card"><h3>Move progress to another device</h3>
        <p className="muted small">Copy the code here, paste it on the other device and press Load. Progress is merged, nothing is lost.</p>
        <div className="row"><button className="btn ghost" onClick={async () => { const c = exportProgress(); try { await navigator.clipboard.writeText(c); setMsg("Code copied"); } catch { setCode(c); setMsg("Copy the code below"); } }}>Copy code</button></div>
        <textarea value={code} onChange={(e) => setCode(e.target.value)} placeholder="Paste a code here" rows="3" />
        <div className="row"><button className="btn ghost" onClick={() => setMsg(importProgress(code) ? "Progress loaded" : "That code didn't work — copy all of it")}>Load</button><span className="muted small">{msg}</span></div>
      </section>
      <section className="card"><button className="btn danger" onClick={() => { if (window.confirm("Erase all progress?")) resetAll(); }}>Reset progress</button></section>
      <p className="muted small center-t">Definitions, examples and translations written for this app. Pronunciation: British IPA; audio uses your device's English voice.</p>
    </div>
  );
}
