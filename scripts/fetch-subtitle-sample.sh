#!/bin/sh
# Streams the OpenSubtitles 2018 Hebrew text (OPUS, 956 MB gzip; the corpus
# behind FrequencyWords' counts) and keeps every Nth line, so the lemmatizer
# sees sentences from every film without storing the whole corpus.
#
#   sh scripts/fetch-subtitle-sample.sh [N=80]
#
# Writes .cache/dl/subs-sample.txt (~350k lines with N=80). Network-bound:
# minutes. The subtitles belong to their authors (opensubtitles.org); the
# sample is used to count lemmas only, no line of it is shipped.

set -eu
n="${1:-80}"
dl="$(cd "$(dirname "$0")/.." && pwd)/.cache/dl"
mkdir -p "$dl"
curl -sSfL https://object.pouta.csc.fi/OPUS-OpenSubtitles/v2018/mono/he.txt.gz |
  gunzip -c | awk -v n="$n" 'NR % n == 0' > "$dl/subs-sample.txt.part"
mv "$dl/subs-sample.txt.part" "$dl/subs-sample.txt"
wc -l "$dl/subs-sample.txt"
