# Autopilot progress

## Summary (final, 2026-11-19): every queue item is DONE

All live on broadway-book.vercel.app:
- **Q1** Duplicate song in a setlist asks first.
- **Q2** Rename songs (narrowed by Q13).
- **Q3** Clean AI drafts marked and sorted last in review.
- **Q4** Desktop layouts, roomier stage padding, My notes.
- **Q5** First-visit Numbers/Chords choice that follows signed-in players.
- **Q7** Lyrics from LRCLIB (Admins only; widen it on /admin), now per song (Q18).
- **Q8** Send a setlist copy with an invite link.
- **Q9** Whole song view, now "Full song" (Q17).
- **Q14** No disclaimers for players (firm rule + test).
- **Q10** Songs open from a setlist; per-song Edit menu.
- **Q13** Only admins and uploaders rename.
- **Q12** Bottom tab bar / desktop rail, Home = all songs, "Song details", /settings.
- **Q11** Song details "+ Add …" prompts with quick picks.
- **Q15** AI confidence % removed from everything players see.
- **Q16** Make your own charts: New chart, tap-to-build editor, "Made by me", Send to library (3 approvals, "Version by" for same-name songs).
- **Q17** Full song: the paper-chart layout everywhere, stage default, full-screen pop-up with Edit.
- **Q18** Per-song Lyrics button, lines under the bar rows, Adjust lyrics (positions only), desktop side panel switch.
- **Q6** Skipped by you.

Waiting on you: nothing.

To check by hand (signed in):
- Q16: make a chart on your phone, duplicate a section, Send to library, watch it in Community.
- Q17: Edit from Full song (and the "Leave without saving?" prompt); a real pedal in Full song.
- Q18: as admin, tap Lyrics on a song with synced lyrics, then Adjust lyrics.
- Older: Q2/Q13 admin "Edit name", Q5 sync across phones, Q8 send a copy, Q10 setlist Edit menu, Q11 "+ Add" on an upload.

Possible next items:
- Teach the tap editor to keep "# UNCLEAR" notes and pre-section parts (526 library charts still open the text editor from Full song).
- Song details on library songs, with 3-approval additions (from Q11).
- Two check scripts outgrown by the library size (check:offline, check:verify) and smaller follow-ups are in FIX_LATER.md.

## Q1: Confirm before adding a song twice to a setlist — DONE
- Commit: af40d9d on main, deployed to production (broadway-book-7ofefifml). Rollback target: broadway-book-1jhnlv7ly.
- What changed: adding a song that's already in the setlist shows an in-app question, "“Song” is already in this setlist (#N). Add it again?". Cancel is the default (focused first, amber, Escape) and changes nothing; "Add again" adds it. A new song never asks. Covers the + sheet from search rows and the song page (account and device setlists) and the setlist editor's own search box. Existing duplicates are left alone. No database change.
- Not built: photo-of-a-setlist import duplicates (that feature isn't on main).
- Checked: 256 tests, typecheck, lint and build pass. Fresh-agent review found no bugs. Locally at 375px (signed out): search sheet and editor ask, Cancel and Escape leave the list unchanged, Add again adds, a new song doesn't ask. Live: home, search, chart, stage mode, device setlist play mode, and the duplicate question from a search row.
- Not checked: the signed-in account-setlist path on the live site (the browser wasn't signed in). Please test: sign in, add a song to a setlist from search, then add it again → the question should show with its number.
- FIX_LATER: focus after Cancel; focus trap on the editor's question overlay.

## Q2: Rename songs (title and artist) — DONE
- Commit: d1d628b on main, deployed (broadway-book-7o0wxb84s). Rollback target: broadway-book-7ofefifml. Migrations 20261118100000_song_rename.sql and 20261118100100_slug_redirect_guard.sql applied to production.
- What changed:
  - "Edit name" on every song page. Admins rename at once. Signed-in players suggest a name, which goes live after 3 approvals from other players, closes after 3 rejections, and admins approve or close at once. Name suggestions are on /community.
  - An uploaded chart's owner (and admins) rename it at once from its /upload page.
  - Inline Rename in the /admin/import result and duplicate lists, the review queue rows, and the review screen header.
  - A same-name warning offers "Open it" and "Save anyway".
  - A rename gets a new web address. Old song, stage, edit and history links redirect, and device setlists and snapshot links still find the song.
  - Renames are logged (old name, new name, who, when) and shown on the history pages.
  - After a rename, publishing a chart no longer brings the old name back, and editors start from the new name. Dropbox files and uploaded audio are never touched.
- Checks: 261 tests, typecheck, lint and build pass. `npm run check:rename` passes 38 checks against the real database: who may rename, votes, rejections, admin decide, redirects, the log, the name sticking on publish, uploads, and a new song taking an old address. check:setlists, check:community and check:rls still pass. A fresh-agent review found one issue (a new song could take an old address and confuse device setlists), fixed by the second migration.
- Local: old links redirect in a real browser; Edit name and /community look right at 375px.
- Live: home, search, chart, stage mode, setlist play, history and /community load; Edit name shows signed out.
- Not checked live: the signed-in screens (admin Save, player Suggest, voting buttons, admin inline lists), because the browser was signed out. Please test: as admin, rename a test song from its page and check the old link redirects, then rename it back.
- FIX_LATER: rename notifications; offline copy keeps the old address; redirects are client-side (HTTP 200).

## Q3: Clean AI drafts: approve as is, review last — DONE
- Commit: c0bf5ba on main, deployed (broadway-book-hcejab7n4). Rollback target: broadway-book-7o0wxb84s. Migrations 20261118120000_clean_drafts.sql and 20261118120100_clean_pulled_back.sql applied to production.
- What's live now:
  - The clean rule: AI reading, zero unclear bars, 75%+ confidence.
  - An admin-only approved-as-is record (approved_by 'auto', time, exact chart, run id).
  - New charts that auto-approve or the bulk publish put live are marked when clean.
  - Review queue: clean charts sort last, with a "Clean (auto-approved)" filter chip, a "need checking / clean" count line and a "clean" label on rows.
  - Sending a chart back clears its mark.
  - Players still see only Unverified, and nothing becomes Verified.
- Checks: 262 tests, lint, typecheck and build pass. `npm run check:clean` passes 26 checks against the real database (the 75% boundary, unclear bars, nothing Verified, admin-only reads, queue order and filter, an edit drops out, send-back clears the mark, plan, mark, undo, re-run). check:auto and check:unverified still pass. The fresh-agent review found no blockers; its one useful finding (send-back kept the mark) is fixed.
- Not checked live: /admin/review screens (the browser was signed out). Please look at /admin/review/queue?f=unverified: count line, clean rows last, Clean chip.
- Dry run of the one-time pass (nothing changed):
```
run id: clean-2026-11-17 (dry run, nothing changed)
never-verified AI charts: 2432 (live 2360, waiting 72)
clean: 32   needs checking: 2400
  not_clean: 2400  not clean (unclear bars or under 75%): needs checking, unchanged
      e.g. Little Rock (Collin Raye, 60%, 11 unclear); Love You (Jack Ingram, 75%, 7 unclear); The Bottle Let Me Down (Merle Haggard, 88%, 1 unclear)
  mark_live: 32  clean, live Unverified: will be marked approved-as-is
      e.g. Friday I'm In Love (The Cure, 88%, 0 unclear); Boppin' the Blues (Carl Perkins, 88%, 0 unclear); She Couldn't Change Me (Montgomery Gentry, 92%, 0 unclear)
```
- To approve: write "Q3 dry run approved" here or in chat. The next pass then runs `npm run clean:drafts -- --apply`: it marks those 32 live charts approved-as-is, publishes nothing new and changes no chart text.
- Undo after apply: `npm run clean:drafts -- --undo --apply --run clean-2026-11-17`.
- Note: all 72 waiting drafts are "not clean", so no waiting draft will be published by this pass.
- Applied after "Q3 dry run approved" (2026-11-16): run clean-2026-11-17 marked 32 live charts approved-as-is and published 0 drafts. A second dry run shows the same 32 as "already" marked. All 32 are still published and Unverified; none became Verified.
- Owner ran the undo (2026-11-16): `npm run clean:drafts -- --undo --apply --run clean-2026-11-17` cleared all 32 marks; nothing was unpublished (the run published no drafts). The undo command works. New clean charts that auto-approve or the bulk publish put live are still marked automatically. To mark the existing ones again: `npm run clean:drafts -- --apply`.

## Q4: Stage padding, desktop layout, flags view — WAITING: pick a flags-view option
- Branch step-idea-follow-up-stage-padding-deskto (worktree ../broadway-book-wt/step-idea-follow-up-stage-padding-deskto), not merged.
- Done so far: stage mode side padding roughly doubled (12px to the 24px spacing token, or the phone's safe area if larger). Auto-fit measures inside the padding, so it still fits. Not yet checked on devices.
- Flags-view mockups: docs/autopilot/q4/flags-mockups.html (three phone screens).
  - A: by song, A–Z.
  - B: most recent first, with All / Flags / My versions filters.
  - C: in setlist order with a setlist picker, then other songs.
  - All three group your bar flags and "Just for me" versions by song; tap to jump to the bar.
- To continue: write "Q4 flags option A/B/C" here or in chat. The next pass builds that view and the desktop layouts, then stops again for the before/after desktop screenshots.

## Q5: First-visit "How do you read charts?" — DONE
- Commit: fab57c9 on main, deployed (broadway-book-h46bms5fw). Rollback target: broadway-book-hcejab7n4. Migrations 20261118140000_user_prefs.sql and 20261118140100_user_prefs_upsert.sql applied.
- What changed:
  - The first song a player opens on a device (song page, stage mode, setlist play or a shared link) asks "How do you read charts?" with big Numbers / Chords buttons, once. Devices that already chose with 123/ABC skip it.
  - The choice is the default everywhere, and the 123/ABC switch still flips it.
  - Signed in, it's saved to the account (owner-only table) and the most recent change on either side wins.
  - A gear in the top bar opens Settings, with the same choice, signed in or out.
  - While the card is open, keys and pedals don't change songs behind it.
- Checks: 267 tests, lint, typecheck and build pass. `npm run check:prefs` passes 7 checks in the real database (save twice, owner-only, no other player, signed-out blocked). The fresh-agent review found that saving a second time failed; it's fixed by the second migration and covered by the check. Local at 375px: asks on the first song, not on home, picking Chords switches the chart with no layout shift, stage asks only on a fresh device, Settings works. Live: home, search, chart, stage, setlists, setlist play load, and the card shows and closes on a fresh device.
- Not checked live: the account sync in a signed-in browser. Please test: sign in, pick Chords, then sign in on another phone; it should open in Chords without asking.
- FIX_LATER: focus trap/return for the two sheets; shared-phone sync edge case.
- Q4 update (option B picked): built on the branch (ba34813, not merged or deployed):
  - My notes page (/notes): flags plus "Just for me" versions, grouped by song, most recent first, All / Flags / My versions filters. Linked from the song page's My flags ("All my notes") and from Settings. Tapping a flag opens the song, scrolls to that bar and lights it.
  - Desktop layouts (1024px and up only):
    - Song page: chart left, info, actions and flags in a side panel.
    - Home/search: controls left, results right; the filter chips wrap.
    - Setlists: two columns.
    - Community: chart fixes and name suggestions side by side.
    - The top bar widens to match.
- Checks so far:
  - 271 tests, lint, typecheck and build pass.
  - Phone layout unchanged: on the song page and home at 375px, every measured element position on the branch matches the live site.
  - Stage mode keeps 24px between the chart and both edges at 375x812, 812x375, 768x1024 and 1280x800, with no sideways scroll; auto-fit gives 37–40px text.
  - My notes at 375px: docs/autopilot/q4/notes-375.png.
- Stop: approve the desktop screenshots at docs/autopilot/q4/desktop/index.html (before = live now, after = branch, at 1280px and 1600px). Write "Q4 screenshots approved" or say what to change. After approval: fresh-agent review, merge, deploy, live check.

## Q7: Lyrics from LRCLIB (admins only) — DONE
- Commit: 26d61db on main, deployed (broadway-book-qwgxy8osy). Rollback target: broadway-book-h46bms5fw. Migration 20261118160000_lyrics.sql applied. Audience is set to Admins only.
- What changed:
  - /admin has a "Lyrics" setting: Off / Admins only / Signed-in players / Everyone. The database enforces it; Off is the kill switch.
  - The server fetches lyrics live from LRCLIB:
    - User-Agent "BroadwayBook/1.0 (+GitHub repo link)";
    - one request at a time, 400ms apart;
    - Retry-After honored with jitter, waits capped at 10 seconds;
    - the queue fails fast when it's backed up.
  - Lyrics are never stored by us; responses are private, no-store and noindex, and the service worker skips /api.
  - Phones keep a copy for offline use. Off deletes every saved copy on the next open, and a hidden song or no match deletes that song's copy.
  - Settings has a Lyrics toggle (off by default), shown only to players the audience includes.
  - Desktop (1280px and up): a side panel beside the chart; the page and stage mode make room, so the chart isn't covered.
  - Phones: a "Lyrics" button opens a half-height drawer (drag up or tap Full); next song and pedals still work.
  - Admins can hide a song's lyrics and use "Wrong lyrics? Pick another" (stores the LRCLIB id only); every change is logged.
  - lib/lyrics/provider.ts is the single swap point for Musixmatch or LyricFind later.
  - The CLAUDE.md lyrics rule is updated.
- Checks:
  - 271 tests, lint, typecheck and build pass.
  - `npm run check:lyrics` passes 20 checks in the real database: every audience level for signed-out visitors, players and admins; hide and pick admin-only and logged; players can't read the log; no lyric-text columns.
  - Locally: signed-out gets "off" with no-store and noindex. With the audience briefly set to Everyone (the live site didn't have the code yet), LRCLIB matched Wagon Wheel and Beer For My Horses to the right records; the setting went back to Admins only.
  - Drawer (phone stage) and desktop panel checked with placeholder text: the chart is readable, nothing overlaps, no sideways scroll. Screenshots: docs/autopilot/q7-stage-drawer-375.png and q7-song-panel-1440.png.
  - The security review found no access bypass; its three findings (an upstream failure wiping phone copies, an unbounded 429 wait, the kill switch clearing only one song) are fixed.
  - Live: home, search, chart, stage, setlists, setlist play and community load; /api/lyrics signed out returns "off".
- Not checked live: the admin experience in a signed-in browser. Please test: sign in as admin, open Settings, turn Lyrics On, open a song. Expect the panel or drawer, Hide, and Pick another.
- FIX_LATER: rate limit /api/lyrics before widening the audience; the stage Lyrics button doesn't auto-hide with the other controls yet.

## Q8: Send a setlist copy (invite link) — DONE
- Commit: 6e48584 on main, deployed (broadway-book-w3c42xqwt). Rollback target: broadway-book-qwgxy8osy. Migration 20261118180000_setlist_invites.sql applied.
- What changed:
  - "Send a copy to a player" panel on your setlists: makes a link with a Copy button. Each link is for one player and works for 7 days. The panel lists each link (waiting / accepted by X on date / turned off / expired) with a Turn off button.
  - If the setlist has your private uploads, it tells you before making the link; they show as "Private song, not shared".
  - Opening the link: signed out, a sign-in card brings you straight back; signed in, an Accept / Decline card shows the setlist name, sender and song count (never song titles). Waiting invites also show on /setlists, with a badge on Setlists.
  - Accept makes your own independent copy (order, keys, notes), marked "Copied from X on date".
  - The view-only share link is unchanged.
- Checks:
  - 271 tests, lint, typecheck and build pass.
  - `npm run check:invites` passes 26 checks in the real database: copy independent both ways; keys and notes copied; a link works once; turned-off and expired links refuse; private songs never shown; preview has no titles; waiting and decline work; the sender sees who accepted.
  - Locally with two throwaway test accounts (deleted afterwards): sign-in card, Accept card, /setlists card and badge, accept to the copy with key Bb and the note, the sender's "Accepted by", new link, turn off. Screenshots: docs/autopilot/q8-invite-card.png and q8-sender-panel.png. Dates fixed to local time.
  - The fresh-agent review approved with no bugs.
  - Live: home, search, chart, stage, setlists, setlist play and the invite page load.
- Please test: from your setlist, Send a copy, text the link to a second account, and accept it there.

## Q4: Stage padding, desktop layout, flags view — DONE
- Commit: 3436c74 on main, deployed (broadway-book-b71m8sm4z). Rollback target: broadway-book-w3c42xqwt. No database change.
- The owner approved the desktop screenshots. The branch was rebased over Q5, Q7 and Q8 (conflicts in Settings, SongView and FIX_LATER resolved, keeping both sides).
- The fresh-agent review found that search results could sit under the home footer on desktop; fixed. Its smaller notes are fixed too:
  - My notes waits for both your flags and your versions before showing anything;
  - flags on removed songs are counted, not linked;
  - the jump re-runs when your own version loads in, then clears the hash.
- Checks:
  - 275 tests, lint, typecheck and build pass.
  - Phone layout still identical to live at 375px after the rebase.
  - Live: home, search, chart, stage, setlists, setlist play, community and /notes load; the song page at 1280px shows the chart left and the panel right, with no sideways scroll.
- FIX_LATER: /notes offline; stage Lyrics button auto-hide; flag jump offline.

## Q9: Whole-song view — DONE
- Commit: eee0f9a on main, deployed (broadway-book-beqamjg8b). Rollback target: broadway-book-b71m8sm4z. No database change.
- What changed:
  - "Scroll / Whole song" switch in the chart controls and Settings (remembered per device). Scroll is unchanged; measured identical to live.
  - Stage mode and setlist play:
    - sections flow into as many columns as fit and never split, at the largest size that fits (up to 75px);
    - below 24px (a setting: 20/24/28/32) it pages: pedal, arrows, Space, swipe or tap an edge;
    - "Page 1 of 3" shows, and "Next: song" appears on the last page, where the next press goes to the next song;
    - auto-scroll and the text-size slider are off.
  - Song page: sections in ~13em columns (2 on desktop); the page scrolls.
  - A road map strip ("I V C Turn V2 C2 B C3 O") sits above the chart.
- Tested: short (I Fall to Pieces), average (Don't Talk Back to Me) and longest (Footloose) charts at 375x812, 812x375, 768x1024 and 1280x800.
  - No scrolling and no sideways overflow anywhere.
  - Sizes 24–61px, 1–4 columns, pages only where needed.
  - Keys, pedals, swipes and edge taps turn pages and then change song; two fast presses both count.
  - The one split section is Footloose on a phone held sideways (a section taller than the screen at 24px); the owner chose "continue in next column".
- Checks: 277 tests, lint, typecheck and build pass. The fresh-agent review found no blockers; its four small items are fixed. Live: all main pages load, and Whole song in stage on Footloose gives 24px, Page 1 of 3, the road map, and no scroll.
- FIX_LATER: nothing lights the road map's current section yet.

## Q14: No disclaimers for players — DONE
- Commit: bcce7a5 on main, deployed (broadway-book-ebz18ts7n). Rollback target: broadway-book-beqamjg8b. No database change.
- What changed:
  - Firm rule near the top of CLAUDE.md.
  - Removed "Not yet checked… Play it by ear" from the song page, plus the badge's tooltip.
  - Search legend now says "Unverified".
  - Removed "check it by ear" from uploaded and shared charts and the print view, and "Check every bar by ear" from the upload result.
  - "Draft chart" became "chart" ("Make chart", "Your chart").
  - The upload builder's notes no longer say "check by ear" or "check the key".
  - Unknown start/ending/solo rows in Song details show nothing (Q11 adds "+ Add…" next).
- Kept: the Unverified badge, "NN% sure", unclear-bar markings, all admin screens (no changes under app/admin, lib/ai, lib/review).
- Test: lib/design/no-disclaimers.test.ts scans app/, lib/ and public/ (admin, AI prompts and review excluded) for 19 banned patterns. 280 tests pass. The fresh-agent review approved; its one leftover ("check the key") is fixed.
- Live: no banned wording on home, song, stage, setlists, play or community. The song page still shows Unverified and "75% sure".

## Q10: Open songs from a setlist + per-song Edit menu — DONE
- Commit: 339731d on main, deployed (broadway-book-8o910c6f0). Rollback target: broadway-book-ebz18ts7n. No database change.
- Cause: in the setlist editor the song name was plain text, so there was nothing to tap.
- What changed:
  - Tapping a song opens it in play mode at that song, with the setlist's key and note; next/previous follow the setlist order. Shared view-only setlists open at the tapped song too.
  - Rows show the song, a "Key: X" badge and the note preview, plus an Edit (⋯) button.
  - The Edit menu has: note, key in this setlist (the chart is untouched), move up / down, open in stage mode from this song, and remove (in-app confirm, then Undo).
  - Drag to reorder is unchanged. Changes save as before (autosave).
- Checks: 280 tests, lint, typecheck and build pass. Locally at 375px on a device setlist: the note and key show on the row and are saved; move up; remove confirm, then Undo restores it; opening #2 starts there ("2 of 3 · Next: Footloose") and arrows move in order. The fresh-agent review found no blocking bugs; accessibility labels and a double-tap guard were added.
- Live: all main pages load; tapping a song on a device setlist opens it.
- FIX_LATER: focus handling in the Edit sheet; Undo keeps only the last removal.

## Q13: Rename only for uploaded songs — DONE
- Commit: 5286ade on main, deployed (broadway-book-qen3sijnd). Rollback target: broadway-book-8o910c6f0. Migration 20261118200000_rename_uploads_only.sql applied.
- What changed:
  - Players can't rename or suggest names for known library songs; the database refuses (propose_rename and vote_rename now raise).
  - Admins still rename library songs (song page, /admin lists); uploaders still rename their own uploads from their upload page.
  - "Edit name" shows only for admins, or on your own upload.
  - The /community name-suggestions column and its code are removed.
  - Rename history and old-link redirects are unchanged.
- Review list: /admin "Library names changed by players". There were none: no renames had happened yet and no suggestions were open.
- Checks: `npm run check:rename` (player suggestion and vote refused, admin rename works, review list admin-only), 280 tests, lint, typecheck and build pass. The fresh-agent review found no bugs; the dead code it spotted is removed.
- Live: the main pages load; signed out, a library song shows no "Edit name"; /community has no name suggestions.
- To check yourself: as admin, "Edit name" still shows on a library song; on your own upload's page it shows too.

## Q12: Easy navigation — WAITING: approve the demo-song dry run
- Built on branch step-idea-easy-navigation (137b127), not merged or deployed. Built by a subagent with the Impeccable design skill (shape, then layout / adapt / polish guidance), using DECISIONS.md as the answers.
- What it does:
  - Bottom bar on phones and tablets (Home · Setlists · Community · Settings, line icons + labels, active tab amber, gentle fade that respects reduced motion, safe-area padded); a slim left rail on desktop.
  - Hidden in stage and setlist play. Community badge = suggestions waiting for your vote; Setlists badge = invites.
  - Home: search, Recent, My uploads (hidden if none), then All songs / Artists with filters and sort.
  - New "Uploaded" chip; the Demo chip is gone.
  - "Cheat sheet" is now "Song details" everywhere. The song map uses chips like "Verse ·16" that jump to the section; unsure labels show "+ Name this section".
  - New /settings page (works offline) with Numbers/Chords, display, lyrics, account and the Admin link.
- Checks: 290 tests, lint, typecheck and build pass. Checked at 375, 768 and 1280 signed out: the bar or rail shows, the active tab is right, stage and play hide it. Screenshot: docs/autopilot/q12-phone.png.
- Not checked yet: signed-in views (My uploads, badges, the account section, song-map chips on an upload), the desktop lyrics panel, and the home-indicator safe area on a real iPhone.
- Demo dry run (docs/autopilot/q12-demo-dry-run.txt): 3 demo songs (Lower Broadway Shuffle, Printers Alley Blues, Wagon Wheel) and their 3 chart versions. 0 setlists, flags or other data use them; the other 2,476 songs are untouched.
- To continue: write "Q12 dry run approved". Then: delete the 3 demo songs, fresh-agent review, merge, deploy, live check.
- Q12 finished (2026-11-16): "Q12 dry run approved" in chat. Deleted exactly the 3 demo songs (wagon-wheel, printers-alley-blues, lower-broadway-shuffle) and their 3 chart versions; 0 setlists affected. The fresh-agent review found no bugs (290 tests). Merged 137b127 and deployed (broadway-book-7yz8eujo4); rollback target broadway-book-qen3sijnd. Live: the tab bar shows on home and song pages and is hidden in stage; /settings loads; /songs/wagon-wheel is gone (404). FIX_LATER: tapping Home on Home doesn't clear an active search or filter.

## Q11: Song details "+ Add…" prompts — DONE
- Commits 7fc10e3 + 8946283 on main, deployed (broadway-book-mewo9ksgf). Rollback target: broadway-book-7yz8eujo4. Migrations 20261118220000_song_detail_adds.sql and 20261118220100_song_detail_adds_tighten.sql applied.
- Built by a subagent from DECISIONS.md. You decided: Song details exists only on private uploads, so the owner and admins add, instantly; other players don't see "+ Add" for now.
- What changed:
  - Calm "+ Add" prompts with quick-pick chips plus free text (5 words max, no lyrics), saved as ordinary chart cues and tags (round-trip tested).
  - An "added by a player" note, and a count on your profile (only real "+ Add" saves, once per song and field).
  - Read-only views show nothing for missing fields. Admin review keeps "Unclear".
- Checks:
  - 303 tests, lint, typecheck and build pass. `npm run check:details` passes in the real database.
  - The fresh-agent review found that the count could be gamed and that a repeat save could add a stop or key change twice; both are fixed.
  - Live: the main pages, /settings and /profile load; no player-visible "Unclear" or "by ear".
- Not checked in a browser: the "+ Add" editor itself (needs a signed-in upload owner).

## Q15: Remove the AI confidence % from player screens — DONE
- Commit: be25a68 on main, deployed (broadway-book-5fewmrbva). Rollback target: broadway-book-mewo9ksgf. Migration 20261119100000_revision_confidence_hidden.sql applied after the deploy (players can no longer read revisions.ai_confidence).
- Removed from the song page ("NN% sure"), the My uploads list and the upload workspace. Admin, review and import screens keep it. The upload confidence is still saved, just not shown.
- The CLAUDE.md rule now says: the Unverified badge and unclear marks, yes; the confidence score, never. The no-disclaimers test now catches confidence wording.
- Checks: 302 tests, lint, typecheck and build pass. check:review now passes fully. The fresh-agent review found no issues. Live: the main pages load; the song page shows Unverified and no "% sure".

## Q16: Make your own charts (tap-to-build editor) — DONE
- Commits 7e0896e (build), 57d318c + 5b575be (review fixes), b026cd3 on main, deployed (broadway-book-bp83ub193). Rollback target: broadway-book-5fewmrbva. Migration 20261119120000_made_charts.sql applied before the merge (the app reads work without it, so order was safe).
- New chart (/make): title required; artist, key, time and BPM optional (Tap tempo); offers the library song's key when title + artist match. Buttons on Home (signed in), the Setlists tab, and a setlist's Add songs (adds it to the end of that setlist).
- Editor (/make/[id]): + Add section (9 types + custom name), Duplicate (full independent copy, next number, opens ready to edit, changed bars lit), move up/down, rename, repeat count, delete with Undo. Number pad 1–7, ♭ ♯, −, 7, maj7, sus, / bass, Split, Hold, Push, Stop, More, |: :| with "repeat out". Long-press a bar to copy/paste/delete/add a note. Boxed notes (6 words max) and 8 key-change picks ("Mod ↑ P.4th (1 becomes 5)"); numbers stay as typed. Live preview with Numbers/Chords and the key picker. Autosaves, private.
- "Made by me" shelf on Home; made charts work in search, setlists, stage and offline. Admin-made charts are shared between admins like uploads.
- Send to library: locks the chart (Withdraw button), shows in Community as "New song", 3 approvals from other players (admins at once), counts as one of the 5 open suggestions, live as Unverified. Same title + artist: a separate entry with "Version by <name>" ("a player" if no name). Withdrawn or rejected: hidden again, private again. Private autosaves never become public history; only the approved text does. Cap 500 private charts.
- Chart format additions (docs/CHART_FORMAT.md, parser, serializer, round-trip tests): custom sections ["Name"], repeat signs |: :| and :|"repeat out", boxed notes "[...]", charts with no key.
- Review (fresh agent): fixed a policy that let signed-in players read another player's waiting chart row (it could be added to setlists), hid private drafts from public history, made approval read the key from the header only, hid withdrawn/rejected submissions.
- Checks: 331 tests, lint, typecheck and build pass. check:charts (new), community, uploads, rls, roles, rename and details pass. check:offline (3) and check:verify (1) fail only because those scripts were outgrown by the 2,365-song library (noted in FIX_LATER, not caused by Q16).
- Live: home, search (typo "preachr man"), Son of a Preacher Man chart, stage mode and setlist play mode load. Signed-out /make goes to sign-in. The editor was driven at 375px on a local server against the live database with a throwaway test player (deleted after): library key offer, Chorus with a split bar, Duplicate to Chorus 2 with a changed bar lit, Chords view (E/A), and a P.4th key change note. Send to library was checked by check:charts, not in a browser (it would have posted to the real Community).
- To test (signed in): make a chart on your phone, duplicate a section, send it to the library and watch it in Community.

## Q17: Full song (paper-chart layout, pop-up, stage default) — DONE
- Commits 3c739e7 (build), 6357aa5 + 015f6ab (review fixes and your three answers) on main, deployed (broadway-book-onptg2cn5). Rollback target: broadway-book-hbcq5gwqy. No database changes.
- Whole song and Full song are one view, "Full song", laid out like your paper chart: key, stacked time and ♩ = tempo top left; title centered with the artist under it; underlined section names in song order (Verse 2, Chorus 2, custom names); split bars underlined; boxed notes; repeat signs; columns top to bottom; never scrolls in stage (keeps Whole song's sizing, pages and pedals). The road map strip is gone (the header and labels replace it).
- Stage opens in Full song unless the player picked Scrolling (Settings and the switch keep "Scrolling"). The song page shows the paper layout when Full song is picked. A "Full song" button opens a full-screen pop-up (✕, Escape, swipe down or phone Back close it; screen stays awake; Numbers/Chords and key in the Aa panel). Setlist play opens in Full song with next/previous and pedals.
- Edit (signed in) opens the tap editor on the shown chart: your own charts save directly; library charts "Just for me" or "Suggest for everyone"; saves keep the chart's own layout so voters see only real changes. About 526 library charts with parts the tap editor can't keep yet get a link to the text editor instead.
- Review fixes: Edit could have dropped comments or pre-section parts of library charts (now guarded), Suggest was on with no change, a stray "Next:" in the pop-up, focus handling, a hold-sheet swipe that skipped songs while pages remained, no ✕ on the format-error screen.
- Checks: 344 tests, lint, typecheck and build pass. Live: home, search (typo), Son of a Preacher Man song page in Full song, the pop-up (Page 1 of 2, matches the photo), phone Back closes it, stage in Full song, setlist play in Full song with Next.
- Note: players who had chosen Scrolling before this update weren't stored as a choice, so stage opens them in Full song once; they pick Scrolling again.
- Not checked live: Edit and its unsaved-changes prompt (needs sign-in), tablet/landscape on a real device, a real pedal.

## Q18: Per-song lyrics under the bar rows — DONE
- Commits ed6d4ea (build) + 017d9e8 (review) on main, deployed (broadway-book-6jzve15gx). Rollback target: broadway-book-onptg2cn5. Migration 20261119130000_lyrics_per_song.sql applied before the merge (table lyrics_song_prefs: on/off + line-to-row numbers only, owner-only; lyrics_mine / lyrics_save_mine; user_prefs.lyrics_panel; lyrics_song() no longer tells non-admins a song is hidden).
- The global Lyrics toggle is gone from Settings. Each library song has a Lyrics button (song page, stage, setlist play, Full song pop-up), only for the Lyrics audience (still Admins only). Lyrics stay hidden until tapped; on/off is remembered per song per player (phone + account, newest wins; works offline and syncs later).
- Lines sit under the bar row they belong to (from LRCLIB timestamps + BPM + time signature; even spread over the bar rows for plain lyrics or no BPM; repeated sections stack every pass). Stage and Full song fit and paging count the lines.
- "Adjust lyrics" on the song page: drag a line, or tap it and use ▲ ▼; saves only line-to-row numbers (the database refuses anything that could hold text). Moved lines stay where their row still exists after a chart edit; others re-place automatically. A different LRCLIB match starts over.
- Desktop (1280px+): a "Side panel" switch next to the button opens the old panel too. Phones: lines only (the drawer is gone). Hidden songs read "No lyrics found" to non-admins; admins see "Lyrics hidden" with the controls.
- Checks: 358 tests, lint, typecheck and build pass. check:lyrics-placements (new), lyrics, prefs, rls, roles and charts pass; the Lyrics audience setting is back at Admins only after the checks.
- Live: home, search, song page, stage, setlist play and Settings load; signed out there's no Lyrics button and /api/lyrics answers "off".
- Not checked live: the Lyrics button itself (admins only; I can't sign in as you). Test it signed in as admin: tap Lyrics, then Adjust lyrics. Real LRCLIB placement hasn't been seen by anyone yet.
