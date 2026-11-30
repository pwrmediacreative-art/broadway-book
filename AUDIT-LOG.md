# Audit log

Baselines, trials, results, failed ideas and why. Newest first.

## 2026-11-30: first full audit

Backup: `~/dev/_audit/backups/broadway-book-2026-11-30/` (CLAUDE.md, FIX_LATER.md, PRODUCT.md, PORTFOLIO.md, LESSONS.md).

**Baseline** (database, read-only): 2,365 charts live, 5 Verified, 72 drafts, 161 live charts with no key,
2 accounts (both admins), 0 sign-ins in the last 7 days, 0 suggestions / votes / confirmations,
4 setlists, AI spend $58.54 of $80. No visitor counting.

**Health:** OK.
- Live site: home, typo search ("frends in low" finds Friends In Low Places), chart page, setlists,
  community, settings all load; no console errors. Last deploy 2026-11-21 Ready; Vercel is connected to GitHub.
- 595 tests pass, type check clean (after `npm ci`; the main folder had no installed packages).
- Missing: `/sitemap.xml` and `/robots.txt` return 404, so Google can't list the charts.
- Content gap: "Wagon Wheel" is not in the catalog; "Tennessee Whiskey" is only under George Jones (Stapleton's version is the one played).

**Rulebook:**
- Removed 10 stale FIX_LATER lines for things already built (offline, setlists, typo-tolerant search,
  `songs.updated_at` trigger, auto-deploy, admin "Coming soon" cards, server-side chart check on suggestions,
  setlist next-song order, offline home page) or ruled out by design (light mode).
- Skill autopilot says "never wait on Pierce"; CLAUDE.md says ask first and wait for an OK. The skill's own
  ground rule says project rules win, so CLAUDE.md wins. No decision needed.
- CLAUDE.md is very long (~30 KB, read on every session) against its own "keep usage low" rule. Fix-later, not changed.

**Strategy:** the plan is right for the product but stuck at the launch step: 18 features built, 0 players.
Kill line not hit (the app has never been shown to players). Recommend: freeze new features until 25 players.

**Changes made (Pierce OK'd in chat):**
- Visitor counting: Vercel Web Analytics in the root layout (commit 581b005). A data source, not a trial.
  Checked live: the counter script loads on chart pages.
- **Trial 1, sitemap + robots** (commit 581b005, live 2026-11-30): `/sitemap.xml` lists 2,366 pages,
  `/robots.txt` keeps admin/private/share-link pages out. Baseline: 0 visits from Google (no counting before today).
  Judge on 2026-12-14 in Vercel Analytics > Referrers (google.com). Keep if Google sends any visits
  to chart pages; with no players yet, "it happened" is the bar (SUCCESS.md trial window).
- Removed 34 old worktree folders (merged, no unsaved work; ~5.8 GB). Branches kept. Kept 2 with unsaved files:
  `broadway-book-wt/step-ai-reading-handwritten` (untracked `scripts/ai-bakeoff.ts`) and `.claude/worktrees/zealous-dhawan-e1501a`.
- Committed `docs/autopilot/` and `.impeccable/config.json` after checking every screenshot: test accounts
  and placeholder lyrics only, no emails.

**Waiting on Pierce:**
- Own sign-in email sender (e.g. Resend, free): answered "not yet" 2026-11-30. Needed before inviting players.
- Bold trial, not started: "invite your band": owners verify the 20 songs they play most, then hand the link to 3 bands.

**60-day check:** no kept changes yet.

## Failed ideas

None yet.
