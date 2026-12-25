# jarrodtran.com

Personal site for [Jarrod Tran](https://jarrodtran.com) and his publication, Worth Mulling. Built with Next.js 16 (App Router), TypeScript, and Tailwind CSS v4. Statically exported to GitHub Pages.

## Customize

[POSITIONING.md](POSITIONING.md) describes the site's editorial direction and the rules for factual claims.

- [content/site.ts](content/site.ts) holds the introduction, biography, case studies, contact details, résumé link, and Substack URL.
- [app/globals.css](app/globals.css) and [lib/palette.ts](lib/palette.ts) define the type scale, spacing, and shared colors.
- Publish essays on Substack, then follow Publishing below.

## Library

The bookshelf lives at `/library/`, with a one-row teaser at the bottom of the homepage. By default it is shelved like a bookstore: one labeled section per category, in the order of `categories` in the data file, then by the first author's surname. Corporate or single-name authors set `authorSort` (for example `"harvard business review"`) to file under the first word. The page opens on one long 3D shelf, modeled on virtual-library.app: spines tinted from each cover's color, books turned more toward the ends so their covers show, a bookend at each category, and a card on hover. Drag, swipe, or Tab along it. It also has search, category pills (a dropdown on phones), sort (title, author, recently added), and a cover grid view. The homepage teaser is a short static shelf of the newest books, with no script. Every book opens a detail panel at `/library/#book-<slug>`; the homepage covers link straight to those.

To show what you are reading now, put the book's slug in `reading` in `content/library.json` (for example `["zero-to-one"]`). The home page, the library page and the book's panel then say "Currently reading". An empty list hides it. The book has to be in the library first.

Books are in [content/library.json](content/library.json). Covers are JPEGs in `public/library/covers/`, served from this site. The script asks Open Library and Apple Books for every cover they have, measures each one, and keeps the sharpest book-shaped one: square audiobook art and thumbnails under 400px tall are passed over, and a plain white margin is trimmed. Saved covers are resized to 500px tall so each weighs about the same. Each book records its source in `coverRef`, so `pnpm add:book --fill --force` rebuilds the same images. `year` is the first-published year (checked by hand; Open Library often gives a reprint year, so correct it in the file) and `olKey` links the panel to Open Library. `color` comes from `pnpm library:colors`. The shelf spines load a small WebP of each cover from `public/library/covers/spine/`, made by `pnpm library:thumbs`.

Add a book any of these ways, then commit and push (the issue form does that for you):

- **Command line:** `pnpm add:book "Poor Charlie's Almanack"` or `pnpm add:book 9781953953575`. It shows matches to pick from, asks for a category, saves the cover, and appends the entry. Add `--author "Munger"` to narrow the search, `--category "Investing & Finance"` and `--yes` to skip prompts. It refuses duplicates and titles with banned phrases, and turns dashes into colons.
- **From your phone:** open a new issue with the **Add a book** form. The `add-book` workflow runs the same script and opens a pull request that merges once checks pass. It needs the one-time setup at the top of [`.github/workflows/add-book.yml`](.github/workflows/add-book.yml) (a `LIBRARY_BOT_TOKEN` secret and auto-merge enabled).
- **From a shelf photo:** give Claude Code the photo and ask it to add the new books. It reads the spines and runs `pnpm add:book` for each.
- **By hand:** append `{ "slug", "title", "author", "category", "added" }` to `books` in `content/library.json`, then run `pnpm add:book --fill --meta` (cover, spine thumbnail, year, Open Library link) and `pnpm library:colors` (spine color).

Fixing covers: books with no cover show a typeset tile. `pnpm add:book --check` lists covers that are missing, square or small, without going online, and `pnpm add:book --fill --upgrade` replaces them where a better one exists. The **Refresh book covers** workflow ([`.github/workflows/library-covers.yml`](.github/workflows/library-covers.yml)) runs that upgrade on GitHub monthly or by hand and opens a pull request to review. To swap a wrong edition:

- `pnpm add:book --fill <slug> --source apple --force` tries Apple Books instead of Open Library.
- `pnpm add:book --fill <slug> --cover-id <id>` uses an exact Open Library cover (the number in its image URL).
- `pnpm add:book --fill <slug> --cover-url <https://...jpg>` uses any image, such as a publisher's cover. A typed cover is used even when it fails the size check.

Then run `pnpm library:colors --force` and `pnpm library:thumbs --force` so the spine matches. `"noCover": true` keeps a text tile and stops `--fill` from retrying. Categories are the `categories` list in the same file; keep the issue form's dropdown in step.

## Questions the chat can't answer

They can be saved to a private Google Sheet. [docs/unanswered-questions.md](docs/unanswered-questions.md) has what is stored and how to set it up.

## Publishing

1. Publish on Substack.
2. Run `pnpm sync:writing` and commit the refreshed `content/writing-feed.xml`. GitHub Actions can get HTTP 403 from Substack, so the build tries the live feed first (one retry), then this snapshot.
3. Daily scheduled deploys pick up new essays automatically. Push, or run the GitHub Pages deployment workflow, for an immediate refresh.

A failed live fetch in Actions prints a `::warning::` in the deploy log. The build fails if the feed has posts but the homepage lists none. Until the first essay exists, a loaded-empty and a failed feed both show the same coming-soon line. `WRITING_FEED_PATH` still points a build at a fixture file and overrides both.

Every figure on the site must also appear in the résumé source. Add numbers to the résumé first; `pnpm test` fails otherwise.

After copy edits: `pnpm test` (copy contract, number ledger, rendered sections), `pnpm check`, `pnpm lint`, `pnpm build`. The copy contract fails when a five-word phrase appears in more than one string, unless the phrase carries a figure.

## Local development

```bash
pnpm install
pnpm dev
```

Useful scripts: `pnpm check` (TypeScript), `pnpm lint`, `pnpm test`, `pnpm test:tap` (390px tap targets against `out/`), `pnpm build` (writes static files to `out/`), `pnpm format`, `pnpm lhci` (Lighthouse CI against `out/` - see below).

After a build:

- `pnpm a11y` runs axe on `out/` in Playwright Chromium at desktop and phone widths, in light and dark. Install the browser with `npx playwright install --with-deps chromium`. It also fails when:
  - an icon is squeezed or text overflows its control at 320px
  - the header clips its controls at 200% text
  - the page title is over 60 characters
  - a reveal animation hides content, or runs under reduced motion
  - a phone menu button comes back, or a primary link is hidden at phone width
  - the phone header sticks, or its last link is unreachable on a short viewport
  - at 320x256 with 200% text the header grows past 184px, or Contact sits outside the panel
  - the copy-email button does not announce success or failure
- `pnpm size` prints the JS and HTML bytes the home page loads, raw and gzip, and fails when the JS is over 150 kB gzip. Raise the budget in `scripts/js-size.mjs` only on purpose.
- `pnpm weight` loads every built page in Chromium at phone and desktop widths, without scrolling, and prints a table of the kB each page downloads by type (HTML, CSS, JS, fonts, images, other). Text is gzipped, images and fonts are raw. Pass `--json <file>` for per-request detail. It reports and does not fail.

## CI and deploy

- [`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs `pnpm verify` on every pull request, then runs the additional path-prefixed build checks.
- [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) runs `pnpm verify` on every push to `main` and on a daily schedule, then publishes `out/` to GitHub Pages. A failing check blocks the deploy. The shared command runs the production dependency audit, lint, type checks, tests, static build, export checks, browser accessibility, and size budget. It builds with an empty `BASE_PATH` so assets stay `/_next/...` at `https://jarrodtran.com`. Pull requests do not deploy a preview.
- [`.github/workflows/lighthouse.yml`](.github/workflows/lighthouse.yml) builds the static export and runs [Lighthouse CI](https://github.com/GoogleChrome/lighthouse-ci) against `out/` on pull requests and `main`. Config lives in [`.lighthouserc.cjs`](.lighthouserc.cjs). Reports upload as the `lighthouse-results` workflow artifact.

### Lighthouse locally

```bash
pnpm build
pnpm lhci
```

That runs `@lhci/cli` against the same URLs and thresholds as CI (home + two case-study pages). Accessibility and SEO category floors fail the run; performance and best-practices are warn-only so Chrome-on-CI noise does not block merges.

## Analytics

Visitor analytics are **on hold**. Options and the no-paid-Plausible rule are in [`docs/analytics.md`](docs/analytics.md). Do not add tracking scripts until an explicit product choice.

## Domain status

**This repo is live at [jarrodtran.com](https://jarrodtran.com).** The 2026-10-16 cutover moved the custom domain off [`jarrodtran/Jobhuntsite`](https://github.com/jarrodtran/Jobhuntsite).

- Production deploy leaves `BASE_PATH` empty (or omits it). The export is a root site (`/_next/`, `/icon.png`). `tests/base-path.test.ts` fails if the deploy build sets `BASE_PATH=/Personal-Website`.
- `BASE_PATH=/Personal-Website` in pull-request CI is a prefixed-build check only. It is not a live preview. Do not copy that prefix into `deploy.yml`.
- `next.config.ts` reads `BASE_PATH` through `normalizeBasePath`. Do not hardcode the repo name.
- `/work/` lists the case studies, which stay at `/work/[slug]/`, and `/writing/` is the essay archive. Old home anchors such as `/#work` go to the page that replaced them (`components/old-anchors.tsx`).
- The home page before the chat is kept on the `backup/pre-ask-jarrod` branch.
- Do not edit DNS, the custom domain, or GitHub Pages settings from an agent PR.
