# jarrodtran.com

Jarrod Tran’s personal site serves two readers: people who read Worth Mulling, his Substack, and people deciding whether to hire him. The home page is a chat called ChatJT, after his initials and nickname: visitors ask Jarrod a question and get an answer written ahead of time. It opens with what Jarrod does and Worth Mulling, one answered question, and three guided tours for different readers. Below it come four numbers, the career line, and every question by topic. Once an essay is published, the Writing section joins the home page right under the chat.

Case studies, the résumé, the library and the essays each have their own page. Every page closes with the same invitation and email address. /writing/ is the full essay archive.

The answers live in `content/answers.ts`. Every fact in them comes from the résumé, `content/site.ts`, or something Jarrod said himself. When the chat has no answer it says so, in words that fit the subject where it can, and offers an email or the closest answers. It never guesses, and it is not an AI model.

Use one public narrative. Keep the prose personal and specific. Work examples should explain the decision Jarrod owned, how he made it, and what happened. Keep employers, dates, and official titles factual. The current role is Lead, AI Enablement & Factory Strategy. Use the official title as written and avoid factory and heavy operational framing elsewhere in visitor copy.

## Publishing

The homepage reads the Substack feed when the static site builds. A daily scheduled deploy picks up new essays automatically. For an immediate refresh, run the GitHub Pages deployment workflow. The homepage shows the three newest posts, with an All essays link once there are more. /writing/ lists every post, stays noindex until the first one, and joins the sitemap after that. When the feed is empty or fails to load, visitors see the same coming-soon line and can subscribe. The build tries the live feed first, with one retry, then falls back to the committed snapshot at content/writing-feed.xml. After publishing, run `pnpm sync:writing` to refresh that snapshot and commit it, so the site still shows your essays if Substack blocks the GitHub Actions request. The deploy log prints a `::warning::` when the live feed failed, and the build fails if the feed has posts but the homepage lists none.

The résumé is in the nav and the contact block. Each figure used in the case studies and the chat must appear in the committed résumé or have a recorded source in the metric ledger. The current PDF SHA-256 is `3cb94678e957856b41007ee7afc1e2667b0ece689503085016ca0cc9bfab1a1e`. Update the PDF, this hash, and its test assertion together.

## Design

Black base, white effects, and one color, sky blue. Black is the default for everyone and light is a switch in the header. One typeface, Geist. Colors come from the tokens in `app/globals.css` and `app/ask.css`. Keep controls reachable by keyboard and touch, including at narrow widths and doubled text size. The four case-study URLs, /work/ and the /writing/ archive remain part of the public site.
