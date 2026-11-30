# Broadway Book Autopilot

This file drives an unattended run through the remaining Broadway Book build steps. Put it at docs/autopilot/AUTOPILOT.md in the repo. Claude Code: read this whole file before doing anything.

## How this run works (these rules override the per-step rules below)

The step prompts below were written to be run one at a time with me present. For this run, follow them with these changes:

1. **Phase 1, grill everything up front (I'm here for this).**
   - First check main for steps that are already built. Two of these steps ("Follow-up: auto-approve AI charts over 75% confidence" and "UI polish pass with Impeccable") were already handed to Claude Code before this run. For each step, look at the code and commit history and classify it as fully built, partly built or not started. Fully built steps get SKIPPED (already built). Partly built steps only get their missing parts. Tell me what you found before the grill.
   - Read every step below. Collect every open decision: each step's "Grill me on these too" list, plus anything you'd otherwise have to assume after looking at the code.
   - Ask me all of them in rounds as clickable multiple-choice questions (AskUserQuestion), recommended option first. Each round, ask every question that doesn't depend on another unanswered one.
   - Look up facts in the code yourself. Only decisions come to me.
   - Save every answer to docs/autopilot/DECISIONS.md, grouped by step.
   - When nothing is left open, show me a short plan of the run (step order, what each step will do) and wait for me to type GO.
   - After GO, never stop to ask me anything again.
2. **Phase 2, build the steps one at a time, in the order listed.** Don't run steps in parallel, and ignore the parallel rule in the step prompts. For each step:
   - Pull the latest main and create the step's branch.
   - Use DECISIONS.md in place of that step's "grill me first, wait for my OK" rule.
   - Build the step and run all tests.
   - If every blocker passes, merge to main and deploy. Then run the live-site check: home page, search, one song chart, stage mode, plus the step's own page.
   - If the live check fails, roll back the deployment, revert the merge, record the step as FAILED in PROGRESS.md with what broke, and move on to the next step (unless a later step depends on it).
   - Smaller issues go in FIX_LATER.md. Don't stop for them.
   - If a decision comes up that DECISIONS.md doesn't cover, don't guess and don't ask. Mark the step BLOCKED in docs/autopilot/PROGRESS.md with the exact question, revert anything half-done on that branch, and move on to the next step that doesn't depend on it.
   - Skip each step's "open a new browser tab" instruction. That happens once, at the end.
   - After each step, append to docs/autopilot/PROGRESS.md: step, status (DONE / FAILED / BLOCKED / SKIPPED), commit hash, what changed, and what I should test.
3. **What you may NOT do without me:**
   - sign up for or apply to any outside service
   - spend money beyond normal hosting
   - run the paid AI reading batch
   - delete data
   - change Dropbox permissions
   - push secrets
   If a step needs one of these, do everything up to that point, then mark it BLOCKED with what I need to do.
4. **Keep usage low.** Read only what each step needs, and keep progress notes short. Before each step, re-read CLAUDE.md, DESIGN.md (once it exists) and DECISIONS.md, not the whole repo.
5. **When the run ends** (all steps DONE, FAILED, BLOCKED or SKIPPED):
   - Write a final summary at the top of PROGRESS.md: what shipped, what's blocked and the exact question for each, FAILED steps and why, and a short click-through test list.
   - Then open a new browser tab at the live site's home page so I can test right away.

## Done checklist for the whole run
- DECISIONS.md written and I typed GO
- Every step below has a status in PROGRESS.md
- Every DONE step is merged, deployed and passed its live check
- No secrets in the repo, and FIX_LATER.md updated
- Final summary written, and the home page opened in a new tab

## Steps, in run order
1. Design system setup with Impeccable
2. Photo of a set list to a setlist
3. Follow-up: Verified and Unverified charts
4. Follow-up: auto-approve AI charts over 75% confidence
5. Follow-up: song not found, suggest outside chart sites
6. UI polish pass with Impeccable
7. Launch and open-source polish


---

### Step 1: Design system setup with Impeccable

```text
Estimated time: 30–45 min

Project: Broadway Book, a free, open-source web app of Nashville Number System charts for musicians playing Lower Broadway in Nashville. Read CLAUDE.md first (project brief, chart format, rules). It's the source of truth.

RULE: Grill me first. Before you write any code, interview me until we reach a shared understanding of what this prompt is supposed to accomplish and my vision for it: who it's for, how players will actually use it on stage, what "done" looks like to me, and anything here that could be read more than one way. Map the decisions as a tree. Each round, ask every question you can ask without guessing at answers I haven't given yet, numbered, each with your recommended answer, worded so "yes" accepts it. Questions that depend on an open answer wait for a later round. Look up facts in the codebase yourself and never ask me for them; only decisions come to me. Turn anything you'd otherwise assume into a question. Stop when no open decisions are left, repeat back in a few lines what you're going to build, and wait for my OK. Don't write or change any code until I confirm.

Parallel rule: I run up to 2 Claude Code sessions at once, each on a different step. Work on your own branch, step-idea-design-system-setup-with-impec, in its own git worktree, never directly on main. Only ADD new migration files (never edit existing ones), append to FIX_LATER.md instead of rewriting it, and don't refactor files outside this step. When you're done: pull the latest main, rebase onto it, fix any conflicts, re-run all tests, then merge to main so Vercel deploys it.

Keep usage low: read only the files this step needs, no full-repo scans, no re-reading files you just wrote, short progress updates.

Goal: use the Impeccable design skill to set up a design system for a pro-tool, minimal look (like a session player's chart: black and white, sharp type, no decoration), without restyling screens yet.

1. Check which Impeccable commands are installed in this project or globally (look in .claude/skills and ~/.claude/skills). Tell me the version and the exact command names before using any. If Impeccable isn't installed, stop and tell me; don't fall back to another tool.
2. Run Impeccable's setup command (in current versions, /impeccable init; older versions call it teach-impeccable). When it asks about brand, audience and feel, relay every question to me as a numbered question with your recommended answer. Don't answer for me. Direction to recommend: pro tool, minimal, high contrast, built to be read on a dark stage at arm's length.
3. If the project already has styles, use Impeccable's document command to capture what exists first, so the new DESIGN.md builds on it.
4. Output: PRODUCT.md and DESIGN.md at the repo root. They define the color tokens (including the dark stage palette), type scale and fonts, spacing, radius, how charts and numbers are set, and a short list of banned 'AI look' patterns (gradient heroes, emoji icons, rounded cards everywhere, generic purple accents, centered everything).
5. Put the tokens in one theme file the app already imports (e.g. CSS variables or the Tailwind config), but don't restyle any screen in this step.
6. Add one line to CLAUDE.md: every UI change must follow DESIGN.md and use the tokens, never hard-coded colors or fonts.
7. Only touch docs, the theme/token file and CLAUDE.md, so this can run next to the offline step without conflicts.

Grill me on these too (settle each with me, don't assume):
- Which fonts do you want, or should Impeccable recommend a pair that's readable on a dark stage?
- Pure black and white only, or one accent color (for buttons, current bar, Launch states)?
- Should light mode exist outside stage mode, or should the whole app be dark?

Checks before moving on:
- Blockers (must pass before you call this done): No screen changes visually in this step; DESIGN.md and PRODUCT.md exist at the repo root; tokens live in one file; CLAUDE.md points every UI change at DESIGN.md.
- Smaller issues: don't stop for them. Add them to FIX_LATER.md (one line each) and keep going.
- After deploying to Vercel, open the live site and confirm the home page, search and one song chart still load. If this step broke any of them, roll back to the previous deployment and tell me what happened.

No assumptions. If anything comes up mid-build that we didn't settle in the grill, stop and ask me before going on. Your summary must not contain any guesses.

Done checklist (report each as done / not done):
- Impeccable version and command names reported
- Setup questions relayed to me and answered
- PRODUCT.md and DESIGN.md written
- Tokens in one theme file, no screens restyled
- CLAUDE.md updated
- Committed and pushed to GitHub with a clear message
- Deployed to Vercel and live-site check passed

Last step: once everything above is complete, open a new browser tab at the GitHub repo's DESIGN.md (then the live home page to confirm nothing changed) so I can test it right away.
```


---

### Step 2: Photo of a set list to a setlist

```text
Estimated time: 60–90 min

Project: Broadway Book, a free, open-source web app of Nashville Number System charts for musicians playing Lower Broadway in Nashville. Read CLAUDE.md first (project brief, chart format, rules). It's the source of truth.

RULE: Grill me first. Before you write any code, interview me until we reach a shared understanding of what this prompt is supposed to accomplish and my vision for it: who it's for, how players will actually use it on stage, what "done" looks like to me, and anything here that could be read more than one way. Map the decisions as a tree. Each round, ask every question you can ask without guessing at answers I haven't given yet, numbered, each with your recommended answer, worded so "yes" accepts it. Questions that depend on an open answer wait for a later round. Look up facts in the codebase yourself and never ask me for them; only decisions come to me. Turn anything you'd otherwise assume into a question. Stop when no open decisions are left, repeat back in a few lines what you're going to build, and wait for my OK. Don't write or change any code until I confirm.

Parallel rule: I run up to 2 Claude Code sessions at once, each on a different step. Work on your own branch, step-idea-photo-of-a-set-list-to-a-setli, in its own git worktree, never directly on main. Only ADD new migration files (never edit existing ones), append to FIX_LATER.md instead of rewriting it, and don't refactor files outside this step. When you're done: pull the latest main, rebase onto it, fix any conflicts, re-run all tests, then merge to main so Vercel deploys it.

Keep usage low: read only the files this step needs, no full-repo scans, no re-reading files you just wrote, short progress updates.

Goal: let a signed-in user take or upload a photo of a set list and turn it into a setlist made of songs already in Broadway Book.

1. Ask me first about the image reading approach. Recommend using a vision-capable Claude model through the Anthropic API, as in the AI reading step, and tell me the model you picked, the cost per photo and why. ANTHROPIC_API_KEY stays a server-only env var. Do not run heavy work in the browser.

2. Entry point: a "Scan a set list" button on the setlists page and in the "Add to setlist" menu. On a phone it opens the camera directly (file input with capture), and on desktop it accepts an image upload. Accept JPEG, PNG and HEIC. Resize and compress the image in the browser before upload (max about 1600px on the long side). Large tap targets. Test at 375px wide.

3. Reading the photo: send the image to the model and ask for an ordered list of lines. For each line return the song title, the artist if written, any key or note written beside it (like "in G" or "capo 2"), and a confidence from 0 to 1. Tell the model to return only what is written, to skip headers like the venue, date or band name, and never to invent songs it cannot read. Any line it cannot read is marked unclear. Validate the reply as JSON, retry once if it is invalid, then show a friendly error.

4. Matching: for each line, match against the published songs using the same search index and fuzzy matching as the instant search step (typos, partial titles, artist and title in either order). Show the top match and up to 2 alternates per line. Mark each line as matched, maybe or not found based on a score threshold kept in one constant.

5. Review screen (nothing is saved yet): a list in the original order, each row showing what the photo said, the matched song and its key. The user can change the match from the alternates or by searching, remove a row, add a row, and drag to reorder (touch-friendly). If the photo gave a key for a line, set it as that song's key override. Not-found lines stay in the list as a plain "Not in the library" row with the text from the photo.

6. Create the setlist: a "Create setlist" button makes a new setlist (name prefilled from the date, editable) with the matched songs in order, using the existing setlist tables and rules. Then offer "Play now", which opens play mode from the setlists step. Do not create a second way to build setlists.

7. Not-found songs: show a short list of missing titles with a "Request this chart" button that records the request for admins (title, artist, requester). Show this list on /admin so admins can see what the library is missing. Do not create any draft charts and never store lyrics.

8. Privacy: do not keep the photo after the result is shown. Process it, delete it, and say so in a short note on the screen. Signed-out users are prompted to sign in, or can use the temporary device setlist from the setlists step.

9. Limits: a per-user daily scan limit and a spending cap (env var, e.g. MAX_SCAN_SPEND_USD). Show a clear message when a limit is hit.

10. Offline: scanning needs a connection, so disable the button offline with a clear message. A setlist created from a scan works offline like any other setlist.

Grill me on these too (settle each with me, don't assume):
- Setlists (p9) and instant search (p7) are built before this runs.
- Set list photos are mostly short lists of song titles, handwritten or printed.
- Songs not in the library are only recorded as requests, not created automatically.

Checks before moving on:
- Blockers (must pass before you call this done): Signed-in user can photo a set list on a 375px phone and see a review screen; confirmed matches create a real setlist in the right order; no photo is stored afterward; daily limit and spend cap work.
- Smaller issues: don't stop for them. Add them to FIX_LATER.md (one line each) and keep going.
- After deploying to Vercel, open the live site and confirm the home page, search and one song chart still load. If this step broke any of them, roll back to the previous deployment and tell me what happened.

No assumptions. If anything comes up mid-build that we didn't settle in the grill, stop and ask me before going on. Your summary must not contain any guesses.

Done checklist (report each as done / not done):
- Scan a set list button opens the camera on a phone and accepts uploads on desktop,- The model reads titles, artists and keys in order, and marks unreadable lines as unclear,- Each line is matched to a published song with alternates, and the user can fix, reorder, add or remove rows,- Create setlist saves a normal setlist and Play now opens play mode,- Not-found songs are listed as chart requests for admins, with no lyrics stored,- Photos are deleted after reading, and daily and spending limits work
- Committed and pushed to GitHub with a clear message
- Deployed to Vercel and live-site check passed

Last step: once everything above is complete, open a new browser tab at the live /setlists page so I can test it right away.
```


---

### Step 3: Follow-up: Verified and Unverified charts

```text
Estimated time: 45–75 min

Project: Broadway Book, a free, open-source web app of Nashville Number System charts for musicians playing Lower Broadway in Nashville. Read CLAUDE.md first (project brief, chart format, rules). It's the source of truth.

RULE: Grill me first. Before you write any code, interview me until we reach a shared understanding of what this prompt is supposed to accomplish and my vision for it: who it's for, how players will actually use it on stage, what "done" looks like to me, and anything here that could be read more than one way. Map the decisions as a tree. Each round, ask every question you can ask without guessing at answers I haven't given yet, numbered, each with your recommended answer, worded so "yes" accepts it. Questions that depend on an open answer wait for a later round. Look up facts in the codebase yourself and never ask me for them; only decisions come to me. Turn anything you'd otherwise assume into a question. Stop when no open decisions are left, repeat back in a few lines what you're going to build, and wait for my OK. Don't write or change any code until I confirm.

Parallel rule: I run up to 2 Claude Code sessions at once, each on a different step. Work on your own branch, step-idea-follow-up-verified-and-unverif, in its own git worktree, never directly on main. Only ADD new migration files (never edit existing ones), append to FIX_LATER.md instead of rewriting it, and don't refactor files outside this step. When you're done: pull the latest main, rebase onto it, fix any conflicts, re-run all tests, then merge to main so Vercel deploys it.

Keep usage low: read only the files this step needs, no full-repo scans, no re-reading files you just wrote, short progress updates.

Goal: change the existing review queue (/admin/review) and the song page and search code (do not rebuild them) so every chart has a verified status, unverified charts are easy to list and work through, and players can see the status.

1. Database (Supabase migration): add verified_at, verified_by and verified_revision_id to songs. A song is Verified only when an admin has checked that exact revision against the original. Backfill: every song already published through the review queue becomes Verified using the reviewer already recorded. Everything else is Unverified. Keep RLS so only admins can set or clear verification, enforced in the database.

2. Review queue: add a Verified / Unverified filter to the existing filters, with Unverified as the default view. Show counts for each at the top. The existing Publish action also marks the chart Verified. Add a separate "Verify as is" action (with keyboard shortcut) for charts that are already published and look right, and a "Mark unverified" action to undo a mistake. After an action, load the next song automatically, as the queue does now.

3. Progress: change the existing progress bar to show Verified out of total, plus how many each admin has verified. Add a small list of the oldest unverified published charts so nothing gets forgotten.

4. Bulk helpers for admins: select several rows in a list and verify them in one tap, but only from a screen that shows the chart text beside the original PDF link, so nothing is verified blind. Log who did it and when.

5. Public song page: show a small, calm badge, "Verified" or "Unverified". For Unverified, add a short line, "Not yet checked against the original. Play it by ear and suggest a fix if something is off," with a link to the existing Suggest a change button. The badge must be readable at 375px and must not show in stage mode or setlist play mode, so the chart stays clean on stage.

6. Search and browse: add a Verified-only filter next to the existing key filter. Show a tiny marker on results for Unverified. Do not change result order and do not hide anything unless I choose that in the questions. Add the status to the search index with a very small size cost and report the new index size.

7. Community edits: apply the rule I choose in the questions for what happens to the status when an edit merges or an admin reverts a song. Record the change in the revision history so it shows who, when and why the status changed.

8. Offline: the status is stored with each cached chart, so the badge works with no signal.

9. Mobile first. Test at 375px wide with large tap targets.

Grill me on these too (settle each with me, don't assume):
- Should charts that are published but not yet checked show to everyone with an "Unverified" label, or stay hidden until an admin verifies them?
- When a community edit merges into a verified chart, should it stay Verified, or go back to Unverified until an admin looks again?
- Is only an admin allowed to mark a chart Verified, or can signed-in players also tap "This chart is right" as a separate count that does not change the Verified status?

Checks before moving on:
- Blockers (must pass before you call this done): Only admins can change verification (checked in the database, not just the UI); the badge is correct on the song page and never shows in stage mode; search still works and the index size is reported.
- Smaller issues: don't stop for them. Add them to FIX_LATER.md (one line each) and keep going.
- After deploying to Vercel, open the live site and confirm the home page, search and one song chart still load. If this step broke any of them, roll back to the previous deployment and tell me what happened.

No assumptions. If anything comes up mid-build that we didn't settle in the grill, stop and ask me before going on. Your summary must not contain any guesses.

Done checklist (report each as done / not done):
- /admin/review can filter Unverified and Verified, with counts and per-admin progress.
- Publish and "Verify as is" mark a chart Verified, and "Mark unverified" undoes it.
- Every song page shows a Verified or Unverified badge, hidden in stage and play mode.
- Search and browse can filter to Verified only and show the status on results.
- Community merges and reverts follow the chosen status rule and appear in revision history.
- Works at 375px wide and offline.
- Committed and pushed to GitHub with a clear message
- Deployed to Vercel and live-site check passed

Last step: once everything above is complete, open a new browser tab at the live /admin/review page and a song page so I can test it right away.
```


---

### Step 4: Follow-up: auto-approve AI charts over 75% confidence

```text
Estimated time: 45–75 min

Project: Broadway Book, a free, open-source web app of Nashville Number System charts for musicians playing Lower Broadway in Nashville. Read CLAUDE.md first (project brief, chart format, rules). It's the source of truth.

RULE: Grill me first. Before you write any code, interview me until we reach a shared understanding of what this prompt is supposed to accomplish and my vision for it: who it's for, how players will actually use it on stage, what "done" looks like to me, and anything here that could be read more than one way. Map the decisions as a tree. Each round, ask every question you can ask without guessing at answers I haven't given yet, numbered, each with your recommended answer, worded so "yes" accepts it. Questions that depend on an open answer wait for a later round. Look up facts in the codebase yourself and never ask me for them; only decisions come to me. Turn anything you'd otherwise assume into a question. Stop when no open decisions are left, repeat back in a few lines what you're going to build, and wait for my OK. Don't write or change any code until I confirm.

Parallel rule: I run up to 2 Claude Code sessions at once, each on a different step. Work on your own branch, step-idea-follow-up-auto-approve-ai-char, in its own git worktree, never directly on main. Only ADD new migration files (never edit existing ones), append to FIX_LATER.md instead of rewriting it, and don't refactor files outside this step. When you're done: pull the latest main, rebase onto it, fix any conflicts, re-run all tests, then merge to main so Vercel deploys it.

Keep usage low: read only the files this step needs, no full-repo scans, no re-reading files you just wrote, short progress updates.

Goal: change the existing AI reading code, the review queue and the publish flow (do not rebuild them) so AI charts with a confidence score over 75% are approved automatically, while everything else still goes to admin review.

1. Start by checking the current state: how many AI revisions exist, how many have a confidence score, and how many fall over 75%. Show me the numbers and a sample of 10 charts just above the cutoff next to their PDFs before changing anything.

2. Settings: add auto_approve_enabled (default off) and auto_approve_min_confidence (default 0.75) to the existing settings table. Admins can change both without code. Use the comparison rule I choose in the questions (strictly over or at least) in one helper function used everywhere.

3. Auto-approve rule: when an AI result is saved, it passes our parser and its confidence is over the cutoff, publish it automatically. Set the revision as current and the song status to published. Apply any extra exclusions I choose in the questions, such as unclear spots, retried files or duplicates. Anything that doesn't qualify stays needs_review exactly as today.

4. Verified status: an auto-approved chart is NOT Verified. It is published as Unverified, so the public badge, search marker and unverified filter from the Verified step all apply. Only an admin action can mark it Verified. Record who or what approved it: the revision gets approved_by = auto, with the confidence score and the cutoff used at that moment.

5. Existing drafts: apply the rule to existing AI drafts only if I said yes in the questions. Do it as a one-time admin button on /admin/import that first shows how many charts would go live and waits for my OK. It must be safe to run twice.

6. Review queue: add an "Auto-approved" filter and a badge on those rows. Admins can open one, fix it and Verify it, or revert it to needs_review with one tap. Show counts for auto-approved, still needing review, and Verified at the top.

7. Safety: an admin can switch auto-approve off at any time, which stops new auto-approvals but does not unpublish what is already live. Add a "Pull back auto-approved" admin button that returns all auto-approved, not-yet-Verified charts to needs_review, with a confirmation that shows the count.

8. Search index: charts that go live automatically must be added to the search index and offline sync the same way as any published chart. Report the new index size.

9. Never store lyrics. The existing prompt rules and the parser checks stay unchanged.

10. Mobile first. Test the admin screens at 375px wide with large tap targets.

Grill me on these too (settle each with me, don't assume):
- Should auto-approved charts go live right away as Unverified (my recommendation), and should this also apply to the AI drafts already read, or only to new ones?
- Should a chart be left for manual review even if its score is over 75%, for example when it has any unclear spots, needed a retry, or is a duplicate title and artist?
- Is the cutoff strictly over 0.75, and should admins be able to change it (and turn auto-approve off) in the settings table without code?

Checks before moving on:
- Blockers (must pass before you call this done): Charts at or under the cutoff, or failing the parser, are never published automatically; auto-approved charts always show as Unverified; the switch-off setting works.
- Smaller issues: don't stop for them. Add them to FIX_LATER.md (one line each) and keep going.
- After deploying to Vercel, open the live site and confirm the home page, search and one song chart still load. If this step broke any of them, roll back to the previous deployment and tell me what happened.

No assumptions. If anything comes up mid-build that we didn't settle in the grill, stop and ask me before going on. Your summary must not contain any guesses.

Done checklist (report each as done / not done):
- AI charts over the cutoff that pass the parser go live as Unverified with no admin action.
- Charts at or under the cutoff stay in needs_review as before.
- The cutoff and the on/off switch can be changed in settings without code.
- The review queue has an Auto-approved filter, counts, and a one-tap revert.
- "Pull back auto-approved" works and shows its count before running.
- Auto-approved charts appear in search and the offline cache, and the new index size is reported.
- Committed and pushed to GitHub with a clear message
- Deployed to Vercel and live-site check passed

Last step: once everything above is complete, open a new browser tab at the live /admin/review page so I can test it right away.
```


---

### Step 5: Follow-up: song not found, suggest outside chart sites

```text
Estimated time: 45–75 min

Project: Broadway Book, a free, open-source web app of Nashville Number System charts for musicians playing Lower Broadway in Nashville. Read CLAUDE.md first (project brief, chart format, rules). It's the source of truth.

RULE: Grill me first. Before you write any code, interview me until we reach a shared understanding of what this prompt is supposed to accomplish and my vision for it: who it's for, how players will actually use it on stage, what "done" looks like to me, and anything here that could be read more than one way. Map the decisions as a tree. Each round, ask every question you can ask without guessing at answers I haven't given yet, numbered, each with your recommended answer, worded so "yes" accepts it. Questions that depend on an open answer wait for a later round. Look up facts in the codebase yourself and never ask me for them; only decisions come to me. Turn anything you'd otherwise assume into a question. Stop when no open decisions are left, repeat back in a few lines what you're going to build, and wait for my OK. Don't write or change any code until I confirm.

Parallel rule: I run up to 2 Claude Code sessions at once, each on a different step. Work on your own branch, step-idea-follow-up-song-not-found-sugge, in its own git worktree, never directly on main. Only ADD new migration files (never edit existing ones), append to FIX_LATER.md instead of rewriting it, and don't refactor files outside this step. When you're done: pull the latest main, rebase onto it, fix any conflicts, re-run all tests, then merge to main so Vercel deploys it.

Keep usage low: read only the files this step needs, no full-repo scans, no re-reading files you just wrote, short progress updates.

Goal: change the existing search code from the instant search step (do not rebuild it) so that when a search finds no good match in our library, the app suggests the real song and links to outside sites that have its chords or numbers.

1. Ask me first which source to use for the "did you mean" song names. Recommend MusicBrainz (free, open, no key needed) and tell me its rate limit and User-Agent rules. Also ask which outside chord and number sites I want listed, and recommend a short starting list.

2. Trigger: only when the local fuzzy search returns no result above the match threshold already used in search. Never show it when we have a match. Our own results always come first, and this never slows down or blocks the local search.

3. Suggestion lookup: add a server route that takes the search text and asks the source for the best 1 to 3 song and artist matches. Debounce it (about 400ms after typing stops), cache results, rate-limit it per device, and set the required User-Agent. If the lookup fails or times out, quietly show nothing extra. Keep the source URL and key in server-only env vars.

4. Suggestion card under the empty results: "Not in Broadway Book yet. Did you mean [Song] by [Artist]?" Show up to 3 suggestions. Tapping one shows the outside-site buttons for that song. Large tap targets. Test at 375px wide.

5. Outside links: keep the list of sites in one config file (name, URL template with title and artist filled in and URL-encoded). Each button opens that site's own search page for the song in a new tab with rel="noopener noreferrer". Label them clearly as outside sites, for example "Find chords on [site]". Only link out. Do not fetch, scrape, copy or store anything from those sites, and never store lyrics.

6. If the typed text already looks like a clean title, let the user search the outside sites with exactly what they typed, even when no suggestion was found.

7. If we already have the song under a different spelling, show our version first so nobody leaves the app when they don't need to.

8. Offline: the lookup and links need a connection. When offline, show only "Not found in your saved charts" with no suggestion card.

9. Do not build a second analytics system. Searches with no results should flow into the analytics events from the launch step if they exist, and otherwise just leave a clear hook for them.

Grill me on these too (settle each with me, don't assume):
- Search suggestions come from a free public music database like MusicBrainz, not from our own data.
- Outside sites are only linked to by their search pages, with nothing copied from them.
- The launch step's analytics will pick up no-result searches later.

Checks before moving on:
- Blockers (must pass before you call this done): Search with a match behaves exactly as before. A no-match search never breaks or slows the local results. Outside links open in a new tab and no keys reach the browser. Nothing is scraped or stored from outside sites.
- Smaller issues: don't stop for them. Add them to FIX_LATER.md (one line each) and keep going.
- After deploying to Vercel, open the live site and confirm the home page, search and one song chart still load. If this step broke any of them, roll back to the previous deployment and tell me what happened.

No assumptions. If anything comes up mid-build that we didn't settle in the grill, stop and ask me before going on. Your summary must not contain any guesses.

Done checklist (report each as done / not done):
- Searching a song we don't have shows a "Did you mean [Song] by [Artist]?" card.
- Tapping a suggestion shows buttons that open outside chord or number sites in a new tab.
- Searches we can match locally never show the card.
- The card is hidden offline and the lookup failing shows nothing broken.
- The site list lives in one config file and the lookup is cached and rate-limited.
- Works at 375px wide.
- Committed and pushed to GitHub with a clear message
- Deployed to Vercel and live-site check passed

Last step: once everything above is complete, open a new browser tab at the live home page search (type a song that isn't in the library, like a misspelled new release) so I can test it right away.
```


---

### Step 6: UI polish pass with Impeccable

```text
Estimated time: 90–150 min

Project: Broadway Book, a free, open-source web app of Nashville Number System charts for musicians playing Lower Broadway in Nashville. Read CLAUDE.md first (project brief, chart format, rules). It's the source of truth.

RULE: Grill me first. Before you write any code, interview me until we reach a shared understanding of what this prompt is supposed to accomplish and my vision for it: who it's for, how players will actually use it on stage, what "done" looks like to me, and anything here that could be read more than one way. Map the decisions as a tree. Each round, ask every question you can ask without guessing at answers I haven't given yet, numbered, each with your recommended answer, worded so "yes" accepts it. Questions that depend on an open answer wait for a later round. Look up facts in the codebase yourself and never ask me for them; only decisions come to me. Turn anything you'd otherwise assume into a question. Stop when no open decisions are left, repeat back in a few lines what you're going to build, and wait for my OK. Don't write or change any code until I confirm.

Parallel rule: I run up to 2 Claude Code sessions at once, each on a different step. Work on your own branch, step-idea-ui-polish-pass-with-impeccable, in its own git worktree, never directly on main. Only ADD new migration files (never edit existing ones), append to FIX_LATER.md instead of rewriting it, and don't refactor files outside this step. When you're done: pull the latest main, rebase onto it, fix any conflicts, re-run all tests, then merge to main so Vercel deploys it.

Keep usage low: read only the files this step needs, no full-repo scans, no re-reading files you just wrote, short progress updates.

Goal: restyle every screen to follow DESIGN.md using Impeccable's review and polish commands, so nothing looks AI-generated.

1. Confirm the installed Impeccable command names again. Use the commands for critique, audit, typeset, layout, distill or quieter, adapt and polish. If a name differs in this version, use its equivalent and tell me.
2. Run a critique and an audit across the main screens first: home/search, song page, stage mode, setlists and play mode, community/proposals, admin import and review. Show me the findings as a ranked list and wait for my OK on what to fix.
3. Fix in this order: stage mode and the song chart first (readability at arm's length, bar alignment, contrast), then search, then setlists, then community, then admin. Use typeset for the chart type, layout for spacing, and distill or quieter anywhere that feels decorated.
4. Remove 'AI look' patterns listed in DESIGN.md everywhere. Use only tokens; replace any hard-coded colors and fonts you find.
5. Use adapt to check every screen at 375px, tablet and desktop, landscape and portrait in stage mode.
6. Finish with polish. Then show before/after screenshots of each main screen and wait for my OK before merging.
7. Don't change features, data or behavior. Styling and layout only.

Grill me on these too (settle each with me, don't assume):
- Which screens matter most if time runs short?
- Any screen you already like as-is that should be left alone?
- Should the admin screens get the full polish or just basic consistency?

Checks before moving on:
- Blockers (must pass before you call this done): No feature or behavior changes; stage mode stays readable and bars stay aligned at every size; contrast passes WCAG AA; no hard-coded colors or fonts remain; Lighthouse performance not worse than before.
- Smaller issues: don't stop for them. Add them to FIX_LATER.md (one line each) and keep going.
- After deploying to Vercel, open the live site and confirm the home page, search and one song chart still load. If this step broke any of them, roll back to the previous deployment and tell me what happened.

No assumptions. If anything comes up mid-build that we didn't settle in the grill, stop and ask me before going on. Your summary must not contain any guesses.

Done checklist (report each as done / not done):
- Critique and audit findings shown and approved
- All main screens restyled to DESIGN.md
- AI-look patterns removed
- Checked at phone, tablet and desktop
- Before/after screenshots approved
- Committed and pushed to GitHub with a clear message
- Deployed to Vercel and live-site check passed

Last step: once everything above is complete, open a new browser tab at the live home page, then a song page in stage mode so I can test it right away.
```


---

### Step 7: Launch and open-source polish

```text
Estimated time: 45–60 min

Project: Broadway Book, a free, open-source web app of Nashville Number System charts for musicians playing Lower Broadway in Nashville. Read CLAUDE.md first (project brief, chart format, rules). It's the source of truth.

RULE: Grill me first. Before you write any code, interview me until we reach a shared understanding of what this prompt is supposed to accomplish and my vision for it: who it's for, how players will actually use it on stage, what "done" looks like to me, and anything here that could be read more than one way. Map the decisions as a tree. Each round, ask every question you can ask without guessing at answers I haven't given yet, numbered, each with your recommended answer, worded so "yes" accepts it. Questions that depend on an open answer wait for a later round. Look up facts in the codebase yourself and never ask me for them; only decisions come to me. Turn anything you'd otherwise assume into a question. Stop when no open decisions are left, repeat back in a few lines what you're going to build, and wait for my OK. Don't write or change any code until I confirm.

Parallel rule: I run up to 2 Claude Code sessions at once, each on a different step. Work on your own branch, step-launch-open-source, in its own git worktree, never directly on main. Only ADD new migration files (never edit existing ones), append to FIX_LATER.md instead of rewriting it, and don't refactor files outside this step. When you're done: pull the latest main, rebase onto it, fix any conflicts, re-run all tests, then merge to main so Vercel deploys it.

Keep usage low: read only the files this step needs, no full-repo scans, no re-reading files you just wrote, short progress updates.

Goal: get the app ready to share publicly.

1. Custom domain on Vercel (I'll tell you the domain). Link previews (Open Graph image + text) so a shared song or setlist looks good in texts.
2. README for developers: screenshots, how to run locally with a sample dataset (no Dropbox needed), how the chart format works, how to contribute code. Good-first-issue labels on GitHub.
3. An in-app "How it works" page for musicians: how to search, stage mode, suggesting changes, the 3-approval rule, offline install. Plain language, short.
4. Privacy-friendly analytics (Vercel Analytics or similar): song views, searches with no results (shows what's missing), proposals made.
5. Nightly database backup (Supabase scheduled export or a GitHub Action) with retention.
6. Mobile Lighthouse check on the home and song pages. Fix anything below 90 for performance and accessibility, or add it to FIX_LATER.md with a reason.
7. Review FIX_LATER.md with me and sort it into fix now / later.

Grill me on these too (settle each with me, don't assume):
- What is the domain, and is it bought yet?

Checks before moving on:
- Blockers (must pass before you call this done): domain resolves with HTTPS; a backup actually runs and can be restored to a test project; no secrets in the public repo (scan git history)
- Smaller issues: don't stop for them. Add them to FIX_LATER.md (one line each) and keep going.
- After deploying to Vercel, open the live site and confirm the home page, search and one song chart still load. If this step broke any of them, roll back to the previous deployment and tell me what happened.

No assumptions. If anything comes up mid-build that we didn't settle in the grill, stop and ask me before going on. Your summary must not contain any guesses.

Done checklist (report each as done / not done):
- Custom domain + link previews
- Developer README and good-first-issue labels
- Musician How-it-works page
- Analytics and nightly backups
- Lighthouse results reported
- FIX_LATER.md reviewed with me
- Committed and pushed to GitHub with a clear message
- Deployed to Vercel and live-site check passed

Last step: once everything above is complete, open a new browser tab at the live site on the custom domain so I can test it right away.
```
