# jarrodtran.com

Jarrod Tran’s personal site serves two readers: people who read Worth Mulling, his Substack, and people deciding whether to hire him. The homepage leads with the person and the writing: the hero opens with what Jarrod does, introduces Worth Mulling, then come the latest essays and About. Until the first essay is published, the Writing section sits below Selected work instead, and it returns to the top on the first build that lists a post. Selected work, each case study carrying its headline figure, and three short principles on how he deploys AI follow. Before the first essay the hero leads with Selected work and offers Subscribe second; after it, the hero leads with the latest essay. Below the hero, Subscribe appears once, in the Writing section. About and contact are one section: a short bio, a one-line career path and email. /writing/ is the full essay archive.

Use one public narrative. Keep the prose personal and specific. Work examples should explain the decision Jarrod owned, how he made it, and what happened. Keep employers, dates, and official titles factual. The current role is Lead, AI Enablement & Factory Strategy. Use the official title as written and avoid factory and heavy operational framing elsewhere in visitor copy.

## Publishing

The homepage reads the Substack feed when the static site builds. A daily scheduled deploy picks up new essays automatically. For an immediate refresh, run the GitHub Pages deployment workflow. The homepage shows the three newest posts, with an All essays link once there are more. /writing/ lists every post, stays noindex until the first one, and joins the sitemap after that. When the feed is empty or fails to load, visitors see the same coming-soon line and can subscribe. The build tries the live feed first, with one retry, then falls back to the committed snapshot at content/writing-feed.xml. After publishing, run `pnpm sync:writing` to refresh that snapshot and commit it, so the site still shows your essays if Substack blocks the GitHub Actions request. The deploy log prints a `::warning::` when the live feed failed, and the build fails if the feed has posts but the homepage lists none.

The résumé is in the nav, About, and the footer. Each figure used in the site’s case studies must appear in the committed résumé or have a recorded source in the metric ledger. The current PDF SHA-256 is `9347db13fdeac9767d0d9d4ebb35596c2b8b781914c7c9ea6a25cc730c53ed56`. Update the PDF, this hash, and its test assertion together.

## Design

Keep the monochrome palette, Newsreader and IBM Plex Sans, a label rail beside one readable prose column. Keep controls reachable by keyboard and touch, including at narrow widths and doubled text size. The four case-study URLs, the /writing/ archive, and the legacy /work/ redirect remain part of the public site.
