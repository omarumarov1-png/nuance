// Build one exercise for a card, chosen by how well it is known.
const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
export const target = (ex) => (ex.match(/\[\[([^\]]+)\]\]/) || [])[1] || "";
export const gap = (ex, fill) => ex.replace(/\[\[[^\]]+\]\]/g, fill);
const single = (ex) => (ex.match(/\[\[/g) || []).length === 1;
export const plain = (ex) => ex.replace(/\[\[|\]\]/g, "");

// distractor headwords: same kind and part of speech, nearest in the file order (similar level / topic)
function others(card, all, n) {
  const p = card.s[0].p;
  const pool = all.filter((c) => c.id !== card.id && c.k === card.k && c.s[0].p === p);
  const near = pool.sort((a, b) => Math.abs(a.id - card.id) - Math.abs(b.id - card.id)).slice(0, 24);
  let out = shuffle(near).slice(0, n);
  if (out.length < n) {   // small group: borrow from the same section, then from anywhere
    const more = shuffle(all.filter((c) => c.id !== card.id && !out.includes(c) && c.k === card.k));
    const any = shuffle(all.filter((c) => c.id !== card.id && !out.includes(c) && c.s[0].p === p));
    out = [...out, ...more, ...any].filter((c, i, a) => a.indexOf(c) === i).slice(0, n);
  }
  return out;
}
const lev = (a, b) => {
  const m = a.length, n = b.length; const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[m][n];
};
const norm = (s) => s.toLowerCase().replace(/[’']/g, "'").replace(/[^a-z' -]/g, "").replace(/\s+/g, " ").trim();
// "ok" exact, "typo" one-letter slip on a long word, "no"
export function check(input, want) {
  const a = norm(input), b = norm(want);
  if (!a) return "no";
  if (a === b) return "ok";
  if (b.length >= 5 && lev(a, b) <= 1) return "typo";
  return "no";
}

// kinds: meaning (def → word, MCQ), sense (sentence → which meaning, MCQ), cloze (type), listen (hear + type)
export function makeExercise(card, all, rec, { audio }) {
  const reps = rec ? rec.reps : 0;
  const senses = card.s.map((s, i) => ({ ...s, i }));
  const ex = senses.flatMap((s) => s.x.map((x) => ({ x, s })));
  const multi = senses.length > 1;
  let kinds;
  if (reps === 0) kinds = ["meaning"];
  else if (reps === 1) kinds = multi ? ["sense", "meaning"] : ["meaning", "cloze"];
  else kinds = ["cloze", "cloze", ...(multi ? ["sense"] : []), ...(audio ? ["listen"] : [])];
  if (["id", "dm", "sp"].includes(card.k)) kinds = reps === 0 ? ["meaning"] : ["reverse", "reverse", "meaning", ...(multi ? ["sense"] : [])];
  const typable = ex.filter((e) => single(e.x));
  if (!typable.length) kinds = kinds.filter((k) => k !== "cloze" && k !== "listen");
  if (!kinds.length) kinds = ["meaning"];
  const kind = pick(kinds);
  const e = kind === "cloze" || kind === "listen" ? pick(typable) : pick(ex);
  if (kind === "meaning") {
    const o = shuffle([card, ...others(card, all, 3)]);
    return { kind, card, prompt: e.s.d, sentence: gap(e.x, "_____"), opts: o.map((c) => c.h), ans: o.indexOf(card), full: e.x, sense: e.s };
  }
  if (kind === "reverse") {   // phrase in context → choose its meaning among other phrases' meanings
    const o = shuffle([card, ...others(card, all, 3)]);
    const defs = o.map((c) => (c === card ? e.s.d : c.s[0].d));
    return { kind, card, sentence: e.x, opts: defs, ans: o.indexOf(card), full: e.x, sense: e.s };
  }
  if (kind === "sense") {
    const o = shuffle(senses).slice(0, 4);
    if (!o.includes(e.s)) o[0] = e.s;
    const opts = shuffle(o);
    return { kind, card, sentence: e.x, opts: opts.map((s) => s.d), ans: opts.indexOf(e.s), full: e.x, sense: e.s };
  }
  const t = target(e.x);
  return { kind, card, prompt: e.s.d, sentence: gap(e.x, "_____"), want: t, hint: t.split(" ").map((w) => w[0] + "…").join(" "), full: e.x, sense: e.s };
}
