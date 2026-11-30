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

**Trials started:** none. Every candidate needs a code change, and CLAUDE.md requires an OK first. Proposed to Pierce:
1. Visitor counting (Vercel Web Analytics). Needed as a data source, not judged.
2. Sitemap + robots so Google lists every chart page. Baseline: 0 search visitors (unknown until 1 is on).
3. Bold one: an "invite your band" launch: 20 most-played songs Verified, then hand the link to 3 bands.

**60-day check:** no kept changes yet.

## Failed ideas

None yet.
