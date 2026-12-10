# Stability promise

SantyCSS follows [semantic versioning](https://semver.org) for class names, not only for the JavaScript API.

## What we promise

- **A class name that shipped in a release keeps working until the next major version.** That covers every CSS file in `dist/`: `santy-next.css`, `santy.css`, `santy-start.css`, `santy-core.css`, `santy-ui.css`, `santy.min.css` and the split files.
- **Renames happen only in a major version** (v3, v4, …). Never in a minor or patch release.
- **When a name is renamed, the old one stays as a deprecated alias** with byte-identical CSS until the next major. The 1,632 aliases from the v2.10 naming change are listed in [`dist/santy-renames.json`](dist/santy-renames.json). `npx santycss migrate` rewrites them for you.
- **Removals happen only in a major version**, and are announced in the changelog's "Deprecated" section at least one minor release before.

## What can change in a minor or patch release

- **New classes, files, options and components.**
- **Bug fixes to a class's CSS** when it doesn't do what its name says, such as a wrong colour value or a missing vendor prefix. The changelog lists them under "Fixed".
- **Default design values that aren't part of a class name**, such as theme variables, only when a fix needs it. Pin a version if you need pixel-identical output.
- **Which file the docs recommend.** No file is removed because of it.

## How it's enforced

`test/baseline/classes-v2.json.gz` records every class name each `dist/` CSS file has shipped in a v2 release. `npm test`, which runs in CI on every push and before every npm publish, fails if any of those names is missing from the build. It prints the file and the names.

- `npm run baseline` records the names of a new release. It only ever adds names, so a removal can't be recorded by accident.
- The baseline is per major version. When `package.json` moves to 3.0.0, `npm run baseline` starts `classes-v3.json.gz` and the v2 list stops applying.
- Each deprecated alias, and the name it points to, must also still exist.

## Deprecated now, removed in v3

- The 1,632 pre-v2.10 names in `dist/santy-renames.json`, such as `add-padding-16` → `padding-16`.
- The classic component starters (`make-button style-primary`), replaced by the component layer (`button button-primary`). Run `npx santycss migrate --components` to move over.

When v3 is planned, its changelog will list each removal, and `npx santycss migrate` will handle all of them.
