# Nuance content format (one entry per line, tab-separated)

lvl	kind	head	ipa	note	sense1	sense2	…

- lvl: C1 | C2
- kind: w (word), pv (phrasal verb), id (idiom), col (collocation), dm (discourse / academic phrase), sp (spoken chunk)
- ipa: British pronunciation, e.g. /ɪɡˈzæs.ə.beɪt/
- note: usage / nuance / register (may be empty)
- sense: `pos | definition | example 1 | example 2 | русский перевод`
  - pos: v, n, adj, adv, phr
  - target form in each example is wrapped in [[…]] (the form actually used)
  - example 2 may be empty
