# Broadway Book: what success means

DRAFT: written by the audit, edit any line. (2026-11-30)

## Finish line

**300 working Broadway musicians use it every week by 2027-06-30**, and the charts they open
most are Verified.

Why 300: about 100 stages on Lower Broadway run roughly 16 hours a day, which takes
"a thousand or more" working musicians (news estimate). 300 weekly players is about 30% of them.
[ASSUMPTION: 1,000 players is the real pool; nobody publishes an exact count.]

## Where it stands today (baseline, 2026-11-30, from the database)

| Number | Today |
|---|---|
| Charts live | 2,365 |
| Charts Verified | 5 (0.2%) |
| Drafts still waiting for review | 72 |
| Live charts with no key set | 161 |
| Accounts | 2 (both admins) |
| Players who signed in, last 7 days | 0 |
| Suggestions / votes / "it's right" taps | 0 / 0 / 0 |
| Setlists | 4 (6 songs, all admin) |
| Site visitors per week | unknown: no visitor counting yet |
| AI reading spend | $58.54 of the $80 cap (2,438 PDFs) |

## Checkpoints

| By | Checkpoint | Data source |
|---|---|---|
| 2026-12-31 | Ready to invite: own email sender for sign-in links, visitor counting on, 20 most-played songs Verified | Supabase auth settings; Vercel Analytics (**needs a data source**); `songs.verified_at` |
| 2027-01-31 | 25 non-admin players signed in; 50 charts Verified | `auth.users`, `profiles`; `songs` |
| 2027-03-31 | 100 players signed in, 40 active in the last 7 days; first 10 community suggestions merged | `auth.users.last_sign_in_at`; `proposals` |
| 2027-06-30 | 300 weekly players; 250 Verified; Google sends visitors to chart pages | Vercel Analytics (**needs a data source**); Google Search Console (**needs a data source**) |

Signed-out players can't be counted without visitor counting, so turning that on is the first
checkpoint, not an extra.

## Benchmarks

- Pool: ~100 stages, 40+ clubs, "a thousand or more" musicians on long shifts (Tennessean via Yahoo News; Premier Guitar).
- No public user numbers found for other Nashville Number System chart apps. **Needs a benchmark source.**

## Limits

- Money: free hosting tiers; AI reading capped at $80 total (`MAX_AI_SPEND_USD`). Any new paid service needs Pierce.
- Pierce's time: about 2 hours a week. [ASSUMPTION]
- The owner + co-owner are the only admins; Verified needs one of them per chart.
- Hard rules in CLAUDE.md (no lyrics stored, no disclaimers for players) are never traded for growth.

## Trial window

14 days per trial, but only once there are at least 25 active players. Below that, judge a
trial on whether it happened (shipped, players invited), not on percentages.

## Kill line

If by **2027-03-31** fewer than 25 non-admin players have signed in **after** the app was
actually shown to Broadway musicians, stop adding features and decide: keep it as the owners'
own band tool, or stop. Never shown to players does not count as hitting the kill line.
