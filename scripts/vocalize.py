# Vocalizes the examples' plain text with Dicta's nikud model
# (dicta-il/dictabert-large-char-menaked, CC BY 4.0, pinned revision; it runs
# its own code from HuggingFace, decision 13) for scripts/check-examples.mjs.
# On the CPU: the GPU may be busy lemmatizing; ~100 sentences take seconds.
#
# Setup: the venv of scripts/lemmatize-sample.py, and the model once:
#   HF_HOME=.cache/hf .cache/venv/bin/python -c "from huggingface_hub import \
#     snapshot_download as s; s('dicta-il/dictabert-large-char-menaked', revision='4dfc20b94565d7868e1c8c00bf039d38c071a062')"
# Run:
#   HF_HOME=.cache/hf HF_HUB_OFFLINE=1 .cache/venv/bin/python -I scripts/vocalize.py
# Reads .cache/examples-check/input.tsv (id, example, plain); writes
# output.tsv there: the same with the model's nikud added (vowel letters
# left out, as the headwords' nikud is written).

import os

import torch
from transformers import AutoModel, AutoTokenizer

MODEL = 'dicta-il/dictabert-large-char-menaked'
REVISION = '4dfc20b94565d7868e1c8c00bf039d38c071a062'
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
folder = os.path.join(root, '.cache/examples-check')

rows = []
with open(os.path.join(folder, 'input.tsv'), encoding='utf-8') as f:
    for line in f:
        parts = line.rstrip('\n').split('\t')
        if len(parts) == 3 and parts[2].strip():
            rows.append(parts)

tok = AutoTokenizer.from_pretrained(MODEL, revision=REVISION)
model = AutoModel.from_pretrained(MODEL, revision=REVISION, trust_remote_code=True).eval()
with torch.no_grad(), open(os.path.join(folder, 'output.tsv'), 'w', encoding='utf-8') as out:
    for i in range(0, len(rows), 16):
        batch = rows[i : i + 16]
        for row, vocalized in zip(batch, model.predict([r[2] for r in batch], tok)):
            out.write('\t'.join(row + [vocalized]) + '\n')
print(f'{len(rows)} examples vocalized')
