---
title: AI benchmark: can models write SantyCSS?
short: AI benchmark
description: 60 tasks, three models, and SantyCSS and Tailwind under the same checks. Method, results, failures and how to run it.
group: AI
order: 32
---
## Results

{{bench:setup}}

- **Without a reference, models don't know SantyCSS.** Between 64% and 74% of the class names were real. The rest were sensible guesses, such as `font-size-18` for `text-size-18`.
- **With the reference file, 98.5% to 99.0% were real.** That is around our 99% target, and one model was below it.
- **After one round of validator messages, every class was valid and every task passed.**
- **Tailwind needed no help.** All three models wrote it from memory without a mistake. That is a real advantage of a framework that models have seen many times.

## What went wrong

With the reference, all three models failed the same two tasks, and one failed a third:

- **Fill the remaining space.** They wrote `flex-1`. The SantyCSS name is `flex-equal`.
- **One line with an ellipsis.** They wrote `white-space-nowrap` and `text-overflow-ellipsis`. The names are `text-nowrap` and `text-ellipsis`, or `text-truncate` for the whole effect.
- **A 200px column next to a flexible one.** One model wrote `grid-template-columns-[200px_1fr]` for `grid-columns-[200px_1fr]`.

None of these names was in the reference file. We added them after the run, and the table shows the results from before that.

## Tasks passed by kind

Out of 12 for numbers, 10 for layout, 10 for responsive, 8 for states, 6 for dark mode and 14 for pieces of interface.

{{bench:groups}}

## How it works

1. Each model got 60 short tasks, such as "a grid with one column on phones and three on desktop", and answered with HTML. All 60 were answered in one session.
2. The answers were built with each framework's own build step and opened in Chromium.
3. A script compared the computed styles with 216 checks: sizes, colours, columns at three widths, hover, focus, dark mode, labels and roles. No model judged another.
4. A class counts as valid when the framework produces CSS for it.
5. For the correction round, each model got the output of the SantyCSS validator and could change its answers once.

The tasks and checks were written before any model saw them, and are the same for both frameworks. We fixed one mistake in the scoring script after the first look: the mouse stayed over the page between tasks, which failed hover checks for both frameworks.

## Limits

- **One run per setup**, so a point or two of difference means little.
- **We wrote the tasks**, and we make SantyCSS. They are small, and most have one right answer. Full pages would be harder.
- **One family of models**: the Claude Haiku, Sonnet and Opus versions available in December 2026. Others may differ.
- **The correction round had help.** We improved the validator's suggestions after seeing the first answers, so that it recognises names written as raw CSS.
- **Tailwind had no correction round**, because it had nothing to correct.
- **We didn't record exact token counts.** The length of the HTML is a stand-in.

## Run it yourself

The tasks, every answer and the scores are in the [bench folder](https://github.com/sdlabs-sd/santyCSS/tree/main/bench).

```bash
git clone https://github.com/sdlabs-sd/santyCSS && cd santyCSS
npm install --no-save playwright tailwindcss@4 lightningcss
npx playwright install chromium
node bench/score.js --failures
```

To test another model, give it `bench/instructions.md` and the output of `node bench/tasks.js`, and save its answers as `bench/answers/<model>.<setup>.json`.
