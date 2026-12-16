Schedule: final timing heat after the 18 Dec 2026 deadline; this entry targets the qualifying trial and heat.

# Packed-key top-10 word frequency sprint

[![make.fun](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/hioraeriska/word-freq-sprint-v3/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/hioraeriska/word-freq-sprint-v3/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

Entry for the make.fun bounty "Fastest Top-10 Word Frequency Sprint in
Node" (sponsor bryanphan). `main.ts` reads the single input file from
the input directory and writes the ten most frequent lowercase words
with their counts, ties broken lexicographically.

Design: `main.ts` is a one-line import of the `main.mjs` engine, as the
bounty rules allow, so Node's type stripping touches one line instead
of the whole program. Counting is one byte scan with no per-word
string allocation for words up to 12 letters. Words of 1-3 letters
count in a direct-address array. Words of 4-11 letters pack into one
exact base-27 integer, with a 12th letter in a side field; those keys
count in an open-addressing table sized from the input length, and the
packed key itself is compared so distinct words can never merge.
Longer words count in a Map keyed by the exact string. Selection keeps
only the best ten candidates instead of decoding and sorting every
distinct word, comparing packed keys in an order that matches
lexicographic order for ties.
