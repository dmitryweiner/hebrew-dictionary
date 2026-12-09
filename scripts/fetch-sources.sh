#!/bin/sh
# Downloads the raw data sources into .cache/dl/ (git-ignored) and turns
# Hspell's generators into UTF-8 word lists. Needs curl, perl, iconv.
# Safe to rerun: it overwrites what it made before.
#
#   sh scripts/fetch-sources.sh
#
# Makes:
#   he_full.txt — FrequencyWords, OpenSubtitles 2018 word forms with counts
#     (CC BY-SA 4.0, 19 MB);
#   hspell-1.4/ and from it woo-forms.txt (verb forms), wolig-forms.txt
#     (noun and adjective forms), milot.hif.txt, extrawords.hif.txt,
#     biza-nouns.hif.txt (Hspell, AGPL-3.0: build scripts only, never shipped);
#   kaikki-he.jsonl — en.wiktionary's Hebrew entries extracted by kaikki.org
#     (wiktextract; CC BY-SA, 60 MB);
#   markin-top3000.tsv — igor-markin/hebrew-frequency-list-2026 v2.2
#     (CC BY-NC 4.0: only its lemmas and parts of speech are used, as facts
#     to check our ranking; nothing of it ships).

set -eu
dl="$(cd "$(dirname "$0")/.." && pwd)/.cache/dl"
mkdir -p "$dl"
cd "$dl"

curl -sSfL -o he_full.txt \
  https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/he/he_full.txt
curl -sSfL -o hspell.tar.gz http://hspell.ivrix.org.il/hspell-1.4.tar.gz
tar xzf hspell.tar.gz
curl -sSfL -o kaikki-he.jsonl \
  https://kaikki.org/dictionary/Hebrew/kaikki.org-dictionary-Hebrew.jsonl
curl -sSfL -o markin-top3000.tsv \
  https://raw.githubusercontent.com/igor-markin/hebrew-frequency-list-2026/main/data/top3000.tsv

cd hspell-1.4
# The generators also write shemp.dat next to themselves; it is not needed.
perl -w woo -d woo.dat 2>/dev/null | iconv -f ISO-8859-8 -t UTF-8 > ../woo-forms.txt
perl -w wolig.pl -d wolig.dat 2>/dev/null | iconv -f ISO-8859-8 -t UTF-8 > ../wolig-forms.txt
for f in milot.hif extrawords.hif biza-nouns.hif; do
  iconv -f ISO-8859-8 -t UTF-8 "$f" > "../$f.txt"
done

cd ..
wc -l he_full.txt woo-forms.txt wolig-forms.txt kaikki-he.jsonl markin-top3000.tsv
