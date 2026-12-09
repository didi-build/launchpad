# Component gallery

Every Launchpad-derived repo includes a **component gallery**: a page at `/gallery`, beside the project's landing page at `/`, that renders each registered component with its variants and props. Use it while implementing UI from approved specs and while reviewing PRs.

## Who edits what

| Role          | `design/` (spec files under `design/<area>/<feature>/`) | `components/` (gallery implementations)                                                     |
| ------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| **Designer**  | Create and update specs (Diadem approves them).         | Build or update gallery components from the spec after Diadem approves it.                  |
| **Developer** | No edits                                                | Yes, only for non-design changes: props or tiny non-design wiring fixes                     |
| **QA**        | Read specs                                              | Verify gallery components match the approved spec (no second Diadem approval on components) |

The **`design/` tree is designer-only.** Developers wire components from the gallery into `src/` (or your app tree) and do not change specs.

For Linear status names and handoffs (design ticket, developer counterpart, Diadem approval, QA), see [Design ticket flow](./design-workflow.md).

## Directories

| Path                       | Purpose                                                                                 |
| -------------------------- | --------------------------------------------------------------------------------------- |
| `design/<area>/<feature>/` | Design specs (`spec.md` per feature); index in [design/README.md](../design/README.md)  |
| `components/`              | Gallery components and `*.gallery.ts` metadata (variants, props, spec link)             |
| `screens/<feature>/`       | Screen entries, `<screen>.screen.tsx`, found by path (Foreman's ADR 0120)               |
| `gallery/`                 | Gallery app at `/gallery` (`gallery/index.html`, registry, layout, styles); not the app |

Gallery metadata may import spec markdown at build time for display; specs remain designer-only at edit time.

## Add a component

1. Add an approved spec at `design/<area>/<feature>/spec.md` and list it in `design/README.md`.
2. Implement the component under `components/<name>/`.
3. Add `<name>.gallery.ts` exporting a `GalleryEntry` (see `components/example-button/example-button.gallery.ts`).
4. Register it in `gallery/registry.ts`.
5. Run `npm run build` and open `/gallery/` locally with `npm run dev:gallery`.

An entry's `specPath` and `specMarkdown` are optional (Foreman's ADR 0120 section 4): a component approved as part of a screen has no spec. Only entries with a spec are in CI's gallery bundle.

## Add a screen (Foreman's ADR 0120)

A screen is a whole page put together from the project's components and filled with realistic sample content. Each screen entry is one file, `screens/<feature>/<screen>.screen.tsx`, that exports `screen`, a `ScreenEntry` (`gallery/lib/types.ts`): its id `<feature>/<screen>` (the folder and the file's name), a title, the screen component and its sample props. See the sample, `screens/example/welcome.screen.tsx`.

The gallery finds screen entries by their path with Vite's glob import (`gallery/screens.ts`), so nobody edits a registry: every `screens/<feature>/<screen>.screen.tsx` and, while exploring, every `design/<area>/<feature>/options/<name>/screens/<screen>.screen.tsx`. A screen keeps its id when it moves from its option folder to `screens/<feature>/`. The gallery shows each screen after the components, at phone width, with a link that opens it alone (`/gallery?screen=<file>`). A screen file that exports no `screen` fails the gallery build.

## Local development

```bash
npm install
npm run dev:gallery   # Vite dev server: the landing page at /, the gallery at /gallery/
npm run build         # Production asset build into dist/site (also runs in npm run check)
```

Pull requests get no hosted preview (Foreman's D-446). CI's `preview-check` job builds the site on CI's own machine, serves it on 127.0.0.1 and checks that the gallery loads and serves the head commit; see the [deploy runbook](./runbooks/deploy.md).

## Screenshots for Foreman's design pick and visual check

On each pull request, the Screenshots workflow (`.github/workflows/screenshots.yml`) renders three bundles in one job, in Playwright's container image pinned by digest (Foreman's ADR 0120 and D-540, so the same commit always draws the same pixels), and uploads each as an artifact Foreman reads by commit: the gallery (every variant of each entry that links a spec, in the gallery's render mode, `gallery/shot-mode.ts`), the design options the pull request changes (`design/<area>/<feature>/options/<name>/index.html`), and every option folder at the head. Foreman shows the options to you as the design pick, and compares the built components with the option you picked (its D-242, D-281). An option page may load only files inside its own folder. An option folder with screens under its `screens/` and no `index.html` is left out of these two bundles, since the screens bundle draws it; a folder with neither fails the job (Foreman's D-545).

Right after the gallery, before the options, the same job renders every screen entry alone at phone width (375 px wide, the whole page, light mode, scale 1), with the clock frozen at 2026-06-17T09:41:00Z and seeded randomness so a screen that shows today's date or random sample values draws the same every time, and uploads them as `foreman-screenshots-screens` (manifest version 2, Foreman's ADR 0120 slice 2 and D-541). They go first because Foreman reads the option screens in this bundle and the option pages only when an item has none (Foreman's D-543 and D-545). A screen that fails to render holds back no other bundle, but the job still fails. The determinism jobs check the screens too, which is why the sample screen `screens/example/welcome.screen.tsx` stays until the project has screens of its own.

The render step is Foreman's own, copied here at Foreman's paths so it stays the same code: `scripts/render-screenshots.ts`, `scripts/lib/screenshot-bundle.ts`, `src/core/screenshot-manifest.ts` (the manifest Foreman reads), `src/core/visual-diff.ts` (its types), `src/adapters/screenshots/png.ts`, and `scripts/compare-renders.ts`, which the workflow's determinism jobs use to check that renders match pixel for pixel. Change them only by copying Foreman's newer versions (Foreman's D-500); Foreman does not read screenshots from a pull request that changes them.

See [ADR 0004](./decisions/0004-component-gallery.md) for hosting choices and [ADR 0007](./decisions/0007-worker-backend-and-staging-build.md) for the landing page and the Worker beside the gallery. [ADR 0005](./decisions/0005-preview-worker-isolation.md) (preview Worker isolation) is superseded.
