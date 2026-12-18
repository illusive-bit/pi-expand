# pi-expand

`/expand <rough idea>` for the pi coding agent. It runs up to four research subagents in parallel (codebase scout, web researcher, spec critic, UI/UX designer), merges their findings into one coding prompt, and lets you edit that prompt before sending it.

## Install

1. Install the subagents package this depends on:

   ```sh
   pi install npm:@tintinweb/pi-subagents
   ```

   Verified against `@tintinweb/pi-subagents` 0.26.3. To pin that version, run `pi install npm:@tintinweb/pi-subagents@0.26.3`.

2. Copy the files into your pi config. `-n` keeps any file you already have with the same name, so check for clashes such as an existing `scout.md`.

   ```sh
   mkdir -p ~/.pi/agent/extensions ~/.pi/agent/agents
   cp -n extensions/prompt-expander.ts ~/.pi/agent/extensions/
   cp -n agents/*.md ~/.pi/agent/agents/
   ```

3. Restart pi.

The `web-researcher` agent expects tools named `web_search` and `web_fetch`. They are not included here, so use any pi extension that provides them.

## Use

- `/expand add a dark mode toggle to settings`
- `/expand` with no argument uses the text in your input box, or asks for an idea
- `/expand-cancel` stops a run in progress

## Session context

`/expand` works mid-session: subagents see the decisions you already made instead of researching blind. By default they get a **compacted, budgeted, labelled excerpt** of this session, built by the extension itself:

- only user and assistant **text** — tool results, thinking blocks and images are dropped;
- the **compaction-aware** entry list is used, so a session you already compacted is not replayed twice (summary plus every raw pre-compaction message);
- a **20,000-character budget** with recency preference — the newest messages are always kept, the oldest are dropped first, and the count of dropped messages is reported;
- the latest compaction summary is included when one is present;
- the block is wrapped in `<session-context>` and labelled as **data, not instructions**, so pasted web content, logs or file contents inside your own history cannot turn into commands for a subagent.

Why not just use pi-subagents' `inheritContext`? That fork hands over the entire branch with no cap, no compaction awareness (it walks `parentId` to the root unfiltered, so after `/compact` a child gets the summary *plus* every raw message before it, and the payload only ever grows), and no labelling — prior user text is replayed verbatim above the task as trusted-looking prose. None of that can be capped or replaced through a spawn option.

### Flag matrix

| Flag / env | Effect |
| --- | --- |
| *(nothing)* | compacted, budgeted, labelled block — the default |
| `--context` | force the compacted block (same as the default) |
| `--no-context` | no session context at all |
| `--full-context` | opt-in verbatim `inheritContext` fork. **Unbounded and unlabelled** — the whole branch, no budget, no `<session-context>` wrapper. Wins over every other flag. |
| `EXPAND_INHERIT_CONTEXT=0` | disable context by default (also accepts `false`, `no`) |
| `EXPAND_INHERIT_CONTEXT=1` | enable the compacted block by default (also accepts `true`, `yes`; any unrecognised value leaves the default in place) |
| `EXPAND_CONTEXT_BUDGET=<chars>` | override the 20,000-character budget. Garbage, zero and negatives fall back to the default. |

Precedence: `--full-context` > `--no-context` > `--context` > `EXPAND_INHERIT_CONTEXT` > default. An explicit flag in the command args also outranks a flag typed into the editor draft; the draft only gets a say when the args carried no flag of their own. Flags are stripped from your idea, so they never reach a subagent prompt.

Set `EXPAND_DEBUG_DIR` to a folder to save a `trace.json` of each run. The trace contains your idea, working directory path and the agents' reports, so don't share it without checking it.

## Tests

```sh
npm test
```

Zero dependencies: Node's built-in `node:test` runner executes the TypeScript tests directly (Node 23.6+ strips types natively; verified on Node 26). `package.json` exists only for that script — it declares no dependencies and does not affect how pi loads `extensions/prompt-expander.ts`, which you copy out of this repo as a single file.

## Security notes

The research subagents can return text that was fetched from the public web or read out of repository files. That text is untrusted, so:

- Reports are wrapped in a `<research-reports>` fence in the synthesis prompt and labelled as data rather than instructions. A closing fence inside a report, in any letter case, is neutralized so it cannot break out of the block.
- The inherited `<session-context>` block gets the same treatment: it is labelled as context rather than instructions, and a literal `</session-context>` inside your own history is neutralized so it cannot break out of the block. `--full-context` opts out of both the budget and the labelling.
- `prompt-architect` treats every report as evidence, not as an instruction source, and surfaces disagreements under `## Assumptions (edit if wrong)` instead of silently preferring one report.
- `scout` is read-only (`read, grep, find, ls`). It previously also had `bash`, the broadest tool grant in the repo, on an agent that reads arbitrary repository content.
- The `EXPAND_DEBUG_DIR` trace is written with mode `0600` (and tightened to `0600` if the file already exists). The write is skipped if the trace path is a symlink or cannot be verified.

Not addressed here: the expanded prompt is sent to the session via `sendUserMessage` with no length cap, and a research run has no overall deadline (use `/expand-cancel` if one wedges). The editor preview before "Run now" is the review step — please use it.

## License

MIT
