-- Chords on the exact word (Both view, 2026-12-03). NO LYRIC TEXT IS EVER STORED HERE.
--
-- lyrics_song_prefs.word_bars keeps its name and its checks (20261203100000_lyrics_shared.sql),
-- but from now on each triple means [line, chord, word]:
--   line   0..499  the line's number in the lyrics record
--   chord  0..199  the chord in the line's bar row: bar × 8 + its place in a split bar (0 = first)
--   word   0..63   the word of that line the chord lands on (split on spaces)
-- lyrics_shared() needs no change: it already picks the third number per (first, second) once
-- 3 signed-in players agree (an admin counts as 3), which is now "the word a chord lands on".
--
-- Word moves saved under the old meaning ([line, word, bar]) would read as nonsense now, so
-- they are cleared once. Line moves (placements) are kept.

update public.lyrics_song_prefs set word_bars = '{}' where word_bars <> '{}';

comment on column public.lyrics_song_prefs.word_bars is
  'Both view: chords a player put on a word, flat [line, chord, word] triples (numbers only, never text).';
