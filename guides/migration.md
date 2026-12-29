---
title: Move an existing site to SantyCSS
short: Migration
description: Update names from before 2.10, or convert a Tailwind or Bootstrap project, and see each change first.
group: Start
order: 3
---
Commit your work first. Each command shows a preview, and changes files only when you add `--write`.

## From SantyCSS before 2.10

Version 2.10 gave every class the same shape, so `make-flex` became `display-flex` and `add-padding-24` became `padding-24`.

```bash
npx santycss migrate src/ --diff     # see each change
npx santycss migrate src/ --write    # change the files
npx santycss migrate src/ --check    # fail in CI if an old name is left
```

The old names keep working in `santy.css` and `santy-start.css` until version 3. They aren't in `santy-next.css`, so migrate before you switch files.

### Classic components

Buttons, cards and other classic components aren't renamed by default, because their replacements look different:

```bash
npx santycss migrate src/ --components --write
```

Then load `santy-next.css` and look through the site.

## From Tailwind

```bash
npx santycss migrate --from=tailwind src/ --diff
npx santycss migrate --from=tailwind src/ --write
```

It converts `className` expressions, `cn()` and `clsx()` calls and `@apply` as well as plain attributes. Anything it can't convert is left alone and listed. Expect small differences in shadows, colours and line heights.

You can run both while you switch. The [README](https://github.com/sdlabs-sd/santyCSS#moving-from-tailwind) shows how to order the layers.

## From Bootstrap

```bash
npx santycss migrate --from=bootstrap src/ --report
npx santycss migrate --from=bootstrap src/ --write
```

The report shows what has an equivalent and what doesn't. Bootstrap's JavaScript components need rebuilding by hand.

## Undo

The command only edits files, so `git checkout -- src/` brings back the last commit.
