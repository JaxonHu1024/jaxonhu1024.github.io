# Jaxon Hu · Midnight Studio

[简体中文](README_zh.md) · [Visit the website](https://jaxonhu1024.github.io/)

I build AI agents and multimodal systems. This is the source of my bilingual portfolio. The rainy workstation and the screens in Work are concept illustrations.

## Local development

Use the Node.js version in `.node-version` (at least 22.13) and npm.

```sh
npm ci
npx playwright install --only-shell chromium webkit
npm run dev
```

React and TypeScript render the site through Vinext. The English and Chinese text is in the initial HTML. The language switch remembers `jaxon.lang` locally. The menu also offers a motion toggle. The rain layer and pointer parallax stop off screen, in a background tab or with reduced motion enabled.

The four primary anchors are `#home`, `#work`, `#about` and `#contact`. The two publications are inside About. Edit `app/page.tsx` for content and `app/profile.ts` for shared public links. Use `public/assets/` for optimized artwork. Only publish material intended to be public.

## Verification and release

| Command | Purpose |
| --- | --- |
| `npm run typecheck` and `npm run lint` | Check source and types. |
| `npm test` | Build, test navigation and motion, then verify server-rendered content and CI contracts. |
| `npm run export:github-pages` | Build and export `index.html`, `404.html`, notices and static assets into `github-pages-dist/`. |
| `npm run test:export` | Verify metadata, asset presence, preload semantics and size limits. |
| `npm run test:browser` | Run Playwright on a fresh local export, including slow loads and no-script behavior. |
| `npm run verify` | Run the complete release gate in order. |

Use `STUDIO_SCREENSHOTS=output/playwright/studio-v2 npm run verify` to save the viewport captures. `AGENTS.md` defines the exact viewport and performance requirements. See [design QA](design-qa.md) for the release review.

GitHub Actions validates pull requests. A successful push build on `main` deploys the static artifact to GitHub Pages. The generated directories are ignored. No application server, database or external font service is required at runtime.
