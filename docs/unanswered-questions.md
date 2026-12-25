# Questions the chat can't answer

When the home page chat has no answer for a typed question, the site can save the question to a private Google Sheet. It is off, and visitors see no notice, while `chat.unansweredUrl` in [content/site.ts](../content/site.ts) is empty.

## What is saved

- The date and the question. Email addresses, links and phone numbers are taken out in the visitor's browser first ([lib/chat/unanswered.ts](../lib/chat/unanswered.ts)).
- Not saved: questions the chat answered, messages that suggest the visitor may hurt themselves (they get the care reply), names, IP addresses, cookies, location or the time of day. Google handles the connection, so Google sees the visitor's IP address. The sheet does not.
- The script keeps at most 300 characters a question and 200 questions a day. Its address is public, so anyone could send it junk.

## Setup

1. Make a new Google Sheet, then open **Extensions > Apps Script**.
2. Replace what is there with [unanswered-questions.gs](unanswered-questions.gs) and save.
3. Pick `setup` in the toolbar, press **Run**, and allow access. It can only reach this one sheet. Google may warn that the app is unverified, because it is your own.
4. **Deploy > New deployment > Web app**. Execute as **Me**, access **Anyone**. Deploy and copy the web app URL ending in `/exec`.
5. Put that URL in `chat.unansweredUrl`.

After changing the script, use **Deploy > Manage deployments > Edit > New version** so the URL stays the same.

To stop saving, empty `chat.unansweredUrl`. To stop at once, archive the deployment.
