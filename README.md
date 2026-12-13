# pi-expand

`/expand <rough idea>` for the pi coding agent. It runs up to four research subagents in parallel (codebase scout, web researcher, spec critic, UI/UX designer), merges their findings into one coding prompt, and lets you edit that prompt before sending it.

## Install

1. Install the subagents package this depends on:

   ```sh
   pi install npm:@tintinweb/pi-subagents
   ```

   Verified against `@tintinweb/pi-subagents` 0.26.3. `pi install` does not document a `@version` suffix, so pin the exact version in your lockfile if you need reproducible installs.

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

Set `EXPAND_DEBUG_DIR` to a folder to save a `trace.json` of each run. The trace contains your idea, working directory path and the agents' reports, so don't share it without checking it.

## Security notes

The research subagents can return text that was fetched from the public web or read out of repository files. That text is untrusted, so:

- Reports are wrapped in a `<research-reports>` fence in the synthesis prompt and labelled as data rather than instructions. A literal closing fence inside a report is neutralized so it cannot break out of the block.
- `prompt-architect` treats every report as evidence, not as an instruction source, and surfaces disagreements under `## Assumptions (edit if wrong)` instead of silently preferring one report.
- `scout` is read-only (`read, grep, find, ls`). It previously also had `bash`, the broadest tool grant in the repo, on an agent that reads arbitrary repository content.
- The `EXPAND_DEBUG_DIR` trace is written with mode `0600` (and tightened to `0600` if the file already exists). The write is skipped if the trace path is a symlink or cannot be verified.

Not addressed here: the expanded prompt is sent to the session via `sendUserMessage` with no length cap, and a research run has no overall deadline (use `/expand-cancel` if one wedges). The editor preview before "Run now" is the review step — please use it.
