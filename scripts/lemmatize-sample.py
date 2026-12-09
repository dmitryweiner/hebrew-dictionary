# Lemmatizes the subtitle sample with DictaBERT-joint (Dicta, CC BY 4.0):
# for every word of every line, its prefixes, lemma and part of speech in
# context. The counts per word form are what scripts/lemma-ranking.mjs
# spreads over the full frequency list (Markin's method: a form's lemmas in
# the proportions the model gave them).
#
# Identical lines are analysed once and counted as many times as they occur
# (a leading dialogue dash is dropped). Results go to .cache/dicta/part-NNN.tsv,
# 20000 lines a part; a rerun skips the parts already written, so it can be
# stopped and resumed. ~140 lines/s on an M1 Max (MPS): the 834k distinct
# lines of the sample take ~1.5 h.
#
# Setup (once): the venv and the model, pinned to the revision whose code was
# read (the model runs its own Python code: trust_remote_code):
#   python3 -m venv .cache/venv
#   .cache/venv/bin/pip install "torch==2.8.0" "transformers>=4.44,<4.50"
#   HF_HOME=.cache/hf .cache/venv/bin/python -c "from huggingface_hub import \
#     snapshot_download as s; s('dicta-il/dictabert-joint', revision='7b1256fc0846e22d1af431eae299e2dcecee2778')"
# Run:
#   HF_HOME=.cache/hf HF_HUB_OFFLINE=1 .cache/venv/bin/python -I scripts/lemmatize-sample.py [--limit N]
# Input: .cache/dl/subs-sample.txt (scripts/fetch-subtitle-sample.sh).
# Output lines: form <TAB> prefix <TAB> lemma <TAB> part of speech <TAB> count.

import argparse
import collections
import os
import re
import sys
import time

import torch
from transformers import AutoModel, AutoTokenizer

MODEL = 'dicta-il/dictabert-joint'
REVISION = '7b1256fc0846e22d1af431eae299e2dcecee2778'
PART = 20000
BATCH = 32
HEBREW = re.compile(r"^[א-ת][א-ת'\"״׳]*$")

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
parser = argparse.ArgumentParser()
parser.add_argument('--limit', type=int, default=0, help='only the N most repeated lines')
args = parser.parse_args()

lines = collections.Counter()
with open(os.path.join(root, '.cache/dl/subs-sample.txt'), encoding='utf-8') as f:
    for line in f:
        line = line.strip().lstrip('-').strip()
        if line:
            lines[line] += 1
ordered = [l for l, _ in lines.most_common(args.limit or None)]
out_dir = os.path.join(root, '.cache/dicta')
os.makedirs(out_dir, exist_ok=True)

tok = AutoTokenizer.from_pretrained(MODEL, revision=REVISION)
model = AutoModel.from_pretrained(MODEL, revision=REVISION, trust_remote_code=True, do_syntax=False, do_ner=False)
device = 'mps' if torch.backends.mps.is_available() else 'cpu'
model.eval().to(device)

start = time.time()
done = 0
for p in range(0, len(ordered), PART):
    path = os.path.join(out_dir, f'part-{p // PART:03d}.tsv')
    if os.path.exists(path):
        continue
    counts = collections.Counter()
    chunk = ordered[p : p + PART]
    with torch.no_grad():
        for i in range(0, len(chunk), BATCH):
            batch = chunk[i : i + BATCH]
            for line, sent in zip(batch, model.predict(batch, tok, compute_syntax_mst=None)):
                for t in sent['tokens']:
                    word = t['token']
                    if not HEBREW.match(word):
                        continue
                    seg = t.get('seg') or [word]
                    prefix = ''.join(seg[:-1])
                    counts[(word, prefix, t.get('lex') or '', t['morph']['pos'])] += lines[line]
    if device == 'mps':
        torch.mps.empty_cache()
    with open(path + '.part', 'w', encoding='utf-8') as f:
        for (word, prefix, lex, pos), n in sorted(counts.items()):
            f.write(f'{word}\t{prefix}\t{lex}\t{pos}\t{n}\n')
    os.replace(path + '.part', path)
    done += len(chunk)
    rate = done / (time.time() - start)
    left = (len(ordered) - p - len(chunk)) / rate / 60
    print(f'{path}: {p + len(chunk)}/{len(ordered)} lines, {rate:.0f}/s, ~{left:.0f} min left', flush=True)
print('done', file=sys.stderr)
