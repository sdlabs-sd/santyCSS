---
title: Use SantyCSS with AI coding tools
short: AI coding tools
description: Give your assistant the reference file, let it look classes up, and check what it writes.
group: AI
order: 30
---
Models don't know SantyCSS well from memory. In our [benchmark](ai-benchmark.html), about two thirds of the class names they wrote without help were real. With the reference file it was about 99%, and after one round of validator messages it was 100%. So do two things: give the model the reference, and check the result.

## 1. Give it the reference

In a chat, attach [santycss.context.md](../santycss.context.md). In a project, paste this into `CLAUDE.md`, `AGENTS.md` or your editor's rules file:

```md
## Styling
This project uses SantyCSS (santy-next.css). Classes read property-[modifier]-value
with literal pixels: padding-24, display-flex, md:grid-columns-3, on-hover:shadow-lg.
- Read https://santycss.com/santycss.context.md before writing markup.
- Never use names from before 2.10: make-*, add-*, set-*, round-corners-*.
- Look a class up instead of guessing: npx santycss lookup <name or CSS>
- Before you finish, run npx santycss validate src/ and fix what it reports.
```

[llms-full.txt](../llms-full.txt) lists every class, for tools that can take a large file.

## 2. Check what it writes

These commands ship in the release after 2.13.1.

```bash
npx santycss validate src/
```

It lists class names that don't exist and suggests the real one, for example `flex-equal` for `flex-1`. It is a plain lookup against the framework, with no model involved. It exits with an error, so it works in CI as well.

With ESLint:

```js
import santycss from 'santycss/eslint';

export default [santycss.configs.recommended];
```

## 3. Connect the MCP server

For tools that support MCP, the assistant can then look up and check classes itself:

```json
{ "mcpServers": { "santycss": { "command": "npx", "args": ["-y", "santycss", "mcp"] } } }
```

It runs on your computer, reads no project files and makes no network calls. The [documentation](../docs.html#ai-tools) lists its tools.

## What checking can't tell you

A real class can still be the wrong one. The validator knows that `padding-24` exists, but not that you asked for 32. Look at the page.
