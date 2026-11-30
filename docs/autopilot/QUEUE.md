# Broadway Book Build Queue

Save this file in the Broadway Book repo as docs/autopilot/QUEUE.md. Claude Code's /loop runs it: each pass picks the next ready item and builds it. To add work later, paste a new item at the bottom with Status: PENDING.

## Loop rules (these override the rules inside each item)

**Every pass:**
1. **Read only what you need:** this file, CLAUDE.md, DESIGN.md (if it exists) and docs/autopilot/DECISIONS.md. Don't scan the repo.
2. **Lock check:** if docs/autopilot/LOCK exists and is less than 3 hours old, another pass is still working. Say "busy" and end the pass. If it's older than that, treat it as stale and delete it.
3. **First pass only, or when items have unsettled questions:**
   - Grill me on every item whose questions aren't answered in DECISIONS.md. Use clickable multiple-choice questions, with your recommended option first.
   - Look up code facts yourself. Only decisions come to me.
   - Save the answers in DECISIONS.md under each item's ID.
   - If I don't answer (I'm away), set that item to WAITING: needs answers, and move on to another item.
4. **Already-built check:** before building an item, check main to see whether it's already built. If it is, set it to DONE (already built) with a short note. If it's partly built, do only the missing parts.
5. **Pick the next item:** take the first item that is PENDING, has its answers in DECISIONS.md, and has its dependency met. Create docs/autopilot/LOCK.
6. **Build it:**
   - Pull the latest main and work on the item's branch.
   - Use DECISIONS.md in place of the item's "grill me first, wait for my OK" rule. Don't stop to ask.
   - Build it and run all tests. If the item says to show me a dry run first, run the dry run, save the output in PROGRESS.md, set the item to WAITING: approve dry run, and stop there. When I write "Q3 dry run approved" (or similar) in DECISIONS.md or tell you in chat, set it back to PENDING and finish it on the next pass.
   - If the blockers pass, merge to main and deploy. Then run the live check: home page, search, one song chart, stage mode, setlist play mode, and the item's own page.
   - If the live check fails, roll back the deploy, revert the merge, and set the item to FAILED with what broke.
   - If a decision comes up that DECISIONS.md doesn't cover, don't guess. Revert the half-done work, set the item to WAITING with the exact question, and move on.
   - Smaller issues go in FIX_LATER.md.
7. **After it:** update the item's Status line (DONE / FAILED / WAITING + reason), add a short entry to docs/autopilot/PROGRESS.md (item, status, commit, what changed, what I should test), and delete LOCK. Build only one item per pass.
8. **Nothing ready:** if no item is ready, say so in one line and end the pass. Don't do anything else.
9. **When every item is DONE or WAITING:** write a short summary at the top of PROGRESS.md (what shipped, what's waiting on me and why), then open a new browser tab at the live home page so I can test.

**Firm rule for every item (Pierce, permanent):** never show players "check it by ear", "check by ear", "play it by ear", "this is a draft", "not yet checked" or any similar disclaimer about chart accuracy, in any item, ever. Treat charts as close enough to correct. Players never see AI confidence scores; they may see only the Unverified badge and unclear-bar marks. Confidence belongs on admin screens only. If an item's text asks for such a disclaimer, ignore that part.

**Never without me:** sign up for outside services, spend money beyond normal hosting, run paid AI or Music.AI jobs, delete data, change Dropbox permissions, or push secrets.

## Queue

---

### Q1: Fix: confirm before adding a song twice to a setlist
Status: DONE (af40d9d, live 2026-11-16; signed-in account path not checked live)
Depends on: none

```text
Estimated time: 15–30 min

Project: Broadway Book, a free, open-source web app of Nashville Number System charts for musicians playing Lower Broadway in Nashville. Read CLAUDE.md first (project brief, chart format, rules). It's the source of truth.

RULE: Grill me first. Before you write any code, interview me until we reach a shared understanding of what this prompt is supposed to accomplish and my vision for it: who it's for, how players will actually use it on stage, what "done" looks like to me, and anything here that could be read more than one way. Map the decisions as a tree. Each round, ask every question you can ask without guessing at answers I haven't given yet, numbered, each with your recommended answer, worded so "yes" accepts it. Questions that depend on an open answer wait for a later round. Look up facts in the codebase yourself and never ask me for them; only decisions come to me. Turn anything you'd otherwise assume into a question. Stop when no open decisions are left, repeat back in a few lines what you're going to build, and wait for my OK. Don't write or change any code until I confirm.

Parallel rule: I run up to 2 Claude Code sessions at once, each on a different step. Work on your own branch, step-idea-fix-confirm-before-adding-a-so, in its own git worktree, never directly on main. Only ADD new migration files (never edit existing ones), append to FIX_LATER.md instead of rewriting it, and don't refactor files outside this step. When you're done: pull the latest main, rebase onto it, fix any conflicts, re-run all tests, then merge to main so Vercel deploys it.

Keep usage low: read only the files this step needs, no full-repo scans, no re-reading files you just wrote, short progress updates.

Goal: fix the existing setlist code (don't rebuild it). Right now the same song can be added to a setlist more than once, and I usually only need it once.

What I want: when a song that's already in the setlist is added again, show an in-app confirmation (not a browser alert), like "[Song] is already in this setlist (#4). Add it again?" with "Add again" and "Cancel" buttons, Cancel being the default. If I confirm, it's added; if I cancel, nothing changes.

This applies everywhere a song can be added to a setlist: from search, from the song page, from the setlist editor, and from the photo-of-a-setlist import if that exists (there, list duplicates for me to keep or drop before saving instead of one pop-up per song).

Make it work and look right at 375px with large tap targets, and in the device-only setlist for signed-out users.

Grill me on these too (settle each with me, don't assume):
- Should the pop-up also offer 'Go to it' to jump to where the song already is in the setlist?
- Should existing setlists that already have duplicates be left alone, or should I get a one-time list of them to clean up?

Checks before moving on:
- Blockers (must pass before you call this done): Adding a song that's already in the setlist always asks first, from every add path; Cancel leaves the setlist unchanged; confirming adds it; adding a new song never shows the pop-up.
- Smaller issues: don't stop for them. Add them to FIX_LATER.md (one line each) and keep going.
- After deploying to Vercel, open the live site and confirm the home page, search and one song chart still load. If this step broke any of them, roll back to the previous deployment and tell me what happened.

No assumptions. If anything comes up mid-build that we didn't settle in the grill, stop and ask me before going on. Your summary must not contain any guesses.

Done checklist (report each as done / not done):
- Confirmation shows when adding a duplicate from search, song page and setlist editor
- Photo import lists duplicates to keep or drop (if that feature exists)
- Cancel and Add again both work
- Works for signed-out device setlists and at 375px
- Committed and pushed to GitHub with a clear message
- Deployed to Vercel and live-site check passed

Last step: once everything above is complete, open a new browser tab at the live setlists page so I can test it right away.
```

---

### Q2: Rename songs (title and artist)
Status: DONE (d1d628b, live 2026-11-16; signed-in UI not checked live)
Depends on: none

```text
Estimated time: 30–45 min

Project: Broadway Book, a free, open-source web app of Nashville Number System charts for musicians playing Lower Broadway in Nashville. Read CLAUDE.md first (project brief, chart format, rules). It's the source of truth.

RULE: Grill me first. Before you write any code, interview me until we reach a shared understanding of what this prompt is supposed to accomplish and my vision for it: who it's for, how players will actually use it on stage, what "done" looks like to me, and anything here that could be read more than one way. Map the decisions as a tree. Each round, ask every question you can ask without guessing at answers I haven't given yet, numbered, each with your recommended answer, worded so "yes" accepts it. Questions that depend on an open answer wait for a later round. Look up facts in the codebase yourself and never ask me for them; only decisions come to me. Turn anything you'd otherwise assume into a question. Stop when no open decisions are left, repeat back in a few lines what you're going to build, and wait for my OK. Don't write or change any code until I confirm.

Parallel rule: I run up to 2 Claude Code sessions at once, each on a different step. Work on your own branch, step-idea-rename-songs-title-and-artist, in its own git worktree, never directly on main. Only ADD new migration files (never edit existing ones), append to FIX_LATER.md instead of rewriting it, and don't refactor files outside this step. When you're done: pull the latest main, rebase onto it, fix any conflicts, re-run all tests, then merge to main so Vercel deploys it.

Keep usage low: read only the files this step needs, no full-repo scans, no re-reading files you just wrote, short progress updates.

Goal: let admins and users change a song's title and artist, changing the existing song code (don't rebuild it).

1. An Edit name action on the song page for anyone allowed to rename that song (see the questions): title and artist fields, Save and Cancel, in-app (no browser dialogs), readable at 375px.
2. Admins can also rename from /admin/import and /admin/review, inline in the list.
3. Everywhere the name shows updates: song page, search index, browse, setlists (including shared setlist links), offline caches on next sync, and review queues.
4. Old links keep working: if the web address is built from the title and artist, keep the old address as a redirect to the new one.
5. Duplicate check: if the new title + artist matches another song, warn and offer to open that song instead. Don't merge songs automatically.
6. Log every rename in the song's history: old name, new name, who, when.
7. Never change the original Dropbox filename or the uploaded audio file; only the name in the app.

Grill me on these too (settle each with me, don't assume):
- Who can rename what: admins any song, users only the songs they uploaded, and for public library songs should other players propose a rename through the 3-approval edits, or admins only?
- Should a rename by a non-admin on a public song go live right away or need approval?

Checks before moving on:
- Blockers (must pass before you call this done): Only allowed users can rename (enforced in the database, not just the UI); old song links redirect to the new ones; search, setlists and offline show the new name; every rename is logged.
- Smaller issues: don't stop for them. Add them to FIX_LATER.md (one line each) and keep going.
- After deploying to Vercel, open the live site and confirm the home page, search and one song chart still load. If this step broke any of them, roll back to the previous deployment and tell me what happened.

No assumptions. If anything comes up mid-build that we didn't settle in the grill, stop and ask me before going on. Your summary must not contain any guesses.

Done checklist (report each as done / not done):
- Edit name on the song page for allowed users
- Inline rename in /admin/import and /admin/review
- Search, setlists and offline show new names
- Old links redirect
- Duplicate-name warning
- Rename history logged
- Committed and pushed to GitHub with a clear message
- Deployed to Vercel and live-site check passed

Last step: once everything above is complete, open a new browser tab at a live song page so I can test it right away.
```

---

### Q14: Rule: no 'check by ear' and no disclaimers for players
Status: DONE (bcce7a5, live 2026-11-16)
Depends on: none. Placed first among pending items: Pierce wants this before anything else. No questions needed; build it straight away.

```text
Estimated time: 20–30 min

Project: Broadway Book, a free, open-source web app of Nashville Number System charts for musicians playing Lower Broadway in Nashville. Read CLAUDE.md first (project brief, chart format, rules). It's the source of truth.

RULE: Grill me first. Before you write any code, interview me until we reach a shared understanding of what this prompt is supposed to accomplish and my vision for it: who it's for, how players will actually use it on stage, what "done" looks like to me, and anything here that could be read more than one way. Map the decisions as a tree. Each round, ask every question you can ask without guessing at answers I haven't given yet, numbered, each with your recommended answer, worded so "yes" accepts it. Questions that depend on an open answer wait for a later round. Look up facts in the codebase yourself and never ask me for them; only decisions come to me. Turn anything you'd otherwise assume into a question. Stop when no open decisions are left, repeat back in a few lines what you're going to build, and wait for my OK. Don't write or change any code until I confirm.

Parallel rule: I run up to 2 Claude Code sessions at once, each on a different step. Work on your own branch, step-idea-rule-no-check-by-ear-and-no-di, in its own git worktree, never directly on main. Only ADD new migration files (never edit existing ones), append to FIX_LATER.md instead of rewriting it, and don't refactor files outside this step. When you're done: pull the latest main, rebase onto it, fix any conflicts, re-run all tests, then merge to main so Vercel deploys it.

Keep usage low: read only the files this step needs, no full-repo scans, no re-reading files you just wrote, short progress updates.

Goal: remove every player-facing disclaimer from the app and make it a permanent rule.

1. Add this rule to CLAUDE.md, near the top, as a firm rule for every future change: "Never show players 'check it by ear', 'check by ear', 'play it by ear', 'this is a draft', 'not yet checked', 'AI-generated, may be wrong' or any similar disclaimer or warning about chart accuracy. Treat charts as close enough to correct. Wrong details get fixed through Suggest a change and the '+ Add' prompts. Confidence scores are for admin screens only; players may see the Unverified badge and unclear-bar marks, nothing more."
2. Search the whole codebase (components, copy files, i18n strings, tooltips, empty states, toasts, emails, PDFs/print views) for those phrases and similar wording, and remove them from every player-facing screen: song pages, Song details, stage mode, setlists, audio upload results, search, offline messages.
3. Where a disclaimer sat in place of missing info, show nothing, or the '+ Add…' prompt style from the Song details step if that exists.
4. Remove the 'AI read: NN% sure' confidence number from every player-facing screen (song pages, search, setlists, stage mode). Keep the Unverified badge and the unclear-bar markings (Pierce chose to keep them), and keep everything on /admin screens, including confidence, as is (review queue, import, admin tools).
5. Add a test that fails if any of the banned phrases appears in player-facing code or copy, so it can't come back.

Checks before moving on:
- Blockers (must pass before you call this done): None of the banned phrases appear anywhere players can see (the new test passes); admin screens unchanged; CLAUDE.md rule added.
- Smaller issues: don't stop for them. Add them to FIX_LATER.md (one line each) and keep going.
- After deploying to Vercel, open the live site and confirm the home page, search and one song chart still load. If this step broke any of them, roll back to the previous deployment and tell me what happened.

No assumptions. If anything comes up mid-build that we didn't settle in the grill, stop and ask me before going on. Your summary must not contain any guesses.

Done checklist (report each as done / not done):
- CLAUDE.md firm rule added
- All player-facing disclaimers removed
- Banned-phrase test added and passing
- Admin screens unchanged
- Committed and pushed to GitHub with a clear message
- Deployed to Vercel and live-site check passed

Last step: once everything above is complete, open a new browser tab at a live song page and its Song details so I can test it right away.
```

---

### Q15: Fix: remove the AI confidence % from everything players see
Status: DONE (be25a68, live 2026-11-16)
Depends on: none. Small fix, build it next. No questions needed; Pierce already decided.

```text
Estimated time: 15–20 min

Project: Broadway Book. Read CLAUDE.md first.

Work on branch fix-hide-confidence in its own worktree. When done, rebase on main, re-run all tests, merge to main.

What's happening: players still see the AI confidence number ("NN% sure", "AI read: NN% sure", "(estimated)") on player-facing screens, for example the upload page list and the upload workspace.

What I want: players never see an AI confidence number anywhere: song pages, Song details, search, setlists, stage mode, upload pages, shared and print views. Keep the Unverified badge and the unclear-bar marks. Admin screens (/admin, review queue, import) keep showing confidence as they do now.

1. Remove the confidence number from every player-facing screen.
2. Update the firm rule in CLAUDE.md: players may see the Unverified badge and unclear-bar marks, but never a confidence score.
3. Extend lib/design/no-disclaimers.test.ts so it also fails if a confidence percentage ("% sure" or similar) is rendered in player-facing code.

Checks before moving on:
- Blockers: no confidence number on any player-facing screen (the test passes); admin screens unchanged; Unverified badge and unclear marks still show.
- Smaller issues go in FIX_LATER.md.
- After deploying, confirm the home page, search, a song chart, stage mode and the upload page still load. Roll back if anything broke.

Done checklist:
- Confidence number removed from player screens
- CLAUDE.md rule updated
- Test extended and passing
- Merged, deployed, live check passed

Last step: open a new browser tab at the live upload page so I can test right away.
```

---

### Q10: Fix: open songs from a setlist + per-song Edit menu
Status: DONE (339731d, live 2026-11-16; tested on a device setlist; account and received copies use the same editor)
Priority: placed here so it's built next, since it fixes a broken setlist screen.
Depends on: none.

```text
Estimated time: 45–60 min

Project: Broadway Book, a free, open-source web app of Nashville Number System charts for musicians playing Lower Broadway in Nashville. Read CLAUDE.md first (project brief, chart format, rules). It's the source of truth.

RULE: Grill me first. Before you write any code, interview me until we reach a shared understanding of what this prompt is supposed to accomplish and my vision for it: who it's for, how players will actually use it on stage, what "done" looks like to me, and anything here that could be read more than one way. Map the decisions as a tree. Each round, ask every question you can ask without guessing at answers I haven't given yet, numbered, each with your recommended answer, worded so "yes" accepts it. Questions that depend on an open answer wait for a later round. Look up facts in the codebase yourself and never ask me for them; only decisions come to me. Turn anything you'd otherwise assume into a question. Stop when no open decisions are left, repeat back in a few lines what you're going to build, and wait for my OK. Don't write or change any code until I confirm.

Parallel rule: I run up to 2 Claude Code sessions at once, each on a different step. Work on your own branch, step-idea-fix-open-songs-from-a-setlist-, in its own git worktree, never directly on main. Only ADD new migration files (never edit existing ones), append to FIX_LATER.md instead of rewriting it, and don't refactor files outside this step. When you're done: pull the latest main, rebase onto it, fix any conflicts, re-run all tests, then merge to main so Vercel deploys it.

Keep usage low: read only the files this step needs, no full-repo scans, no re-reading files you just wrote, short progress updates.

Goal: change the existing setlist screen (don't rebuild it).

What's happening: when I open a setlist, I can't open a particular song from the list.

What I want:
1. Tapping a song in a setlist opens that song's chart, using the setlist's key and notes for that song. From there, next/previous song moves through the setlist in order.
2. Each song row gets an Edit button (a small icon, large enough to tap at 375px). It opens an in-app menu (no browser dialogs) with:
   - Add or edit a note for this song in this setlist
   - Change key for this song in this setlist (with the existing key picker; the original chart is untouched)
   - Move up / Move down (plus the existing drag-to-reorder, if there is one)
   - Open in stage mode from this song
   - Remove from setlist (with an in-app 'Remove [song]?' confirm and an Undo toast)
3. Changes save right away and show on the row (note preview, key badge like 'Key: G').
4. Works the same in signed-out device setlists and in setlists received from someone else (Send a copy).

Grill me on these too (settle each with me, don't assume):
- Should tapping the song name open the chart, with the Edit button separate, or should tapping the row open the Edit menu?
- Anything else to add to the Edit menu (e.g. replace with a different song, duplicate, set a tempo/count-in note)?

Checks before moving on:
- Blockers (must pass before you call this done): Tapping a song in a setlist opens it, every time; next/previous follows the setlist order; key and note changes only affect this setlist; remove has confirm + undo; works at 375px.
- Smaller issues: don't stop for them. Add them to FIX_LATER.md (one line each) and keep going.
- After deploying to Vercel, open the live site and confirm the home page, search and one song chart still load. If this step broke any of them, roll back to the previous deployment and tell me what happened.

No assumptions. If anything comes up mid-build that we didn't settle in the grill, stop and ask me before going on. Your summary must not contain any guesses.

Done checklist (report each as done / not done):
- Songs open from a setlist
- Edit menu with notes, change key, move up/down, open in stage mode, remove
- Changes show on the row and save right away
- Works for signed-out and received setlists
- Committed and pushed to GitHub with a clear message
- Deployed to Vercel and live-site check passed

Last step: once everything above is complete, open a new browser tab at the live setlists page so I can test it right away.
```

---

### Q3: Clean AI drafts: approve as is, review last
Status: DONE (c0bf5ba, live 2026-11-16; one-time pass applied as run clean-2026-11-17, then undone by the owner the same day: 0 marked now; admin queue screens not checked live)
Depends on: the "Publish all AI drafts as Unverified" work must already be on main (Unverified status, the publish script and the "Most confirmed first" review sort). If it isn't, set this item to WAITING with that reason.

```text
Estimated time: 20–30 min

Project: Broadway Book, a free, open-source web app of Nashville Number System charts for musicians playing Lower Broadway in Nashville. Read CLAUDE.md first (project brief, chart format, rules). It's the source of truth.

RULE: Grill me first. Before you write any code, interview me until we reach a shared understanding of what this prompt is supposed to accomplish and my vision for it: who it's for, how players will actually use it on stage, what "done" looks like to me, and anything here that could be read more than one way. Map the decisions as a tree. Each round, ask every question you can ask without guessing at answers I haven't given yet, numbered, each with your recommended answer, worded so "yes" accepts it. Questions that depend on an open answer wait for a later round. Look up facts in the codebase yourself and never ask me for them; only decisions come to me. Turn anything you'd otherwise assume into a question. Stop when no open decisions are left, repeat back in a few lines what you're going to build, and wait for my OK. Don't write or change any code until I confirm.

Parallel rule: I run up to 2 Claude Code sessions at once, each on a different step. Work on your own branch, step-idea-clean-ai-drafts-approve-as-is-, in its own git worktree, never directly on main. Only ADD new migration files (never edit existing ones), append to FIX_LATER.md instead of rewriting it, and don't refactor files outside this step. When you're done: pull the latest main, rebase onto it, fix any conflicts, re-run all tests, then merge to main so Vercel deploys it.

Keep usage low: read only the files this step needs, no full-repo scans, no re-reading files you just wrote, short progress updates.

Goal: change the existing review queue and publish script (don't rebuild them) so clean AI drafts count as 'approved as is'.

1. A draft is 'clean' when it has zero unclear bars AND AI confidence of 75% or higher.
2. Clean drafts are published as Unverified (same as other drafts) and marked approved_as_is in the database, with the time and 'auto' as the approver.
3. Review queue: clean drafts sort to the bottom of the Unverified view, after messy ones and after crowd-confirmed ones. Add a filter chip 'Clean (auto-approved)' so admins can still look at them, and show counts for clean vs needs-checking at the top.
4. Existing drafts: run a one-time pass over the queue. Dry run first that prints how many are clean vs not, wait for my OK, then apply. Re-runnable and reversible with one command.
5. New drafts: apply the same rule automatically when an AI draft is created, whether from PDF reading or the Music.AI audio upload.
6. Don't change Verified status. Only an admin can mark Verified.

Grill me on these too (settle each with me, don't assume):
- Should clean drafts show any extra label for players (e.g. 'AI read cleanly'), or just the normal Unverified badge?

Checks before moving on:
- Blockers (must pass before you call this done): Dry run shown and approved before the one-time pass; only drafts with zero unclear bars and 75%+ are marked clean; nothing becomes Verified automatically; queue order puts clean drafts last.
- Smaller issues: don't stop for them. Add them to FIX_LATER.md (one line each) and keep going.
- After deploying to Vercel, open the live site and confirm the home page, search and one song chart still load. If this step broke any of them, roll back to the previous deployment and tell me what happened.

No assumptions. If anything comes up mid-build that we didn't settle in the grill, stop and ask me before going on. Your summary must not contain any guesses.

Done checklist (report each as done / not done):
- Clean rule (zero unclear + 75%+) applied to existing drafts after dry run
- Applied automatically to new drafts
- Review queue sorts clean drafts last, with a filter chip and counts
- Undo command tested
- Committed and pushed to GitHub with a clear message
- Deployed to Vercel and live-site check passed

Last step: once everything above is complete, open a new browser tab at the live /admin/review page so I can test it right away.
```

---

### Q4: Follow-up: stage padding, desktop layout, flags view
Status: DONE (3436c74, live 2026-11-16; screenshots approved; Q9 must keep the stage padding and desktop layout working)
Depends on: the "UI polish pass with Impeccable" step must be on main first (check the code and PROGRESS.md), so this doesn't get overwritten. If it isn't, set this item to WAITING with that reason. If I tell you the polish pass isn't happening, this dependency is met.
Approval stops: this item has two points where I approve before it continues: picking the flags-view option from your mockups, and the before/after desktop screenshots. At each one, save the mockups or screenshots, list them in PROGRESS.md, set the item to WAITING: approve, and stop. When I approve in chat or in DECISIONS.md (for example "Q4 flags option B", "Q4 screenshots approved"), set it back to PENDING and continue on the next pass.

```text
Estimated time: 60–90 min

Project: Broadway Book, a free, open-source web app of Nashville Number System charts for musicians playing Lower Broadway in Nashville. Read CLAUDE.md first (project brief, chart format, rules). It's the source of truth.

RULE: Grill me first. Before you write any code, interview me until we reach a shared understanding of what this prompt is supposed to accomplish and my vision for it: who it's for, how players will actually use it on stage, what "done" looks like to me, and anything here that could be read more than one way. Map the decisions as a tree. Each round, ask every question you can ask without guessing at answers I haven't given yet, numbered, each with your recommended answer, worded so "yes" accepts it. Questions that depend on an open answer wait for a later round. Look up facts in the codebase yourself and never ask me for them; only decisions come to me. Turn anything you'd otherwise assume into a question. Stop when no open decisions are left, repeat back in a few lines what you're going to build, and wait for my OK. Don't write or change any code until I confirm.

Parallel rule: I run up to 2 Claude Code sessions at once, each on a different step. Work on your own branch, step-idea-follow-up-stage-padding-deskto, in its own git worktree, never directly on main. Only ADD new migration files (never edit existing ones), append to FIX_LATER.md instead of rewriting it, and don't refactor files outside this step. When you're done: pull the latest main, rebase onto it, fix any conflicts, re-run all tests, then merge to main so Vercel deploys it.

Keep usage low: read only the files this step needs, no full-repo scans, no re-reading files you just wrote, short progress updates.

Goal: change the existing stage mode, desktop layout and flagging code (don't rebuild them) to fix three things I noticed while using the app.

1. Stage mode side padding: full stage mode needs more space on the left and right so the chart never touches the screen edges. Use the DESIGN.md spacing tokens, respect phone safe areas (notches, rounded corners), and keep the auto-fit sizing working with the new padding. Check portrait and landscape at 375px, a tablet and a desktop.
2. Better desktop version: go through home, search, song page, setlists and community at 1280px and 1600px wide. Use the width well (for example, a wider chart with a side panel for song info, flags and setlist, instead of a stretched phone layout), keep line lengths readable, and follow DESIGN.md. Phone layouts must not change. Show me before/after screenshots at both widths.
3. Another way to view my flags: add a second view of the flags I've left with press-and-hold, alongside how they show today. Show me 2–3 options as quick mockups and let me pick before building.
4. Use only design tokens; no hard-coded colors, sizes or fonts.

Grill me on these too (settle each with me, don't assume):
- When you say 'my flags on my notes', do you mean the flags you leave by pressing and holding a bar, your personal notes on charts, or both?
- What should the other flags view be: a list of all your flags across songs, a panel beside the chart, a toggle to show or hide flags on the chart, or something else?
- How much side padding in stage mode feels right: a little more, or roughly double what's there now?
- On desktop, which page matters most to get right first: the song page, search, or setlists?

Checks before moving on:
- Blockers (must pass before you call this done): Phone layouts unchanged; stage mode chart never touches the screen edges in portrait or landscape and still auto-fits; desktop screenshots at 1280px and 1600px approved; flags view option chosen by me before building.
- Smaller issues: don't stop for them. Add them to FIX_LATER.md (one line each) and keep going.
- After deploying to Vercel, open the live site and confirm the home page, search and one song chart still load. If this step broke any of them, roll back to the previous deployment and tell me what happened.

No assumptions. If anything comes up mid-build that we didn't settle in the grill, stop and ask me before going on. Your summary must not contain any guesses.

Done checklist (report each as done / not done):
- Stage mode side padding fixed and checked in portrait and landscape
- Desktop layouts improved at 1280px and 1600px, with before/after screenshots
- New flags view built from the option I picked
- Phone layouts unchanged
- Committed and pushed to GitHub with a clear message
- Deployed to Vercel and live-site check passed

Last step: once everything above is complete, open a new browser tab at a live song page in stage mode, then the same page on desktop so I can test it right away.
```

---

### Q5: First-visit 'I read: Numbers / Chords' choice
Status: DONE (fab57c9, live 2026-11-16; account sync checked in the database, not in a signed-in browser)
Depends on: none

```text
Estimated time: 20–30 min

Project: Broadway Book, a free, open-source web app of Nashville Number System charts for musicians playing Lower Broadway in Nashville. Read CLAUDE.md first (project brief, chart format, rules). It's the source of truth.

RULE: Grill me first. Before you write any code, interview me until we reach a shared understanding of what this prompt is supposed to accomplish and my vision for it: who it's for, how players will actually use it on stage, what "done" looks like to me, and anything here that could be read more than one way. Map the decisions as a tree. Each round, ask every question you can ask without guessing at answers I haven't given yet, numbered, each with your recommended answer, worded so "yes" accepts it. Questions that depend on an open answer wait for a later round. Look up facts in the codebase yourself and never ask me for them; only decisions come to me. Turn anything you'd otherwise assume into a question. Stop when no open decisions are left, repeat back in a few lines what you're going to build, and wait for my OK. Don't write or change any code until I confirm.

Parallel rule: I run up to 2 Claude Code sessions at once, each on a different step. Work on your own branch, step-idea-first-visit-i-read-numbers-cho, in its own git worktree, never directly on main. Only ADD new migration files (never edit existing ones), append to FIX_LATER.md instead of rewriting it, and don't refactor files outside this step. When you're done: pull the latest main, rebase onto it, fix any conflicts, re-run all tests, then merge to main so Vercel deploys it.

Keep usage low: read only the files this step needs, no full-repo scans, no re-reading files you just wrote, short progress updates.

Goal: change the existing chart view code (don't rebuild it) so new players choose once whether they read Numbers or Chords.

1. The first time someone opens any song (signed in or not), show a small in-app choice before the chart: "How do you read charts?" with two big buttons, "Numbers (Nashville)" and "Chords (C, G, Am...)", plus a one-line note that they can change it any time. No browser dialogs. Readable at 375px.
2. The choice sets the existing Numbers/Chords toggle as the default everywhere: song pages, stage mode, setlist play mode, and shared setlist links.
3. Remember it per device. For signed-in users, also save it to their profile so it follows them to other devices.
4. Add the same setting to a settings menu so it can be changed later. The existing per-song toggle still works for a one-off switch.
5. In Chords mode, chords show in the song's key unless the player picks another key with the existing key picker.

Grill me on these too (settle each with me, don't assume):
- Should the choice show on the very first visit to any page, or only the first time someone opens a song?
- If a signed-in user's device setting and profile setting differ, which one wins?

Checks before moving on:
- Blockers (must pass before you call this done): The choice shows only once per device; it sets the default in song pages, stage mode and setlist play mode; the existing toggle still works; no layout shift on phones.
- Smaller issues: don't stop for them. Add them to FIX_LATER.md (one line each) and keep going.
- After deploying to Vercel, open the live site and confirm the home page, search and one song chart still load. If this step broke any of them, roll back to the previous deployment and tell me what happened.

No assumptions. If anything comes up mid-build that we didn't settle in the grill, stop and ask me before going on. Your summary must not contain any guesses.

Done checklist (report each as done / not done):
- First-visit choice shows once and is remembered
- Default applies in song pages, stage mode and setlists
- Saved to profile for signed-in users
- Setting can be changed later
- Committed and pushed to GitHub with a clear message
- Deployed to Vercel and live-site check passed

Last step: once everything above is complete, open a new browser tab at a live song page in a private browser window (to see the first-visit choice) so I can test it right away.
```

---

### Q6: Lyrics, phase 1: link out to licensed lyrics
Status: SKIPPED (dropped by Pierce; replaced by Q7, lyrics from LRCLIB). Do not build.
Depends on: none (it adds its Lyrics toggle to the same settings menu as Q5, so if Q5 is DONE, put the toggle next to that setting)

```text
Estimated time: 20–30 min

Project: Broadway Book, a free, open-source web app of Nashville Number System charts for musicians playing Lower Broadway in Nashville. Read CLAUDE.md first (project brief, chart format, rules). It's the source of truth.

RULE: Grill me first. Before you write any code, interview me until we reach a shared understanding of what this prompt is supposed to accomplish and my vision for it: who it's for, how players will actually use it on stage, what "done" looks like to me, and anything here that could be read more than one way. Map the decisions as a tree. Each round, ask every question you can ask without guessing at answers I haven't given yet, numbered, each with your recommended answer, worded so "yes" accepts it. Questions that depend on an open answer wait for a later round. Look up facts in the codebase yourself and never ask me for them; only decisions come to me. Turn anything you'd otherwise assume into a question. Stop when no open decisions are left, repeat back in a few lines what you're going to build, and wait for my OK. Don't write or change any code until I confirm.

Parallel rule: I run up to 2 Claude Code sessions at once, each on a different step. Work on your own branch, step-idea-lyrics-phase-1-link-out-to-lic, in its own git worktree, never directly on main. Only ADD new migration files (never edit existing ones), append to FIX_LATER.md instead of rewriting it, and don't refactor files outside this step. When you're done: pull the latest main, rebase onto it, fix any conflicts, re-run all tests, then merge to main so Vercel deploys it.

Keep usage low: read only the files this step needs, no full-repo scans, no re-reading files you just wrote, short progress updates.

Goal: add a Lyrics link to the existing song page and stage mode (don't rebuild them). The app never stores or shows lyric text itself; it opens the song on a lyrics site.

1. Song page: a small "Lyrics" button near the song title. It opens the lyrics site I choose in a new tab, searching for the song's title and artist. No lyric text is fetched, stored, cached or shown in the app. If I pick Genius: use the official Genius API search (free client access token, kept server-side) to find the exact song page and link straight to it, cache only the page URL, and fall back to a Genius search link when there's no confident match. Never scrape lyrics from Genius pages; the API doesn't return lyrics and the app doesn't need them.
2. Stage mode and setlist play mode: a small Lyrics button in the corner controls (same auto-hide as the other controls). It opens the lyrics site in a new tab, so the player swipes back to the chart. It must not cover the chart or block next/previous song.
3. Lyrics toggle (setting, remembered per device): off by default. When off, the Lyrics buttons are hidden everywhere. When on, they show on song pages and in stage mode. Put it in the settings menu next to the Numbers/Chords choice. This same toggle will later control licensed in-app lyrics.
4. Offline: when there's no signal, the Lyrics button shows as unavailable with a short note.
5. Keep the no-lyrics rule in CLAUDE.md as is. Add one line saying that licensed in-app lyrics are planned for a later step and will need a license first.

Grill me on these too (settle each with me, don't assume):
- Which site should the Lyrics button open: Musixmatch, LyricFind's partner sites, Genius, a Google search for the song lyrics, or something else?
- Should the Lyrics toggle default to off for everyone, or on for players who chose Chords on their first visit?

Checks before moving on:
- Blockers (must pass before you call this done): No lyric text is ever fetched, stored or cached by the app; the stage mode button never covers the chart or blocks song navigation; the toggle is off by default and remembered per device.
- Smaller issues: don't stop for them. Add them to FIX_LATER.md (one line each) and keep going.
- After deploying to Vercel, open the live site and confirm the home page, search and one song chart still load. If this step broke any of them, roll back to the previous deployment and tell me what happened.

No assumptions. If anything comes up mid-build that we didn't settle in the grill, stop and ask me before going on. Your summary must not contain any guesses.

Done checklist (report each as done / not done):
- Lyrics button on song pages opens the chosen site with title + artist
- Small Lyrics button in stage mode and setlist play mode
- Lyrics toggle in settings, off by default, remembered per device
- Offline state handled
- CLAUDE.md note about licensed lyrics later
- Committed and pushed to GitHub with a clear message
- Deployed to Vercel and live-site check passed

Last step: once everything above is complete, open a new browser tab at a live song page with the Lyrics toggle turned on so I can test it right away.
```

---

### Q7: Lyrics from LRCLIB (admins-only test)
Status: DONE (26d61db, live 2026-11-16; audience Admins only; admin screens not checked in a signed-in browser)
Depends on: none. (Q6 was dropped; this step adds the Lyrics toggle itself. If Q5 is DONE, put the toggle next to the Numbers/Chords setting.)

```text
Estimated time: 60–90 min

Project: Broadway Book, a free, open-source web app of Nashville Number System charts for musicians playing Lower Broadway in Nashville. Read CLAUDE.md first (project brief, chart format, rules). It's the source of truth.

RULE: Grill me first. Before you write any code, interview me until we reach a shared understanding of what this prompt is supposed to accomplish and my vision for it: who it's for, how players will actually use it on stage, what "done" looks like to me, and anything here that could be read more than one way. Map the decisions as a tree. Each round, ask every question you can ask without guessing at answers I haven't given yet, numbered, each with your recommended answer, worded so "yes" accepts it. Questions that depend on an open answer wait for a later round. Look up facts in the codebase yourself and never ask me for them; only decisions come to me. Turn anything you'd otherwise assume into a question. Stop when no open decisions are left, repeat back in a few lines what you're going to build, and wait for my OK. Don't write or change any code until I confirm.

Parallel rule: I run up to 2 Claude Code sessions at once, each on a different step. Work on your own branch, step-idea-lyrics-from-lrclib-admins-only, in its own git worktree, never directly on main. Only ADD new migration files (never edit existing ones), append to FIX_LATER.md instead of rewriting it, and don't refactor files outside this step. When you're done: pull the latest main, rebase onto it, fix any conflicts, re-run all tests, then merge to main so Vercel deploys it.

Keep usage low: read only the files this step needs, no full-repo scans, no re-reading files you just wrote, short progress updates.

Goal: show lyrics from LRCLIB (lrclib.net, an open community lyrics database) inside the app, for admins only at first, without storing any lyrics on our side.

1. Read the LRCLIB API docs (lrclib.net/docs.txt) first and follow their rules: identify the app with a User-Agent that names Broadway Book and includes a contact link, send requests one at a time with a short pause, and honor 429 Retry-After. Use GET /api/get with track name, artist and (if known) duration; fall back to /api/search. No API key is needed.
2. Who sees it: admins only. Build the audience as a setting on /admin ("Lyrics: Off / Admins only / Signed-in players / Everyone"), starting at Admins only, enforced on the server, not just hidden in the UI. Lyrics never appear on public pages or anything search engines can index unless I change that setting later.
3. Storage: fetch lyrics live from LRCLIB when they're opened. Cache them only on the viewer's device (for offline use), never in our database, the repo, the search index, the open-source chart data or any export. Nothing lyric-related goes into CC BY-SA content.
4. Layout, off by default: a Lyrics toggle in the settings menu (next to the Numbers/Chords choice), remembered per device. When on: a side panel beside the chart on desktop, a pull-up drawer on phones. The chart itself stays clean and never shrinks to fit lyrics.
5. Stage mode follows the same Lyrics toggle as the song page. When on, show lyrics without shrinking the chart below readable size and without blocking next/previous song.
6. Synced lyrics: if LRCLIB has timestamped lyrics, show them as the full song text for now (no auto-scrolling sync yet). If only plain lyrics exist, show those. If nothing matches confidently, show "No lyrics found" and nothing else.
7. Safeguards: an admin kill switch (the /admin setting set to Off hides all lyrics instantly, including cached ones on next open), and a per-song "Hide lyrics" control for admins, for takedown requests. Log who hid what and when.
8. Swap-ready: put all lyrics fetching behind one small lyrics-provider module, so a licensed provider (Musixmatch or LyricFind) can replace LRCLIB later without changing the screens.
9. Update the no-lyrics rule in CLAUDE.md: charts and our database still never contain lyrics; lyrics may only be shown live from the lyrics-provider module, under the /admin audience setting.

Grill me on these too (settle each with me, don't assume):
- How should a song be matched to LRCLIB when the title or artist differs slightly: auto-pick the best match, or show admins a 'Pick the right lyrics' list the first time?
- Should the drawer on phones open half-height or full-height by default?

Checks before moving on:
- Blockers (must pass before you call this done): Only the audience set on /admin can get lyrics (enforced server-side); no lyrics in our database, repo, search index, chart data or exports; kill switch hides lyrics everywhere; LRCLIB request rules (User-Agent, pacing, Retry-After) followed; stage mode chart stays readable.
- Smaller issues: don't stop for them. Add them to FIX_LATER.md (one line each) and keep going.
- After deploying to Vercel, open the live site and confirm the home page, search and one song chart still load. If this step broke any of them, roll back to the previous deployment and tell me what happened.

No assumptions. If anything comes up mid-build that we didn't settle in the grill, stop and ask me before going on. Your summary must not contain any guesses.

Done checklist (report each as done / not done):
- LRCLIB lookup working with the required User-Agent and pacing
- Admins-only audience setting on /admin, enforced on the server
- Lyrics toggle in settings, off by default, remembered per device
- Side panel on desktop, drawer on phones, same toggle in stage mode
- Kill switch and per-song hide working and logged
- Lyrics-provider module ready for a licensed swap
- CLAUDE.md rule updated
- Committed and pushed to GitHub with a clear message
- Deployed to Vercel and live-site check passed

Last step: once everything above is complete, open a new browser tab at a live song page, signed in as an admin, with Lyrics turned on so I can test it right away.
```

---

### Q8: Send a setlist copy to another player (invite link)
Status: DONE (6e48584, live 2026-11-16; full flow tested locally with test accounts, not in your own signed-in browser)
Depends on: none. Q1 (setlist duplicate confirm) is already DONE in the same setlist code, so build on top of it.

```text
Estimated time: 45–60 min

Project: Broadway Book, a free, open-source web app of Nashville Number System charts for musicians playing Lower Broadway in Nashville. Read CLAUDE.md first (project brief, chart format, rules). It's the source of truth.

RULE: Grill me first. Before you write any code, interview me until we reach a shared understanding of what this prompt is supposed to accomplish and my vision for it: who it's for, how players will actually use it on stage, what "done" looks like to me, and anything here that could be read more than one way. Map the decisions as a tree. Each round, ask every question you can ask without guessing at answers I haven't given yet, numbered, each with your recommended answer, worded so "yes" accepts it. Questions that depend on an open answer wait for a later round. Look up facts in the codebase yourself and never ask me for them; only decisions come to me. Turn anything you'd otherwise assume into a question. Stop when no open decisions are left, repeat back in a few lines what you're going to build, and wait for my OK. Don't write or change any code until I confirm.

Parallel rule: I run up to 2 Claude Code sessions at once, each on a different step. Work on your own branch, step-idea-send-a-setlist-copy-to-another, in its own git worktree, never directly on main. Only ADD new migration files (never edit existing ones), append to FIX_LATER.md instead of rewriting it, and don't refactor files outside this step. When you're done: pull the latest main, rebase onto it, fix any conflicts, re-run all tests, then merge to main so Vercel deploys it.

Keep usage low: read only the files this step needs, no full-repo scans, no re-reading files you just wrote, short progress updates.

Goal: change the existing setlist code (don't rebuild it) so a signed-in player can send a copy of a setlist to another player's account with an invite link. The existing view-only share link stays as it is.

1. On a setlist, a "Send a copy" action creates an invite link and shows it with a Copy button (no browser dialogs). The sender texts it however they like.
2. Opening the link while signed in shows an in-app card in the recipient's setlists: setlist name, sender's display name, song count, with Accept and Decline. Accept adds a full copy to their setlists; Decline dismisses it. A badge on Setlists shows pending invites.
3. Opening the link while signed out asks them to sign in (magic link or Google) and then brings them straight to the Accept/Decline card.
4. The copy includes everything: song order, per-song key overrides and setlist notes. It's fully independent: edits on either side never affect the other. Record "Copied from [sender] on [date]" on the copy.
5. Private charts: if the setlist includes songs the recipient can't see (for example private audio-upload charts), keep their place in the order but show "Private song, not shared" instead of the chart, and tell the sender before creating the link.
6. The sender can see who accepted each link and can turn a link off at any time.
7. Works at 375px with large tap targets.

Grill me on these too (settle each with me, don't assume):
- Should an invite link work once (one recipient) or for anyone who opens it until it's turned off?
- Should invite links expire, and if so after how long?

Checks before moving on:
- Blockers (must pass before you call this done): Accepting creates an independent copy (edits never sync back); key overrides and notes copy over; signed-out recipients land on the Accept card after signing in; private songs never leak; turning a link off stops new accepts.
- Smaller issues: don't stop for them. Add them to FIX_LATER.md (one line each) and keep going.
- After deploying to Vercel, open the live site and confirm the home page, search and one song chart still load. If this step broke any of them, roll back to the previous deployment and tell me what happened.

No assumptions. If anything comes up mid-build that we didn't settle in the grill, stop and ask me before going on. Your summary must not contain any guesses.

Done checklist (report each as done / not done):
- Send a copy creates an invite link with a Copy button
- Accept/Decline card and badge for the recipient
- Signed-out flow lands on the card after sign-in
- Copy includes order, key overrides and notes, and is independent
- Private songs handled
- Sender can see accepts and turn links off
- Committed and pushed to GitHub with a clear message
- Deployed to Vercel and live-site check passed

Last step: once everything above is complete, open a new browser tab at the live setlists page so I can test it right away.
```

---

### Q13: Fix: rename only for uploaded songs
Status: DONE (5286ade, live 2026-11-16; no past player renames to review)
Depends on: none (Q2 Rename songs is DONE). Small fix, placed early.

```text
Estimated time: 15–30 min

Project: Broadway Book, a free, open-source web app of Nashville Number System charts for musicians playing Lower Broadway in Nashville. Read CLAUDE.md first (project brief, chart format, rules). It's the source of truth.

RULE: Grill me first. Before you write any code, interview me until we reach a shared understanding of what this prompt is supposed to accomplish and my vision for it: who it's for, how players will actually use it on stage, what "done" looks like to me, and anything here that could be read more than one way. Map the decisions as a tree. Each round, ask every question you can ask without guessing at answers I haven't given yet, numbered, each with your recommended answer, worded so "yes" accepts it. Questions that depend on an open answer wait for a later round. Look up facts in the codebase yourself and never ask me for them; only decisions come to me. Turn anything you'd otherwise assume into a question. Stop when no open decisions are left, repeat back in a few lines what you're going to build, and wait for my OK. Don't write or change any code until I confirm.

Parallel rule: I run up to 2 Claude Code sessions at once, each on a different step. Work on your own branch, step-idea-fix-rename-only-for-uploaded-s, in its own git worktree, never directly on main. Only ADD new migration files (never edit existing ones), append to FIX_LATER.md instead of rewriting it, and don't refactor files outside this step. When you're done: pull the latest main, rebase onto it, fix any conflicts, re-run all tests, then merge to main so Vercel deploys it.

Keep usage low: read only the files this step needs, no full-repo scans, no re-reading files you just wrote, short progress updates.

Goal: change the existing Rename songs feature (don't rebuild it).

What's happening now: the Edit name action shows on known library songs too.

What I want: renaming is only for songs a user uploaded (source: audio upload or any other user upload). On known library songs, the Edit name action doesn't show for players, and the server refuses a rename there too, not just the UI.

1. Uploaded songs: the uploader can rename their own uploads as now.
2. Known library songs: no Edit name for players. Admin handling follows my answer below.
3. Keep the rename history and old-link redirects for anything already renamed. Don't undo past renames unless I say so; list any library songs that were renamed by non-admins so I can review them.

Grill me on these too (settle each with me, don't assume):
- Can admins still rename known library songs (for example, to fix messy imported names in /admin/import), or should library names be locked for everyone?
- Should past renames of library songs by non-admins be reverted, or just listed for you to review?

Checks before moving on:
- Blockers (must pass before you call this done): Players can't rename known library songs (enforced on the server); uploaders can still rename their own uploads; past rename history and redirects still work.
- Smaller issues: don't stop for them. Add them to FIX_LATER.md (one line each) and keep going.
- After deploying to Vercel, open the live site and confirm the home page, search and one song chart still load. If this step broke any of them, roll back to the previous deployment and tell me what happened.

No assumptions. If anything comes up mid-build that we didn't settle in the grill, stop and ask me before going on. Your summary must not contain any guesses.

Done checklist (report each as done / not done):
- Edit name only on uploaded songs for players
- Server refuses renames of library songs per the rule
- Admin rule applied as chosen
- List of past non-admin library renames shown
- Committed and pushed to GitHub with a clear message
- Deployed to Vercel and live-site check passed

Last step: once everything above is complete, open a new browser tab at a live library song page and one of your uploaded songs so I can test it right away.
```

---

### Q12: Easy navigation: bottom bar, Home = all songs, uploads, cleanup
Status: DONE (137b127, live 2026-11-16; 3 demo songs deleted after approval; signed-in views not checked in your browser)
Depends on: none. Placed before Q9 and Q11 because it changes navigation on every screen and renames 'Cheat sheet' to 'Song details'; Q9 and Q11 build on top of it.
Answers already settled with Pierce (save these to DECISIONS.md under Q12): tabs Home · Setlists · Community · Settings; Home = all songs with search on top; My uploads row on Home plus an 'Uploaded' filter chip; remove the Demo filter and the demo songs; rename 'Cheat sheet' to 'Song details'; keep the song map with cleaned-up section names; bar always visible with smooth tab switches; left side rail on desktop; bar hidden in stage and play mode; Settings = Numbers/Chords + display, account, Admin link for admins.

```text
Estimated time: 90–120 min

Project: Broadway Book, a free, open-source web app of Nashville Number System charts for musicians playing Lower Broadway in Nashville. Read CLAUDE.md first (project brief, chart format, rules). It's the source of truth.

RULE: Grill me first. Before you write any code, interview me until we reach a shared understanding of what this prompt is supposed to accomplish and my vision for it: who it's for, how players will actually use it on stage, what "done" looks like to me, and anything here that could be read more than one way. Map the decisions as a tree. Each round, ask every question you can ask without guessing at answers I haven't given yet, numbered, each with your recommended answer, worded so "yes" accepts it. Questions that depend on an open answer wait for a later round. Look up facts in the codebase yourself and never ask me for them; only decisions come to me. Turn anything you'd otherwise assume into a question. Stop when no open decisions are left, repeat back in a few lines what you're going to build, and wait for my OK. Don't write or change any code until I confirm.

Parallel rule: I run up to 2 Claude Code sessions at once, each on a different step. Work on your own branch, step-idea-easy-navigation-bottom-bar-hom, in its own git worktree, never directly on main. Only ADD new migration files (never edit existing ones), append to FIX_LATER.md instead of rewriting it, and don't refactor files outside this step. When you're done: pull the latest main, rebase onto it, fix any conflicts, re-run all tests, then merge to main so Vercel deploys it.

Keep usage low: read only the files this step needs, no full-repo scans, no re-reading files you just wrote, short progress updates.

Goal: change the existing app navigation and home screen (don't rebuild features) so getting around takes one tap.

What's happening now: getting back to all songs is confusing; you have to go to Setlists and then All songs.

1. UI skills: check which design skills are installed (Impeccable is in ~/.impeccable; look in .claude/skills and ~/.claude/skills too) and use them: Impeccable's shape command to plan the navigation, then layout, adapt and polish. Follow DESIGN.md and use only its tokens. Tell me the commands you used.
2. Navigation: a bottom bar on phones and tablets with four tabs, Home · Setlists · Community · Settings, with icons and labels, always visible, the active tab highlighted, and smooth, gentle transitions between tabs (respect reduced-motion settings). On desktop, the same four tabs as a slim left side rail. Hide the bar in stage mode and setlist play mode; there, a small back/X returns to where you were. Respect phone safe areas so the bar never sits under the home indicator.
3. Home = all songs: search at the top, then a 'Recent' row and a 'My uploads' row (your uploaded songs, newest first; hidden if you have none), then the full song list with the existing filters and sort. Tapping the Home tab while on Home scrolls to the top.
4. Uploaded songs filter: add an 'Uploaded' chip to the song filters, showing songs that came from audio uploads that the viewer is allowed to see.
5. Remove the 'Demo' filter chip and delete the example/demo songs created during setup (Wagon Wheel examples etc.) from the database, plus anything that only exists for them. Dry run first: list exactly what will be deleted and wait for my OK. Don't touch any real songs.
6. Rename the 'Cheat sheet' button to 'Song details' everywhere (button, page title, setlist and stage mode references).
7. Song map: keep the line like 'V 16 · B 16 · B2 8 …' but clean it up: show real section names (Intro, Verse, Pre-chorus, Chorus, Bridge, Solo, Turnaround, Tag, Outro) with bar counts as small chips (e.g. 'Verse ·16'), and tap a chip to jump to that section in the chart. Generic labels like B, B2, B3 from the audio analysis should be mapped to real names by repeat pattern; when unsure, show them as '+ Name this section' (matching the '+ Add…' style in the Song details step) instead of a raw letter.
8. Settings tab: the Numbers/Chords choice and display settings (default view Scroll/Whole song, text size, lyrics toggle if lyrics are on for this user), account (display name, instrument, sign in/out), and an Admin link for admins only.
9. Community tab: the existing proposals/community page.
10. Check every existing page is reachable in two taps or fewer, and old links still work.

Grill me on these too (settle each with me, don't assume):
- Which icons style: simple line icons, or text-only tabs?
- Should the Community tab show a badge when there are open proposals needing your vote?

Checks before moving on:
- Blockers (must pass before you call this done): Bottom bar on phones/tablets and side rail on desktop, hidden in stage and play mode; Home shows all songs with search; demo deletion only after an approved dry run and no real songs touched; 'Cheat sheet' renamed everywhere; song map chips jump to sections; no page more than two taps away; existing links still work.
- Smaller issues: don't stop for them. Add them to FIX_LATER.md (one line each) and keep going.
- After deploying to Vercel, open the live site and confirm the home page, search and one song chart still load. If this step broke any of them, roll back to the previous deployment and tell me what happened.

No assumptions. If anything comes up mid-build that we didn't settle in the grill, stop and ask me before going on. Your summary must not contain any guesses.

Done checklist (report each as done / not done):
- UI skills used and listed
- Bottom bar / desktop side rail with Home · Setlists · Community · Settings
- Home = search + Recent + My uploads + all songs
- 'Uploaded' filter chip
- Demo filter and demo songs removed after dry run
- 'Song details' rename and cleaned song map chips
- Settings tab built
- Committed and pushed to GitHub with a clear message
- Deployed to Vercel and live-site check passed

Last step: once everything above is complete, open a new browser tab at the live home page on a phone-size window so I can test it right away.
```

---

### Q9: Whole-song view: one screen, side-by-side columns
Status: DONE (eee0f9a, live 2026-11-16; tested 3 charts x 4 sizes; tall sections continue in the next column by owner's choice)
Depends on: none. It changes stage mode, so if Q4 (stage padding) is built later, Q4 must keep this view working too.

```text
Estimated time: 60–90 min

Project: Broadway Book, a free, open-source web app of Nashville Number System charts for musicians playing Lower Broadway in Nashville. Read CLAUDE.md first (project brief, chart format, rules). It's the source of truth.

RULE: Grill me first. Before you write any code, interview me until we reach a shared understanding of what this prompt is supposed to accomplish and my vision for it: who it's for, how players will actually use it on stage, what "done" looks like to me, and anything here that could be read more than one way. Map the decisions as a tree. Each round, ask every question you can ask without guessing at answers I haven't given yet, numbered, each with your recommended answer, worded so "yes" accepts it. Questions that depend on an open answer wait for a later round. Look up facts in the codebase yourself and never ask me for them; only decisions come to me. Turn anything you'd otherwise assume into a question. Stop when no open decisions are left, repeat back in a few lines what you're going to build, and wait for my OK. Don't write or change any code until I confirm.

Parallel rule: I run up to 2 Claude Code sessions at once, each on a different step. Work on your own branch, step-idea-whole-song-view-one-screen-sid, in its own git worktree, never directly on main. Only ADD new migration files (never edit existing ones), append to FIX_LATER.md instead of rewriting it, and don't refactor files outside this step. When you're done: pull the latest main, rebase onto it, fix any conflicts, re-run all tests, then merge to main so Vercel deploys it.

Keep usage low: read only the files this step needs, no full-repo scans, no re-reading files you just wrote, short progress updates.

Goal: add a second chart layout, "Whole song", next to the current scrolling layout, on the song page and in stage mode. Change the existing chart view (don't rebuild it).

1. View switch: "Scroll" (current) or "Whole song", in the chart controls and the settings menu, remembered per device. The existing Numbers/Chords and key settings work the same in both.
2. Auto columns: in Whole song, sections flow top-to-bottom into as many columns as fit the screen (1 on a phone in portrait, 2–3 in landscape, tablet and desktop). A section never splits across two columns. Bars stay aligned within a section.
3. Fit: the text auto-sizes so the whole song fits the screen with no scrolling, down to a minimum readable size (setting, with a sensible default; respect the font cap already in stage mode). If it still doesn't fit at the minimum, split into pages: tap the right/left edge, swipe, or use PageUp/PageDown/arrow keys and Bluetooth pedals to turn pages. Show "Page 1 of 2". Never scroll in this view.
4. Page turns vs next song: in Whole song, the pedal/arrow first turns pages; on the last page, the next press goes to the next song (in setlist play mode), the same as today. Make this clear with a small "Next: [song]" on the last page.
5. Road map strip: one thin line above the chart showing the song order with section labels and repeats (e.g. "I V C V C B C x2 O"), built from the chart. When auto-scroll or audio sync knows the current section, highlight it.
6. Auto-scroll is turned off in Whole song (nothing to scroll); its controls hide.
7. Use DESIGN.md tokens for spacing and padding, so the stage-mode padding change in Q4 applies to both layouts. Re-flow on rotation and window resize without flicker.
8. Test with a short song, an average song and the longest chart in the library, at 375px portrait and landscape, a tablet, and desktop.

Grill me on these too (settle each with me, don't assume):
- What minimum text size is still readable on stage for you (the point where it switches to pages)?
- Should Whole song be the default in stage mode, or stay opt-in?

Checks before moving on:
- Blockers (must pass before you call this done): No scrolling ever in Whole song; sections never split across columns; pages turn with tap, swipe, arrows and pedals; last page goes to the next song in setlist play mode; the longest chart works; Scroll view unchanged.
- Smaller issues: don't stop for them. Add them to FIX_LATER.md (one line each) and keep going.
- After deploying to Vercel, open the live site and confirm the home page, search and one song chart still load. If this step broke any of them, roll back to the previous deployment and tell me what happened.

No assumptions. If anything comes up mid-build that we didn't settle in the grill, stop and ask me before going on. Your summary must not contain any guesses.

Done checklist (report each as done / not done):
- Scroll / Whole song switch on song page and stage mode, remembered per device
- Auto columns that fit the screen with no scrolling
- Minimum size then pages, with tap, swipe, keys and pedal
- Road map strip on top
- Tested short, average and longest charts on phone, tablet, desktop
- Committed and pushed to GitHub with a clear message
- Deployed to Vercel and live-site check passed

Last step: once everything above is complete, open a new browser tab at a live song page in stage mode, switched to Whole song so I can test it right away.
```

---

### Q11: Cheat sheet: turn 'Unclear' into 'Add…' prompts
Status: DONE (8946283, live 2026-11-16; owner and admins add for now; signed-in views not checked in your browser)
Depends on: the structure card / cheat sheet must already exist on main (it does if the Music.AI audio step shipped). If it doesn't, set this to WAITING with that reason.

```text
Estimated time: 30–45 min

Project: Broadway Book, a free, open-source web app of Nashville Number System charts for musicians playing Lower Broadway in Nashville. Read CLAUDE.md first (project brief, chart format, rules). It's the source of truth.

RULE: Grill me first. Before you write any code, interview me until we reach a shared understanding of what this prompt is supposed to accomplish and my vision for it: who it's for, how players will actually use it on stage, what "done" looks like to me, and anything here that could be read more than one way. Map the decisions as a tree. Each round, ask every question you can ask without guessing at answers I haven't given yet, numbered, each with your recommended answer, worded so "yes" accepts it. Questions that depend on an open answer wait for a later round. Look up facts in the codebase yourself and never ask me for them; only decisions come to me. Turn anything you'd otherwise assume into a question. Stop when no open decisions are left, repeat back in a few lines what you're going to build, and wait for my OK. Don't write or change any code until I confirm.

Parallel rule: I run up to 2 Claude Code sessions at once, each on a different step. Work on your own branch, step-idea-cheat-sheet-turn-unclear-into-, in its own git worktree, never directly on main. Only ADD new migration files (never edit existing ones), append to FIX_LATER.md instead of rewriting it, and don't refactor files outside this step. When you're done: pull the latest main, rebase onto it, fix any conflicts, re-run all tests, then merge to main so Vercel deploys it.

Keep usage low: read only the files this step needs, no full-repo scans, no re-reading files you just wrote, short progress updates.

Goal: change the existing structure card / cheat sheet (don't rebuild it) so missing details invite players to add them instead of saying 'Unclear'.

What's happening now: when a detail isn't known (how the song starts, how it ends, solos), the card shows yellow text like "Unclear: how the song starts isn't in the file, check by ear".

What I want:
1. Replace each 'Unclear' line with a short, friendly action in a calm style (not warning yellow): "+ Add how it starts", "+ Add the ending", "+ Add solo spots", and the same pattern for any other empty field (stops and breaks, key changes, etc.).
2. Tapping one opens a small in-app editor with quick-pick chips plus a free-text box. For example, Starts: Count-off / Drums / Guitar intro / Full band / Other. Ends: Cold stop / Fade / Ritard / Tag / Other. Solos: pick the section(s) from the song form.
3. Saving fills the line in and keeps the structure card and the chart text in sync, as they are now (one source of truth).
4. Who can add: follow my answer in the questions below. If an edit needs approval, the line shows "Suggested, waiting for approval" after saving.
5. When something was filled by a player rather than the original chart or AI, show a tiny "added by a player" note on hover or tap, so it's clear what's checked and what isn't.
6. Use the same wording anywhere else the app currently says 'Unclear' or 'Unknown' to players (except the admin review queue, where 'Unclear' stays so admins know what to check).
7. Readable and tappable at 375px.

Grill me on these too (settle each with me, don't assume):
- Who can fill these in: anyone signed in instantly, the 3-approval community edits, or only the chart owner/admins?
- Should players get a small thank-you or count (e.g. 'You've added 12 details') to encourage more?

Checks before moving on:
- Blockers (must pass before you call this done): No 'Unclear'/'Unknown' wording left on player-facing screens; admin review queue unchanged; saved details stay in sync with the chart text; edits follow the chosen permission rule.
- Smaller issues: don't stop for them. Add them to FIX_LATER.md (one line each) and keep going.
- After deploying to Vercel, open the live site and confirm the home page, search and one song chart still load. If this step broke any of them, roll back to the previous deployment and tell me what happened.

No assumptions. If anything comes up mid-build that we didn't settle in the grill, stop and ask me before going on. Your summary must not contain any guesses.

Done checklist (report each as done / not done):
- 'Unclear' lines replaced with '+ Add…' actions
- Quick-pick editor for starts, ends, solos and other fields
- Saved details sync with the chart text
- Permission rule applied (instant or approval)
- 'Added by a player' note shown
- Committed and pushed to GitHub with a clear message
- Deployed to Vercel and live-site check passed

Last step: once everything above is complete, open a new browser tab at a live song page with the cheat sheet open so I can test it right away.
```

---

### Q16: Make your own charts (tap-to-build editor)
Status: DONE (b026cd3, live 2026-11-18; editor driven at 375px locally with a test player; Send to library checked by check:charts, not in a browser)
Depends on: none. Reference photo: docs/autopilot/ref/son-of-a-preacher-man.png.

```text
Estimated time: 2–3 hours

Project: Broadway Book, a free, open-source web app of Nashville Number System charts for musicians playing Lower Broadway in Nashville. Read CLAUDE.md first (project brief, chart format, rules). It's the source of truth.

RULE: Grill me first. Before you write any code, interview me until we reach a shared understanding of what this prompt is supposed to accomplish and my vision for it: who it's for, how players will actually use it on stage, what "done" looks like to me, and anything here that could be read more than one way. Map the decisions as a tree. Each round, ask every question you can ask without guessing at answers I haven't given yet, numbered, each with your recommended answer, worded so "yes" accepts it. Questions that depend on an open answer wait for a later round. Look up facts in the codebase yourself and never ask me for them; only decisions come to me. Turn anything you'd otherwise assume into a question. Stop when no open decisions are left, repeat back in a few lines what you're going to build, and wait for my OK. Don't write or change any code until I confirm.

Parallel rule: I run up to 2 Claude Code sessions at once, each on a different step. Work on your own branch, step-idea-make-your-own-charts-tap-to-bu, in its own git worktree, never directly on main. Only ADD new migration files (never edit existing ones), append to FIX_LATER.md instead of rewriting it, and don't refactor files outside this step. When you're done: pull the latest main, rebase onto it, fix any conflicts, re-run all tests, then merge to main so Vercel deploys it.

Keep usage low: read only the files this step needs, no full-repo scans, no re-reading files you just wrote, short progress updates.

Goal: let any signed-in player create their own chart from scratch with a tap-to-build editor.

Reference: Pierce's handwritten chart photo at docs/autopilot/ref/son-of-a-preacher-man.png shows what a finished chart looks like (header with key, time, tempo; sections like Intro, Verse, Chorus, Tag, Bridge, Outro; split bars; a boxed modulation note; repeat signs).

1. 'New chart' button (Home and the Setlists tab): title, artist, key, time signature and tempo (BPM) on one short screen. Then straight into the editor.
2. '+ Add section' button: a sheet with section types (Intro, Verse, Pre-chorus, Chorus, Bridge, Solo, Turnaround, Tag, Outro, Custom name) and 'Duplicate a section' (pick any section already in the chart; the copy is placed right after it and named e.g. 'Verse 2' / 'Chorus'). Sections can be reordered by drag or move up/down, renamed and deleted (with Undo). A duplicated section is a fully independent copy: it copies everything (bars, split bars, notes, repeats) and gets the next number (Chorus 1 -> Chorus 2). Editing the copy never changes the original, and editing the original never changes the copy. Main use: build Chorus 1, duplicate it as Chorus 2, then change only what's different. Make that easy: after duplicating, open the new copy ready to edit, and lightly highlight bars that differ from the section it was copied from.
3. Entering bars: tap a section to add bars. A big on-screen number pad: 1–7, ♭ and ♯, minor (-), 7, maj7, sus, slash bass, and a 'Split bar' key for two chords in one bar (shown underlined, like the photo). Plus quick keys for hold/diamond, push, stop, and repeat (|: :|) with a 'repeat out' option. Tapping an existing bar edits it; long-press to copy, paste or delete. Bars flow in rows of 4 by default.
4. Notes: add a boxed note to any section or bar, e.g. 'Mod ↑ P.4th (1 becomes 5)', plus quick picks for key changes that update the numbers correctly after that point.
5. Live preview the whole time, using the app's normal chart rendering (dark theme, DESIGN.md tokens), with Numbers/Chords and the key picker working.
6. Saving: charts save automatically and are private to the creator by default (like uploads). A 'Submit to library' button sends it to the public library through the normal approval flow, as Unverified until approved.
7. Everything a custom chart saves is our normal chart format (CHART_FORMAT.md) and must round-trip through the parser.
8. Mobile first: works one-handed at 375px, big tap targets, no typing codes required.

Grill me on these too (settle each with me, don't assume):
- Should a duplicated section copy everything (bars, notes, repeats) or just the bars?
- When a custom chart is submitted to the library and a song with the same title and artist already exists, should it become a suggested edit to that song or a separate version?

Checks before moving on:
- Blockers (must pass before you call this done): A player can build a full chart (header, several sections incl. a duplicated one, split bars, a modulation note, a repeat) on a phone without typing codes; it saves privately and round-trips through the parser; Submit to library goes through approval; Numbers/Chords and key picker work on it.
- Smaller issues: don't stop for them. Add them to FIX_LATER.md (one line each) and keep going.
- After deploying to Vercel, open the live site and confirm the home page, search and one song chart still load. If this step broke any of them, roll back to the previous deployment and tell me what happened.

No assumptions. If anything comes up mid-build that we didn't settle in the grill, stop and ask me before going on. Your summary must not contain any guesses.

Done checklist (report each as done / not done):
- New chart flow with header fields
- + Add section with section types and Duplicate a section
- Number pad with split bars, holds, pushes, stops, repeats
- Boxed notes and key-change quick picks
- Live preview, autosave, private by default
- Submit to library through approval
- Committed and pushed to GitHub with a clear message
- Deployed to Vercel and live-site check passed

Last step: once everything above is complete, open a new browser tab at the live New chart page on a phone-size window so I can test it right away.
```

---

### Q17: Full song pop-up (stage view laid out like a paper chart)
Status: DONE (015f6ab, live 2026-11-19; Edit not checked signed in)
Depends on: Q16 (Make your own charts) must be DONE first, because this pop-up's Edit mode reuses its tap-to-build editor. Reference photo: docs/autopilot/ref/son-of-a-preacher-man.png. Pierce chose: pop-up over the song page as another version of stage view, dark theme (not paper white).

```text
Estimated time: 90–120 min

Project: Broadway Book, a free, open-source web app of Nashville Number System charts for musicians playing Lower Broadway in Nashville. Read CLAUDE.md first (project brief, chart format, rules). It's the source of truth.

RULE: Grill me first. Before you write any code, interview me until we reach a shared understanding of what this prompt is supposed to accomplish and my vision for it: who it's for, how players will actually use it on stage, what "done" looks like to me, and anything here that could be read more than one way. Map the decisions as a tree. Each round, ask every question you can ask without guessing at answers I haven't given yet, numbered, each with your recommended answer, worded so "yes" accepts it. Questions that depend on an open answer wait for a later round. Look up facts in the codebase yourself and never ask me for them; only decisions come to me. Turn anything you'd otherwise assume into a question. Stop when no open decisions are left, repeat back in a few lines what you're going to build, and wait for my OK. Don't write or change any code until I confirm.

Parallel rule: I run up to 2 Claude Code sessions at once, each on a different step. Work on your own branch, step-idea-full-song-pop-up-stage-view-la, in its own git worktree, never directly on main. Only ADD new migration files (never edit existing ones), append to FIX_LATER.md instead of rewriting it, and don't refactor files outside this step. When you're done: pull the latest main, rebase onto it, fix any conflicts, re-run all tests, then merge to main so Vercel deploys it.

Keep usage low: read only the files this step needs, no full-repo scans, no re-reading files you just wrote, short progress updates.

Goal: add a 'Full song' pop-up over the song page: another version of stage view that shows the whole chart laid out like Pierce's handwritten chart, in the app's dark theme, with an Edit mode.

Reference: docs/autopilot/ref/son-of-a-preacher-man.png. Match its layout, not its colors:
- Top-left: key, time signature (stacked 4/4) and tempo (♩ = 91). Centered: song title. Right, under the title: artist.
- Sections in song order (no merging repeats), each label underlined (Intro, Verse, Chorus, Tag, Verse 2, Bridge, Outro).
- Bars as spaced numbers, rows of up to 4. Split bars shown as the two numbers underlined together (like '4 1' underlined).
- Notes in a box (like 'Mod ↑ P.4th (1 becomes 5)'). Repeat signs |: :| with small text like 'repeat out'.
- Two columns flowing top to bottom, left then right, like the paper. More columns on wide screens, one on narrow phones in portrait. Never scroll: shrink to the minimum readable size, then pages (same rules as Whole song view).

1. Open it from a 'Full song' button on the song page and from stage mode. It opens as a full-screen pop-up over the page with a close (X) button, swipe-down to close, and the next/previous song and pedal controls of stage mode when opened from a setlist.
2. Dark theme with DESIGN.md tokens; screen stays awake like stage mode; Numbers/Chords and the key picker apply.
3. Edit mode: an 'Edit' button in the pop-up switches to the same tap-to-build editing as the Make your own charts step (tap a bar to change it, '+ Add section', duplicate a section, add a boxed note). Who can save edits follows the existing rules: your own charts save directly; library charts go through Suggest a change / 3 approvals.
4. Keep the existing Whole song view working; this pop-up is an additional view.
5. Test with the Son of a Preacher Man chart (enter it from the photo if it isn't in the library), a long song and a short song, at 375px portrait and landscape, tablet and desktop.

Grill me on these too (settle each with me, don't assume):
- Should the existing 'Whole song' view switch to this paper-chart layout too, or stay as is?
- In stage mode, should 'Full song' replace the current stage layout by default or be a button you tap each time?

Checks before moving on:
- Blockers (must pass before you call this done): Layout matches the reference (header, underlined section labels in song order, split bars underlined, boxed notes, repeat signs, two columns); never scrolls; edit permissions follow existing rules; existing Whole song view and stage mode still work.
- Smaller issues: don't stop for them. Add them to FIX_LATER.md (one line each) and keep going.
- After deploying to Vercel, open the live site and confirm the home page, search and one song chart still load. If this step broke any of them, roll back to the previous deployment and tell me what happened.

No assumptions. If anything comes up mid-build that we didn't settle in the grill, stop and ask me before going on. Your summary must not contain any guesses.

Done checklist (report each as done / not done):
- Full song pop-up from the song page and stage mode
- Paper-chart layout in dark theme
- Edit mode with tap-to-build editing
- Pedal and next/previous in setlists
- Tested on Son of a Preacher Man, long and short songs, all sizes
- Committed and pushed to GitHub with a clear message
- Deployed to Vercel and live-site check passed

Last step: once everything above is complete, open a new browser tab at a live song page, then tap Full song so I can test it right away.
```

---

### Q18: Per-song lyrics under the bar rows
Status: DONE (017d9e8, live 2026-11-19; Lyrics button not checked signed in as admin)
Depends on: none (Q7 LRCLIB lyrics is DONE). If Q17's Full song pop-up exists when this runs, add the Lyrics button there too; if not, Q17 must include it.
Answers already settled with Pierce (save to DECISIONS.md under Q18): per-song LRCLIB switch replaces the global toggle; hidden until the per-song Lyrics button is tapped; lines placed under each bar row, auto-placed from timestamps + BPM, drag to fix, saved per player as positions only; keep the admin 'Lyrics audience' (Admins only for now); remember on/off per song per player.

```text
Estimated time: 90–120 min

Project: Broadway Book, a free, open-source web app of Nashville Number System charts for musicians playing Lower Broadway in Nashville. Read CLAUDE.md first (project brief, chart format, rules). It's the source of truth.

RULE: Grill me first. Before you write any code, interview me until we reach a shared understanding of what this prompt is supposed to accomplish and my vision for it: who it's for, how players will actually use it on stage, what "done" looks like to me, and anything here that could be read more than one way. Map the decisions as a tree. Each round, ask every question you can ask without guessing at answers I haven't given yet, numbered, each with your recommended answer, worded so "yes" accepts it. Questions that depend on an open answer wait for a later round. Look up facts in the codebase yourself and never ask me for them; only decisions come to me. Turn anything you'd otherwise assume into a question. Stop when no open decisions are left, repeat back in a few lines what you're going to build, and wait for my OK. Don't write or change any code until I confirm.

Parallel rule: I run up to 2 Claude Code sessions at once, each on a different step. Work on your own branch, step-idea-per-song-lyrics-under-the-bar-, in its own git worktree, never directly on main. Only ADD new migration files (never edit existing ones), append to FIX_LATER.md instead of rewriting it, and don't refactor files outside this step. When you're done: pull the latest main, rebase onto it, fix any conflicts, re-run all tests, then merge to main so Vercel deploys it.

Keep usage low: read only the files this step needs, no full-repo scans, no re-reading files you just wrote, short progress updates.

Goal: change the existing LRCLIB lyrics feature (don't rebuild it) so lyrics are turned on per song and shown under each bar row, moving with the chart.

1. Remove the global Lyrics on/off toggle from Settings. Instead, each song (song page, stage mode, Whole song view, and the Full song pop-up if it exists) gets a small 'Lyrics' button. Lyrics stay hidden until it's tapped.
2. The choice is remembered per song, per player, across their devices (signed-in) and on the device (signed-out).
3. The admin 'Lyrics audience' setting still decides who can see the Lyrics button at all (it's Admins only now). The kill switch and per-song admin hide still work.
4. Layout: lyric lines appear under the bar row they belong to, in small text, so they scroll and page with the chart. The chart stays the main thing: lyrics never push bars off-screen in stage mode or Whole song view; the auto-fit and paging rules account for the extra lines.
5. Auto-placement: use LRCLIB's synced timestamps plus the song's BPM and time signature to estimate which bar row each line falls under. If LRCLIB only has plain lyrics, spread lines evenly across the sections.
6. Drag to fix: in an 'Adjust lyrics' mode, the player can drag a line to a different bar row. Save only the placement (line number -> bar row) per player, per song. Never store the lyric text itself; it's still fetched live from LRCLIB and cached only on the device.
7. Lyrics never show in the admin-hidden songs or when the kill switch is on.
8. Test with a song that has synced lyrics, one with plain lyrics only, and one with none (button shows 'No lyrics found' quietly), at 375px and desktop, in stage mode and Whole song view.

Grill me on these too (settle each with me, don't assume):
- When a song's lyrics are on, should a line follow the song's bar rows even after a chart edit changes the bars (re-place automatically), or keep your manual placements?

Checks before moving on:
- Blockers (must pass before you call this done): No global lyrics toggle remains; lyrics only show after tapping the per-song button and are remembered per song per player; lines sit under bar rows and move with the chart; manual placements save as positions only, never lyric text; admin audience, kill switch and per-song hide still enforced.
- Smaller issues: don't stop for them. Add them to FIX_LATER.md (one line each) and keep going.
- After deploying to Vercel, open the live site and confirm the home page, search and one song chart still load. If this step broke any of them, roll back to the previous deployment and tell me what happened.

No assumptions. If anything comes up mid-build that we didn't settle in the grill, stop and ask me before going on. Your summary must not contain any guesses.

Done checklist (report each as done / not done):
- Per-song Lyrics button everywhere charts show
- Remembered per song per player
- Lines auto-placed under bar rows from timestamps + BPM
- Adjust lyrics mode with drag to fix, saved as positions only
- Stage mode and Whole song fit rules include lyrics
- Audience, kill switch, per-song hide still work
- Committed and pushed to GitHub with a clear message
- Deployed to Vercel and live-site check passed

Last step: once everything above is complete, open a new browser tab at a live song page, signed in as an admin, then tap Lyrics so I can test it right away.
```
