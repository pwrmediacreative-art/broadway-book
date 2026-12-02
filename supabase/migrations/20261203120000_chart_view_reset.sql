-- Lyrics views rework (2026-12-02): Chart is the default view again, and everyone starts over on
-- it (the device keys changed too, lib/prefs.ts). Null = never picked = Chart.
update public.user_prefs set chart_view = null where chart_view is not null;
