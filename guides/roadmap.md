---
title: Roadmap: shipped, next and going away
short: Roadmap
description: What works today, what comes with the next release, and what version 3 removes.
group: Project
order: 41
---
## Shipped

| What | Where |
|---|---|
| The current class names and the Persimmon theme | [Class reference](../classes.html) |
| Components without JavaScript | [Component page](../examples/components.html) |
| Build with a command, Vite or PostCSS | [Production build](production.html) |
| Move from old names, Tailwind or Bootstrap | [Migration](migration.html) |
| Playground with share links | [Playground](../playground.html) |
| Search by name, old name or CSS | [Class reference](../classes.html) |
| VS Code extension | [Marketplace](https://marketplace.visualstudio.com/items?itemName=SantyCSS.santycss-intellisense) |
| Figma plugin | [How to install it](../docs.html#figma-plugin) |
| Starters for eight setups | [Guides](index.html) |
| AI benchmark | [Results](ai-benchmark.html) |

## In the next release

Finished and tested, and not on npm yet. They come with the release after 2.13.1.

| What | Use |
|---|---|
| `npx santycss validate` | Find class names that don't exist |
| `npx santycss lookup` | See the CSS behind a class |
| `npx santycss mcp` | Let AI tools look classes up |
| `santycss/eslint` | The same check in your editor |

## Going away in version 3

These keep working in every 2.x release.

| What | Use instead |
|---|---|
| Names from before 2.10, such as `make-flex` | `npx santycss migrate src/ --write` |
| Classic components, such as `make-button style-primary` | `button button-primary` |

The [stability promise](https://github.com/sdlabs-sd/santyCSS/blob/main/STABILITY.md) says what can and can't change in a release.

## Ideas

Tell us what you need in the [feedback form](../index.html#feedback) or in a [GitHub issue](https://github.com/sdlabs-sd/santyCSS/issues).
