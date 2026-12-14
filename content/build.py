"""Compile content/*.tsv → app/public/data/{index.json, cards.json}. Fails loudly on any malformed line."""
import glob, json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "app", "public", "data")
KINDS = {"w": "word", "pv": "phrasal verb", "id": "idiom", "col": "collocation", "dm": "discourse", "sp": "spoken"}
POS = {"v", "n", "adj", "adv", "phr", "prep", "conj"}
entries, errs, seen = [], [], {}
for f in sorted(glob.glob(os.path.join(HERE, "*.tsv"))):
    for ln, line in enumerate(open(f, encoding="utf-8"), 1):
        line = line.rstrip("\n")
        if not line.strip() or line.startswith("#"): continue
        c = line.split("\t"); where = f"{os.path.basename(f)}:{ln}"
        if len(c) < 6: errs.append(f"{where}: {len(c)} fields"); continue
        lvl, kind, head, ipa, note, *senses = c
        if lvl not in ("C1", "C2"): errs.append(f"{where}: level {lvl}")
        if kind not in KINDS: errs.append(f"{where}: kind {kind}")
        if ipa and not re.search(r"/.+/", ipa): errs.append(f"{where}: ipa {ipa}")
        key = (head.lower(), kind)
        if key in seen: errs.append(f"{where}: duplicate {head} (also {seen[key]})")
        seen[key] = where
        S = []
        for s in senses:
            if not s.strip(): continue
            p = [x.strip() for x in s.split("|")]
            if len(p) != 5: errs.append(f"{where}: sense has {len(p)} parts: {s[:60]}"); continue
            pos, d, e1, e2, ru = p
            if pos not in POS: errs.append(f"{where}: pos {pos}")
            ex = [e for e in (e1, e2) if e]
            for e in ex:
                if not re.search(r"\[\[[^\]]+\]\]", e): errs.append(f"{where}: no [[target]] in: {e}")
            if not ex: errs.append(f"{where}: sense without example")
            if not ru: errs.append(f"{where}: no RU")
            S.append({"p": pos, "d": d, "x": ex, "r": ru})
        if not S: errs.append(f"{where}: no senses"); continue
        entries.append({"id": len(entries), "h": head, "i": ipa, "k": kind, "l": lvl, "n": note, "s": S, "f": os.path.basename(f)[:2]})
if errs:
    print("\n".join(errs[:60])); print(f"{len(errs)} errors"); sys.exit(1)
os.makedirs(OUT, exist_ok=True)
json.dump(entries, open(os.path.join(OUT, "cards.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
from collections import Counter
print(len(entries), "entries,", sum(len(e["s"]) for e in entries), "senses,", sum(len(s["x"]) for e in entries for s in e["s"]), "examples")
print(Counter(e["l"] + " " + KINDS[e["k"]] for e in entries))
