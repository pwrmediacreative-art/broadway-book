# Broadway Book: how the project flows

Written by the audit, 2026-11-30. Numbers from the live database and the live site that day.

## Steps, start to result

| # | Step | Tools | Time | Cost | State |
|---|---|---|---|---|---|
| 1 | Scanned PDFs (one per song) sit in the co-owner's Dropbox | Dropbox | done | free | 2,663 files found |
| 2 | Scan Dropbox into the import list | `/admin/import`, `lib/dropbox` | minutes | free | done |
| 3 | AI reads each PDF into chart text | Claude API (`lib/ai`) | one day (Nov 13) | $58.54 for 2,438 (~2.4¢ each) | 2,437 ok, 1 needs a human |
| 4 | Publish: auto-approve + bulk publish as Unverified | DB functions, `npm run publish:unverified` | done Nov 16–17 | free | 2,365 live; 72 drafts left |
| 5 | Admin checks a chart against its PDF → Verified | `/admin/review` | a few minutes per chart | owner time | **5 of 2,365 verified** |
| 6 | Players find the app | nothing yet | — | — | **0 players; no sitemap, no visitor counting, no invite plan** |
| 7 | Player searches, opens a chart, plays it on stage (offline, any key, setlists) | the app | seconds | free | works (checked live 11-30) |
| 8 | Players fix charts: suggestions, 3 approvals, "it's right" taps | `/community` | — | free | built, never used (0 rows) |

Build loop behind it all: owner picks an item → Claude Code "autopilot" (docs/autopilot/) asks
questions, builds on a branch, tests, deploys to Vercel from `main`, checks the live site.
18 items shipped Nov 13–21.

## Where work piles up

1. **Step 6: nobody is using it.** Every step up to 5 is done; the app has never been put in front of players.
2. **Step 5: Verified.** 2,360 charts wait on two admins. At today's pace (5 in two weeks) this never finishes; it has to be driven by what players open most, not done in bulk.
3. **Sign-in email.** Supabase's built-in sender allows only a few sign-in emails an hour (FIX_LATER), which breaks the first day of real invites.

## Skills

| Skill | Status |
|---|---|
| impeccable (design system, DESIGN.md) | used |
| superpowers brainstorming / grilling ("ask questions first") | used in every autopilot item |
| build:supabase, vercel deploy | used |
| verification-before-completion, code review agents | used (each queue item had a fresh-agent review) |
| marketing:launch, marketing:community-marketing, marketing:programmatic-seo, marketing:seo-local-business | **unused: this is the missing step 6** |
| marketing:analytics | **unused: no visitor counting** |
| project-success-audit | first run today |
| Video/social/ad skills | not relevant here |

## Other facts

- 37 git worktrees (old build branches) still on disk next to the main folder, all already merged.
- `docs/autopilot/` (queue, progress, decisions) and `.impeccable/config.json` changes are not committed.
- Tests: 595 pass. Type check clean. Last deploy 2026-11-21, Ready.
