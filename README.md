# pi-expand

`/expand <rough idea>` for the pi coding agent. It runs up to four research subagents in parallel (codebase scout, web researcher, spec critic, UI/UX designer), merges their findings into one coding prompt, and lets you edit that prompt before sending it.

## Install

1. Install the subagents package this depends on:

   ```sh
   pi install npm:@tintinweb/pi-subagents
   ```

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
