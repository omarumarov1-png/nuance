import { useEffect, useMemo, useRef, useState } from "react";
import WordCard, { Sentence, Speak } from "../WordCard";
import { check, makeExercise, shuffle } from "../exercises";
import { say, hush, canSpeak } from "../speech";
import { dueIds, getState, markNew, newToday, review } from "../store";

// queue: due reviews, with a new card slotted in after every 3 reviews
function buildQueue(cards) {
  const st = getState(); const s = st.settings;
  const due = dueIds().slice(0, 120).map((id) => ({ id, isNew: false }));
  const room = Math.max(0, s.newPerDay - newToday());
  // interleave sections (verb, adjective, phrasal verb, idiom…) so each day is varied; C1 before C2
  const rank = {}; const seenIn = {};
  cards.forEach((c) => { const g = c.l + c.f; seenIn[g] = (seenIn[g] || 0) + 1; rank[c.id] = seenIn[g]; });
  const fresh = cards.filter((c) => !st.cards[c.id] && s.levels[c.l] && s.kinds[c.k])
    .sort((a, b) => a.l.localeCompare(b.l) || rank[a.id] - rank[b.id] || a.f.localeCompare(b.f))
    .slice(0, room).map((c) => ({ id: c.id, isNew: true }));
  const q = []; let f = 0;
  due.forEach((d, i) => { q.push(d); if (i % 3 === 2 && f < fresh.length) q.push(fresh[f++]); });
  while (f < fresh.length) q.push(fresh[f++]);
  return q;
}

export default function Study({ data, go }) {
  const byId = data.byId;
  const [queue, setQueue] = useState(() => buildQueue(data.cards));
  const [pos, setPos] = useState(0);
  const [stats, setStats] = useState({ right: 0, total: 0, fresh: 0 });
  const total0 = useRef(queue.length);
  const fails = useRef({});
  const item = queue[pos];
  if (!queue.length) return <Empty go={go} />;
  if (!item) return <Finished stats={stats} go={go} />;
  const advance = (requeue) => {
    hush();
    const n = (fails.current[item.id] = (fails.current[item.id] || 0) + (requeue ? 1 : 0));
    setQueue((q) => { if (!requeue || n > 2) return q; const nq = [...q]; nq.splice(Math.min(nq.length, pos + 4), 0, { id: item.id, isNew: false, again: true }); return nq; });
    setPos((p) => p + 1);
  };
  const progress = Math.min(1, pos / Math.max(queue.length, total0.current));
  return (
    <div className="page study">
      <div className="topbar"><button className="icon" onClick={() => { hush(); go(""); }} aria-label="Close">✕</button><div className="bar"><i style={{ width: progress * 100 + "%" }} /></div><span className="count">{queue.length - pos}</span></div>
      {item.isNew
        ? <Intro key={pos} c={byId[item.id]} onDone={() => { markNew(item.id); setStats((s) => ({ ...s, fresh: s.fresh + 1 })); setQueue((q) => { const nq = [...q]; nq.splice(pos + 1, 0, { id: item.id, isNew: false, first: true }); return nq; }); setPos(pos + 1); }} />
        : <Drill key={pos} c={byId[item.id]} all={data.cards} onDone={(grade) => { review(item.id, grade); setStats((s) => ({ ...s, total: s.total + 1, right: s.right + (grade > 0 ? 1 : 0) })); advance(grade === 0); }} />}
    </div>
  );
}

function Intro({ c, onDone }) {
  useEffect(() => { if (getState().settings.autoAudio) setTimeout(() => say(c.h), 250); }, []);
  return (<>
    <p className="kicker">New {c.s.length > 1 ? `· ${c.s.length} meanings` : ""}</p>
    <WordCard c={c} />
    <div className="sticky"><button className="btn big" onClick={onDone}>Got it — test me</button></div>
  </>);
}

function Drill({ c, all, onDone }) {
  const st = getState();
  const rec = st.cards[c.id];
  const ex = useMemo(() => makeExercise(c, all, rec, { audio: canSpeak() && st.settings.autoAudio }), []);
  window.__nuanceEx = ex;   // read by the end-to-end test
  const [picked, setPicked] = useState(null);      // MCQ index
  const [val, setVal] = useState("");
  const [hint, setHint] = useState(false);
  const [res, setRes] = useState(null);            // "ok" | "typo" | "no"
  const t0 = useRef(Date.now()); const timer = useRef(null); const inp = useRef(null);
  useEffect(() => { if (ex.kind === "listen") setTimeout(() => say(ex.full), 300); if (inp.current) inp.current.focus(); return () => clearTimeout(timer.current); }, []);
  const grade = res === "ok" ? (hint ? 1 : (Date.now() - t0.current < 9000 && ex.want ? 3 : 2)) : res === "typo" ? 1 : 0;
  const finish = (r) => {
    setRes(r);
    if (st.settings.autoAudio) say(ex.full);
    if (r === "ok" && ex.opts) timer.current = setTimeout(() => onDone(2), 1600);
  };
  const choose = (i) => { if (res) return; setPicked(i); finish(i === ex.ans ? "ok" : "no"); };
  const submit = (e) => { e.preventDefault(); if (res) return onDone(grade); if (!val.trim()) return; finish(check(val, ex.want)); };
  const title = { meaning: "Which word fits?", reverse: "What does it mean here?", sense: "Which meaning is used here?", cloze: "Type the missing word", listen: "Listen and type the missing word" }[ex.kind];
  return (
    <div className="drill">
      <p className="kicker">{title}</p>
      {(ex.kind === "sense" || ex.kind === "reverse") && <div className="qcard"><p className="qhead">{c.h} <Speak small text={c.h} /></p><p className="qsent"><Sentence text={ex.sentence} /></p></div>}
      {ex.kind === "meaning" && <div className="qcard"><p className="qdef">{ex.prompt}</p><p className="qsent"><Sentence text={ex.sentence} /></p></div>}
      {(ex.kind === "cloze" || ex.kind === "listen") && <div className="qcard">
        {ex.kind === "cloze" ? <p className="qdef">{ex.prompt}</p> : <p className="qdef"><Speak text={ex.full} label="Play the sentence again" /> <span className="muted">tap to replay</span></p>}
        <p className="qsent"><Sentence text={ex.full} gapText={res ? ex.want : hint ? ex.hint : "_____"} /></p></div>}
      {ex.opts && <div className={"opts" + (ex.kind === "sense" || ex.kind === "reverse" ? " long" : "")}>{ex.opts.map((o, i) => {
        const cls = res ? (i === ex.ans ? " right" : i === picked ? " wrong" : " dim") : "";
        return <button key={i} className={"opt" + cls} onClick={() => choose(i)}>{o}</button>; })}</div>}
      {ex.want && <form className="typebox" onSubmit={submit}>
        <input ref={inp} value={val} onChange={(e) => !res && setVal(e.target.value)} placeholder="type here…" autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck="false"
          className={res ? (res === "ok" ? "good" : res === "typo" ? "almost" : "bad") : ""} />
        {!res && <div className="row"><button type="button" className="btn ghost" onClick={() => { setHint(true); inp.current && inp.current.focus(); }} disabled={hint}>Hint</button><button type="button" className="btn ghost" onClick={() => finish("no")}>I don't know</button><button className="btn">Check</button></div>}
      </form>}
      {res && <Feedback c={c} ex={ex} res={res} onNext={() => { clearTimeout(timer.current); onDone(ex.opts ? (res === "ok" ? 2 : 0) : grade); }} auto={res === "ok" && !!ex.opts} />}
    </div>
  );
}

function Feedback({ c, ex, res, onNext, auto }) {
  const s = ex.sense;
  useEffect(() => { const f = (e) => { if (e.key === "Enter") { e.preventDefault(); onNext(); } }; const t = setTimeout(() => addEventListener("keydown", f), 50); return () => { clearTimeout(t); removeEventListener("keydown", f); }; }, []);
  return (
    <button className={"fb " + (res === "ok" ? "good" : res === "typo" ? "almost" : "bad")} onClick={onNext}>
      <span className="fb-v">{res === "ok" ? "Correct" : res === "typo" ? `Almost — it's “${ex.want}”` : `Answer: ${ex.want || c.h}`}</span>
      <span className="fb-w"><b>{c.h}</b> {c.i}</span>
      <span className="fb-d">{s.d}</span>
      <span className="fb-s"><Sentence text={ex.full} /></span>
      <span className="fb-r">{s.r}</span>
      <span className="fb-n">{auto ? "" : "Tap or press Enter to continue"}</span>
      {auto && <i className="timer" />}
    </button>
  );
}

function Empty({ go }) {
  return <div className="page center"><h2>All done for now</h2><p className="muted">No reviews are due and today's new words are learned. Raise the daily limit in Settings or browse the dictionary.</p><button className="btn" onClick={() => go("")}>Home</button></div>;
}
function Finished({ stats, go }) {
  const pct = stats.total ? Math.round((stats.right / stats.total) * 100) : 0;
  return <div className="page center done"><p className="kicker">Session complete</p><h2>{pct}% recalled</h2>
    <p className="muted">{stats.total} answers · {stats.fresh} new {stats.fresh === 1 ? "item" : "items"}</p>
    <div className="row"><button className="btn" onClick={() => go("")}>Home</button><button className="btn ghost" onClick={() => location.reload()}>Another round</button></div></div>;
}
export { shuffle };
