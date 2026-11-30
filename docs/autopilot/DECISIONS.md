# Autopilot decisions

Answers from the Phase 1 grill (2026-11-15). These replace each step's "grill me first" rule.

## Whole run
- Live checks of signed-in pages: the owner signs in as admin on the live site in Claude's built-in browser before GO. Claude reuses that session and never signs out.
- Database rollback on a FAILED step: add a new undo migration that drops only what the step added. Existing data is never touched.
- Real Claude API calls during the run: none (no test scans). The paid AI reading batch stays off-limits.
- Loop style (autonomous-loops, sequential pipeline): the run happens in this session. Each step goes: build, then a cleanup and review pass by a fresh subagent that didn't write the code, then all tests, merge, deploy and the live check. PROGRESS.md carries notes between steps. Limits: one fix try per failing blocker, then FAILED; about 2.5 hours per step. Goal: finished by the next morning with nobody watching.

## Step 1: Design system (SKIPPED, already built)
- Built in 6ecbf39 with Impeccable 4.8.0. Its grill answers are already recorded in DESIGN.md: Geist + Atkinson Hyperlegible, one amber accent, dark everywhere.

## Step 2: Photo of a set list to a setlist
- Model: Claude Opus 5.5 (`claude-opus-5-5`), about 3–5 cents per photo. Server only, using the existing ANTHROPIC_API_KEY.
- Daily limit: 5 scans per signed-in user per day (admins too).
- Spending cap: $5 per month for all scans together (MAX_SCAN_SPEND_USD, code default 5), resetting on the 1st.
- Signed-out visitors: must sign in to scan. They see a sign-in prompt and a link to build a device setlist by hand.
- HEIC: heic2any (MIT), loaded only when a HEIC file is picked.
- Testing: no real API calls. The full flow (photo, review screen, create setlist) is proven locally against a saved mock model reply. Live, check the button, camera input, limit messages and errors. PROGRESS.md marks real reading as "not checked: needs the owner's first real scan".

## Step 3: Verified / Unverified (SKIPPED, already built)
- Built in 2cc7aa3: Unverified charts show to everyone with a label, a community merge clears Verified, and only admins verify.

## Step 4: Auto-approve (SKIPPED, already built)
- Built in 7ca878b and 30407da. Live at a 65% cutoff with up to 5 unclear spots.
- The 375px check of the admin screens that never ran is folded into step 6.

## Step 5: Song not found, suggest outside sites
- Suggestion source: MusicBrainz. Limit 1 request per second per IP. User-Agent `BroadwayBook/1.0 ( https://github.com/pwrmediacreative-art/broadway-book )`, with no email.
- Outside sites: Ultimate Guitar only (link to its own search page, new tab, rel="noopener noreferrer").
- Lookup rate limit: 10 per minute per device. Over the limit the card just doesn't show.
- No-result searches: leave a clear hook; step 7 wires it into analytics.

## Step 6: UI polish pass (partly built, missing parts only)
- Gates: save findings and before/after screenshots in docs/autopilot/polish/, fix the styling-only items, and merge once the blockers pass. The owner reviews afterward.
- Priority if time runs short: stage mode and song chart, then search, then setlists and play mode, then community, then admin.
- Leave alone: none. Every main screen is in scope (styling and layout only).
- Admin screens: basic consistency only. That means tokens, the FIX_LATER restyle leftovers, and the 375px check carried over from step 4.

## Step 7: Launch and open-source polish
- Domain: not bought. The domain part is BLOCKED until the owner buys one; link previews use broadway-book.vercel.app.
- Analytics: our own Supabase events table (type, song id or search text, time; no cookies, no IP, no user id). Admin-only, with a short summary on /admin.
- Backups: nightly GitHub Action. pg_dump encrypted with a passphrase, kept 30 days as a workflow artifact, and restored each night into a throwaway Postgres inside the job with a row-count check.
- Secrets: Claude sets SUPABASE_DB_URL and BACKUP_PASSPHRASE with `gh secret set`. Neither goes in the repo. The passphrase is also saved in .env.local as BACKUP_PASSPHRASE.
- GitHub issues: open about 5 public "good first issue" issues from small FIX_LATER items.
- FIX_LATER review: sort only. Split FIX_LATER.md into Fix now / Later / Done, with a one-line reason for each Fix now pick. Fix nothing extra; the owner confirms after the run.
- Lighthouse: fix anything under 90 (performance and accessibility, mobile, home and song pages) in step 7, or add it to FIX_LATER.md with a reason.

## Queue grill (2026-11-16)

### Q1: Confirm before adding a song twice to a setlist
- Pop-up buttons: just "Add again" and "Cancel" (Cancel default). No "Go to it".
- Existing setlists that already hold duplicates: leave them alone. The check only applies to new adds.
- Fact: photo-of-a-setlist import is not on main, so that part is skipped (not built).

### Q2: Rename songs (title and artist)
- Admins rename any song, live right away.
- Signed-in players propose a rename for a public song. Same rules as chart suggestions: listed in /community, live after 3 approvals from other players (not the author), closed by 3 rejections, admins approve/close instantly. Uses the existing community settings/thresholds.
- User-uploaded songs aren't on main yet; uploader renames come with that work.
- Fact: the slug is built from title + artist at import, so a rename gets a new slug and the old one redirects (per the item).

### Q3: Clean AI drafts: approve as is, review last
- Players see only the normal Unverified badge. The clean mark is admin-only.
- The one-time pass covers every never-verified AI chart that meets the rule: drafts still waiting AND charts already published Unverified by the bulk/auto runs. Dry run first, wait for OK.
- New drafts: the rule lives in one database function. PDF reading uses it now; the Music.AI audio branch calls it when it merges.

### Q4: Stage padding, desktop layout, flags view
- Polish pass isn't happening: the dependency is met.
- "My flags on my notes" means both: press-and-hold bar flags and "Just for me" personal chart versions.
- New view to mock up (2–3 variants): all flags/notes across songs in one list, grouped by song, tap to jump to the bar. Owner picks one before building.
- Stage mode side padding: roughly double today's, plus phone safe areas; auto-fit keeps working.
- Desktop order: no preference. Go in the item's order: home, search, song page, setlists, community.

### Q2 follow-up (2026-11-16, uploads now on main)
- Uploaded (private) charts: the uploader and admins rename them right away. No votes for private charts.

### Q5: First-visit "I read: Numbers / Chords"
- Shows the first time someone opens a song (song page, stage, setlist play), not on home/search.
- Devices that already have a saved choice (bb.display) skip the question.
- Signed in: the most recent change wins (device or profile) and the other is updated to match.
- The 123/ABC toggle keeps working as today: it changes the default (and the profile when signed in).
- Settings live in a new Settings sheet opened from the top bar; works signed in or out, and offline.

### Q6: Lyrics link-out
- Opens a Google search for "title artist lyrics" in a new tab.
- Lyrics toggle is off for everyone by default, in the same Settings sheet as Numbers/Chords.

### Q2 follow-up 2 (2026-11-16)
- Publishing copies title/artist from the chart tags today. After a song is renamed, its name sticks: publishing no longer changes it, and the chart editor fills {title}/{artist} with the current name. Verified status is untouched by a rename.

### Q3 follow-up (2026-11-16)
- New AI drafts publish only through auto-approve (when its switch is on). Clean is a mark + sort: anything published by auto-approve or the bulk run that is clean gets marked approved-as-is. With the switch off, clean new drafts wait like any other.

### Q3 dry run approved (2026-11-16, in chat)
- Owner wrote "Q3 dry run approved". Apply run clean-2026-11-17.

### Q7: Lyrics from LRCLIB (admins-only test)
- Matching: auto-pick. Exact /api/get first, then the closest /api/search hit when title + artist match closely; otherwise "No lyrics found". Admins get a "Wrong lyrics? Pick another" list.
- Phone drawer opens at half height (drag up for full).
- User-Agent: `BroadwayBook/1.0 (+https://github.com/pwrmediacreative-art/broadway-book)`, no email.

### Q8: Send a setlist copy (invite link)
- One recipient per link: the first player to accept uses it up.
- Links expire after 7 days if not accepted.
- Signed-out recipients use today's magic-link sign-in only (Google sign-in is its own later step).

### Q9: Whole-song view
- Minimum readable chart text: 24px (a setting can change it); below that it switches to pages.
- Opt-in: Scroll stays the default; the choice is remembered per device.

### Q4 flags option B (2026-11-16, in chat)
- Owner picked option B: "My notes", grouped by song, most recent first, with All / Flags / My versions filters.

### Q4 screenshots approved (2026-11-16, in chat)
- Owner looked at the before/after desktop screenshots and wrote "looks good".

### Q9 follow-up (2026-11-16)
- Song page: Whole song shows sections in side-by-side columns (never split); the page scrolls as usual. Stage mode: full fit-to-screen, then pages; never scrolls.
- A section taller than the whole screen at the minimum size (seen only on Footloose, phone sideways) keeps the minimum size and continues in the next column (owner, 2026-11-16).

### Q14: No disclaimers for players
- No questions (per the item). Keep the Unverified badge, "NN% sure" and unclear-bar markings; admin screens unchanged.

### Q10: Setlist songs open + per-song Edit menu
- Tapping the song opens its chart (with this setlist's key and note); a separate small Edit button opens the menu.
- Edit menu: note, change key, move up/down, open in stage from here, remove (confirm + Undo). Nothing more.

### Q13: Rename only for uploaded songs
- Admins can still rename library songs (song page and /admin lists). Players can rename only their own uploads; the server refuses player renames and name suggestions on library songs.
- Past library renames by non-admins: keep them and list them for the owner to review (PROGRESS.md and /admin).

### Q12: Easy navigation (answers settled with Pierce, from the item)
- Tabs Home · Setlists · Community · Settings; Home = all songs with search on top; My uploads row on Home plus an 'Uploaded' filter chip; remove the Demo filter and the demo songs (dry run first); rename 'Cheat sheet' to 'Song details'; keep the song map with cleaned-up section names; bar always visible with smooth tab switches; left side rail on desktop; bar hidden in stage and play mode; Settings = Numbers/Chords + display, account, Admin link for admins.
- Line icons with labels.
- Community tab shows a badge with the number of suggestions waiting for your vote (signed in).

### Q11: Song details '+ Add…' prompts
- Who can add: like chart edits. Chart owner and admins save instantly; other signed-in players' additions go through the 3-approval suggestions and show "Suggested, waiting for approval".
- Show players a count of details they've added (on their profile).

### Q12 dry run approved (2026-11-16, in chat)
- Owner wrote "Q12 dry run approved": delete the 3 demo songs.

### Q11 follow-up (2026-11-16)
- Song details exists only on private uploads, so "+ Add" is for the owner and admins (instant). Other players do not see "+ Add" for now. Song details on library songs, with 3-approval additions, would be its own later item.

## Still open
- Nothing.

## Q15: Remove the AI confidence % from everything players see
- No questions needed. Pierce decided: players never see any AI confidence number; keep the Unverified badge and unclear-bar marks; admin screens unchanged. Build it now.

## Q11: '+ Add…' prompts in Song details
- Who can fill in missing details: through the 3-approval community edits (same rules as chart edits). After saving, the line shows "Suggested, waiting for approval" until it goes live.
- Thank-you count: yes, a quiet count like "You've added 12 details" on the player's Settings/profile. Count only details that went live.

## Q16: Make your own charts
- Duplicate a section: copy everything (bars, split bars, notes, repeats) as a fully independent section named with the next number (Chorus 1 -> Chorus 2). Editing either one never affects the other. After duplicating, open the copy ready to edit and lightly highlight bars that differ from the original.
- Who: any signed-in player can make charts (New chart). The Upload access setting keeps controlling audio uploads only.
- Submit to library, brand-new song: 3 approvals from other players (like a suggested change, shown in Community); admins approve or close at once; goes live as Unverified.
- Submit to library when the same title + artist already exists: a separate library entry (not a suggested edit). It shows a small "Version by <display name>" line under the artist; both appear in search, the original first.
- Where: a "Made by me" shelf on Home under "My uploads"; those charts also work in search ("Yours" tag), setlists, stage mode and offline.
- Key change partway: numbers after it stay as typed (read in the new key, like the photo); the box note says e.g. "(1 becomes 5)"; Chords view moves the chord names.
- New chart from a setlist's "Add song" adds the finished chart to the end of that setlist; from the Setlists tab it just makes the chart.
- Submit to library locks the chart while it's waiting (read-only, "Withdraw" button). Approved: it becomes the library song (later changes go through Suggest a change). Closed: it unlocks and stays private.
- Number pad gets a "More" key for the other chord types the format supports (dim, aug, -7, 6, 9, add9, -7b5 ...).
- Tap only: no "Edit as text" view in this step.
- Header: title required; key NOT required; artist optional; time picks 4/4, 3/4, 6/8, 2/4, 12/8 (default 4/4); BPM optional, typed or "Tap tempo".
- Key detection: Pierce had no preference, so no outside service. If a library song has the same title + artist, offer its key ("Library chart is in E. Use E?"). Otherwise the chart saves with no key: numbers show normally and Chords view asks to pick a key. (Needs the format to allow a chart with no key.)
- "Version by" with no display name set: "Version by a player" (never an email).
- Limits: a waiting submission counts as one of the 5 open suggestions per person; each player can keep up to 500 private charts.
- Plan repeated back and OK'd by Pierce (2026-11-18).
- Admin-made charts: shared like admin uploads (both admins can open them; only the maker edits, submits or deletes).
- A withdrawn or rejected new-song submission is hidden again: gone from Community for everyone but its maker (and admins); the chart is private again.

## Q17: Full song pop-up
- The paper chart is the reference for the two-column view: that's the style these players are used to reading. Whole song and Full song merge into one view, the paper layout, named "Full song" (keeps Whole song's page turns, sizing and pedals).
- Stage mode opens in Full song by default for anyone who hasn't picked; Settings keeps a "Scrolling" layout choice (with auto-scroll).
- Edits from the pop-up: same choices as today ("Just for me" / "Suggest for everyone", admins as today); own charts save directly.
- Son of a Preacher Man is already in the library (son-of-a-preacher-man-dusty-springfield); nothing to enter from the photo.
- The song page's own Full song (column) view uses the paper layout too: one look everywhere. The "Full song" button opens the full-screen pop-up.
- Plan repeated back and OK'd by Pierce (2026-11-18): build after Q16 is live.
- Library charts the tap editor can't keep yet (about 526 of 2,365: stray "# UNCLEAR" comments, items before the first section): Edit says so and links to the text editor, for now. Teaching the tap editor to keep them is a later item.
- Suggestions from the tap editor keep the original chart's layout (row breaks, header lines), so voters see only the bars that really changed. Done in Q17.
- Android back closes the Full song pop-up (asking "Leave without saving?" when editing) instead of leaving the page. Done in Q17.

## Q18: Per-song lyrics under the bar rows
- Settled earlier with Pierce (from the queue item): a per-song LRCLIB Lyrics button replaces the global Settings toggle; lyrics stay hidden until it's tapped; lines sit under each bar row, auto-placed from LRCLIB timestamps + BPM, drag to fix in "Adjust lyrics", saved per player as positions only (never the text); keep the admin "Lyrics audience" (Admins only for now), kill switch and per-song hide; on/off remembered per song per player.
- After a chart edit changes the bars: manual placements stay where that bar row still exists; lines whose row is gone are re-placed automatically.
- The Q7 desktop side panel stays too: tapping Lyrics turns on the lines under the rows; on desktop (1280px+) a small "Side panel" switch next to the Lyrics button also opens the panel, remembered per player. Phones show only the lines under the rows; the phone drawer goes away.
- A section played more than once (e.g. Chorus x2): every pass's lines stack under its rows in order, small text; stage fit rules count them.
- Synced lyrics but no BPM in the chart: spread lines evenly across the sections (like plain lyrics); drag to fix.
- Plan repeated back and OK'd by Pierce (2026-11-19): build after Q17 is live. Last step: open a live song page; Pierce signs in as admin.
- "Adjust lyrics" is on the song page only; placements fixed there show everywhere (stage and the pop-up stay clean for playing).
- An admin-hidden song: non-admins in the lyrics audience see the quiet "No lyrics found"; admins see "Lyrics hidden" with the controls to undo it.
- Even spread (plain lyrics or no BPM) is over all bar rows in play order, so longer sections get more lines.
- Offline, the per-song Lyrics on/off still works: saved on the phone and synced to the account later, like Numbers/Chords.
