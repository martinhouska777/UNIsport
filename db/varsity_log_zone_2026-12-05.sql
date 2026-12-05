-- UNIsport, VARSITY: a workout you log yourself keeps its zone (owner, 2026-12-05:
-- "bike is grey it should be green if its ut 2", "the log session mark it by
-- colors like normal workouts").
--
-- A session the coach planned is coloured by the plan's zone. One logged outside
-- the plan had none to read, so the calendar left it grey. Erg, Water, Bike and
-- Run now pick UT2, UT1 or Hard when logged, kept here, and coloured the way the
-- plan's sessions are (UT2 green, UT1 yellow, Hard red).
--
-- UNDO: alter table public.varsity_logs drop column if exists intensity;
-- Safe to run twice.
alter table public.varsity_logs add column if not exists intensity text;
alter table public.varsity_logs drop constraint if exists varsity_logs_intensity_check;
alter table public.varsity_logs add constraint varsity_logs_intensity_check
  check (intensity is null or intensity in ('UT2', 'UT1', 'hard'));
