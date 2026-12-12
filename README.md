# Jaxon Hu — Flight Atlas

**English** · [简体中文](./README_zh.md)

> I build AI systems. Let me show you where I’ve been.

Source for [jaxonhu1024.github.io](https://jaxonhu1024.github.io) — a single-page,
personal portfolio with an interactive flight globe. The site is server-rendered, exported to a
fully static bundle, and deployed to GitHub Pages by CI. Build artifacts are
never committed; the privacy-safe travel aggregate is intentionally tracked so
the same reviewed data ships from every clean checkout.

## Tech stack

| Layer        | Choice                                              |
| ------------ | --------------------------------------------------- |
| UI           | React 19 + TypeScript                               |
| Framework    | Next.js 16 App Router, compiled through **vinext**  |
| Build        | Vite 8 on the Cloudflare Workers runtime (Wrangler) |
| Styling      | Tailwind CSS 4 + hand-authored component CSS        |
| Type         | Oxanium Variable · Geist Variable · IBM Plex Mono   |
| Deploy       | Static export → GitHub Actions → GitHub Pages       |

## Highlights

- **Flight atlas.** Drag the globe or use the arrow keys. **Open map** switches
  to a relief map with the same route selected. Use + and − to zoom, Home to
  reset the camera and Escape to return to the globe. The airport and route
  totals link to the detailed filters. A poster remains visible without scripts.
- **Static by default.** The page is server-rendered through a Cloudflare Worker
  entry, then exported to plain HTML — content needs no client JavaScript to read.
- **Accessible motion.** Ambient hero and research animations pause off-screen via
  `IntersectionObserver` and fully disable under `prefers-reduced-motion`.
- **Cancellable scrolling.** In-page navigation uses a smooth scroll that any user
  input (wheel / touch / key) instantly cancels, with active-section tracking.
- **Considered a11y.** Skip link, focusable landmark sections, and ARIA labelling
  throughout.
- **Static release metadata.** Canonical, Open Graph, Twitter Card, robots, and
  sitemap output are deterministic for the GitHub Pages origin.
- **Travel map.** Open `#travel` to explore flights by region, airport or route.
  The school links highlight Nanjing and Singapore. The static map and mobile menu
  stay available while scripts load. Only aggregate flight data ships with the site.

## Prerequisites

- Node.js `>=22.13.0`

## Local development

```bash
npm ci
npm run dev
```

Open <http://localhost:3000>.

## npm scripts

| Script                          | Purpose                                                       |
| ------------------------------- | ------------------------------------------------------------- |
| `npm run dev`                   | Start the local dev server at `http://localhost:3000`.        |
| `npm run build`                 | Produce a production build.                                   |
| `npm run start`                 | Serve the production build locally.                           |
| `npm run typecheck`             | Run the repository-wide TypeScript contract.                  |
| `npm run lint`                  | Run ESLint across the source.                                 |
| `npm test`                      | Build, then run source, SSR, navigation, and motion tests.    |
| `npm run export:github-pages`   | Build and export the static Pages bundle to `github-pages-dist/`. |
| `npm run test:export`           | Check the exported bundle's integrity.                        |
| `npm run test:browser`          | Run browser, eight-viewport, and Web Vitals release checks.   |
| `npm run test:travel`           | Validate Flighty parsing, privacy, and deterministic output.  |
| `npm run travel:sync -- <csv>`  | Refresh the checked-in travel aggregate from a Flighty CSV.   |
| `npm run optimize:svg`          | Re-run deterministic SVGO compression for organization marks. |
| `npm run verify`                | Full gate: typecheck → lint → tests → export → browser checks. |

## Verification

```bash
npm run verify
```

This runs TypeScript and lint checks, a production build, server-rendered HTML
checks, a static GitHub Pages export, eight exact viewport checks, and mobile
Core Web Vitals validation. To create only the deployable artifact:

```bash
npm run export:github-pages
```

## Refreshing the travel map

Flighty exports may contain exact dates, booking references, seats, gates, and
stable identifiers. Keep the raw file outside public source and refresh only the
privacy-safe aggregate:

```bash
npm run travel:sync -- /path/to/FlightyExport.csv
npm run verify
```

The importer sorts each pair of IATA codes. Repeated flights and return flights
share one route and one line in each view. Different airports in the same city
remain separate. The importer writes the minimal public projection to `app/data/travel.generated.json`. That
projection contains only airport/country/corridor counts, airport display
coordinates and visit counts, plus corridor counts/directionality. Flights dated after the sync date are
excluded, and ordinary builds never read the private CSV. Airport metadata comes
from the public-domain [OurAirports data set](https://ourairports.com/data/), and
the solid base map is derived from public-domain [Natural Earth data](https://www.naturalearthdata.com/).
See [`data/private/README.md`](./data/private/README.md) for the local update flow.

The relief layer is local. To rebuild it, use Mapzen Terrarium tiles at zoom 5
with columns 16–31 and rows 8–22, saved as `<column>-<row>.png`. Run
`node scripts/build-atlas-relief.mjs <tile-directory> public/assets/atlas-relief.webp`
with `sharp` installed. The texture covers 0°–180° E and 66° N–54° S.
The contours are stylized. The aircraft animation illustrates a connection
between airports and does not represent a recorded track or live flight.

## Deployment

Every push to `main` runs [`.github/workflows/deploy-pages.yml`](./.github/workflows/deploy-pages.yml). The workflow:

1. installs the locked dependencies (`npm ci`);
2. runs the full verification suite (`npm run verify`);
3. uploads `github-pages-dist/` as a Pages artifact;
4. deploys it to the `github-pages` environment.

## Project structure

```
app/                  Page source, React components, and styling
├─ components/        Navigation, flight atlas, travel map and research visuals
├─ data/              Privacy-safe generated travel aggregate
├─ lib/               Globe projection, flight data, scrolling and motion
├─ layout.tsx         Root layout + static release metadata
├─ page.tsx           Single-page portfolio content
└─ globals.css        Dark signal design system
public/               Source-controlled images and metadata assets
data/private/          Gitignored raw travel-import staging area
scripts/              Deterministic static-export tooling
tests/                Rendered-output and export-integrity tests
worker/               vinext / Cloudflare Worker build entry point
.github/workflows/    Automated GitHub Pages deployment
```
