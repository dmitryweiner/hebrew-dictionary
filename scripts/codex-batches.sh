#!/bin/sh
# Writes batches with Codex (OpenAI's CLI: the ChatGPT plan's quota, not
# Claude's), one input after another: .cache/batches/batch-<rank>.txt gets
# batch-<rank>.answer.txt by the prompt of docs/data.md ("Running a batch"),
# its tool names made Codex's. An input whose answer exists is skipped. Each
# run's time and tokens go to .cache/batches/codex.log; its JSON events and
# last message next to the answer (batch-<rank>.codex.jsonl, .codex.txt).
# Its stdin is /dev/null: an open stdin (a background job) holds codex
# exec forever at "Reading additional input from stdin".
# Each batch only with the user's permission (decision 24); the merge and the
# checks after it stay a person's (docs/data.md, steps 3-5).
#
#   sh scripts/codex-batches.sh <input>...      (env MODEL, EFFORT)
#
# Example: sh scripts/codex-batches.sh .cache/batches/batch-3131.txt .cache/batches/batch-3231.txt

set -u
MODEL=${MODEL:-gpt-6.2-sol}
EFFORT=${EFFORT:-medium}
cd "$(dirname "$0")/.." || exit 1
template=$(awk '/^The prompt \(/{f=1} f' docs/data.md | sed -n '/^```$/,/^```$/p' | sed '1d;$d')
[ -n "$template" ] || { echo 'no prompt in docs/data.md' >&2; exit 1; }

for input in "$@"; do
  answer=${input%.txt}.answer.txt
  base=${input%.txt}
  if [ -e "$answer" ]; then echo "skip $input: $answer exists"; continue; fi
  n=$(grep -vc '^#' "$input")
  prompt=$(printf '%s\n' "$template" | sed \
    -e "s|<N>|$n|g; s|<input>|$input|g; s|<answer>|$answer|g" \
    -e 's|with ONE Write call to|in one go (one file write, no scripts) to|' \
    -e 's|Edit the file with Edit calls for those lines|Edit the file for those lines|')
  start=$(date +%s)
  codex exec -m "$MODEL" -c model_reasoning_effort="$EFFORT" -s workspace-write --json \
    -o "$base.codex.txt" "$prompt" < /dev/null > "$base.codex.jsonl" 2> "$base.codex.err"
  status=$?
  seconds=$(($(date +%s) - start))
  usage=$(node -e '
    const lines = require("fs").readFileSync(process.argv[1], "utf8").split("\n");
    let u = { input_tokens: 0, cached_input_tokens: 0, output_tokens: 0, reasoning_output_tokens: 0 }, steps = 0;
    for (const l of lines) {
      let e; try { e = JSON.parse(l); } catch { continue; }
      if (e.type === "item.completed" && e.item?.type === "command_execution") steps++;
      if (e.usage) for (const k of Object.keys(u)) u[k] += e.usage[k] ?? 0;
    }
    console.log(`in ${u.input_tokens} cached ${u.cached_input_tokens} out ${u.output_tokens} reasoning ${u.reasoning_output_tokens} commands ${steps}`);
  ' "$base.codex.jsonl")
  line="$(date '+%F %T') $(basename "$input") $MODEL/$EFFORT exit $status ${seconds}s $usage answer $([ -e "$answer" ] && echo yes || echo no)"
  echo "$line" | tee -a .cache/batches/codex.log
done
