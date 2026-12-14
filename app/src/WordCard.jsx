import { useState } from "react";
import { say } from "./speech";
import { useStore } from "./store";

export const KIND = { w: "word", pv: "phrasal verb", id: "idiom", col: "collocation", dm: "discourse", sp: "spoken" };
export const POS = { v: "verb", n: "noun", adj: "adjective", adv: "adverb", phr: "phrase", prep: "preposition", conj: "conjunction" };

export function Speak({ text, small, label }) {
  const [on, setOn] = useState(false);
  return <button className={"speak" + (small ? " sm" : "") + (on ? " on" : "")} aria-label={label || "Listen"} title="Listen"
    onClick={(e) => { e.stopPropagation(); setOn(true); say(text, { onEnd: () => setOn(false) }); }}>
    <svg viewBox="0 0 24 24" width={small ? 16 : 20} height={small ? 16 : 20} aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z" fill="currentColor" /></svg>
  </button>;
}
// sentence with the target highlighted (or replaced by a gap)
export function Sentence({ text, gapText, hi = true }) {
  const parts = text.split(/(\[\[[^\]]+\]\])/);
  return <span className="sent">{parts.map((p, i) => p.startsWith("[[") ? (gapText != null ? <span key={i} className="gap">{gapText}</span> : <b key={i} className={hi ? "tg" : ""}>{p.slice(2, -2)}</b>) : p)}</span>;
}
function Ru({ text }) {
  const st = useStore(); const [open, setOpen] = useState(false);
  const show = st.settings.showRu || open;
  return <button className={"ru" + (show ? " open" : "")} onClick={() => setOpen(!open)}>{show ? text : "RU"}</button>;
}
export default function WordCard({ c, focus }) {
  return (
    <article className="wcard">
      <header className="wc-head">
        <div className="wc-title"><h2 className="head">{c.h}</h2><Speak text={c.h} /></div>
        {c.i && <p className="ipa">{c.i}</p>}
        <div className="chips"><span className="chip lvl">{c.l}</span><span className="chip">{KIND[c.k]}</span></div>
      </header>
      <ol className="senses">
        {c.s.map((s, i) => (
          <li key={i} className={focus === i ? "focus" : ""}>
            <div className="sense-top"><span className="pos">{POS[s.p] || s.p}</span><Ru text={s.r} /></div>
            <p className="def">{s.d}</p>
            {s.x.map((x, j) => <p key={j} className="ex"><Sentence text={x} /><Speak small text={x} label="Listen to the example" /></p>)}
          </li>
        ))}
      </ol>
      {c.n && <p className="note"><b>Usage</b> {c.n}</p>}
    </article>
  );
}
