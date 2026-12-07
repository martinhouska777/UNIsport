-- Cross training in winter points (owner, 2026-12-07: "make it so in other you
-- can log cross training which is the 200mins a week i think or whats in the
-- rules and people need to write there what they did").
--
-- Marco's rules: "the first 200 minutes of weekly cross training count 1:1, but
-- only with heart rate data in zone". So Cross training is 1 a minute with heart
-- rate, and lib/varsity/winterPoints.ts counts it only inside the week's 200
-- cross-training minutes. Log workout offers it under Other, and its name is what
-- the athlete writes. This adds it to every event already set up, the captain's
-- draft and the published one, after the activities it has. Safe to run twice.

update public.varsity_winter_points w
set draft = jsonb_set(
      w.draft,
      '{acts}',
      coalesce(w.draft->'acts', '[]'::jsonb) || '[{"id":"cross","key":"cross","name":"Cross training","type":"other","color":"#4f46e5","points":1,"per":"min","most":null,"over":null,"dayMost":null,"short":null,"cday":null,"hr":true,"cardio":true}]'::jsonb
    )
where w.draft is not null
  and not exists (
    select 1 from jsonb_array_elements(coalesce(w.draft->'acts', '[]'::jsonb)) a where a->>'key' = 'cross'
  );

update public.varsity_winter_points w
set config = jsonb_set(
      w.config,
      '{acts}',
      coalesce(w.config->'acts', '[]'::jsonb) || '[{"id":"cross","key":"cross","name":"Cross training","type":"other","color":"#4f46e5","points":1,"per":"min","most":null,"over":null,"dayMost":null,"short":null,"cday":null,"hr":true,"cardio":true}]'::jsonb
    )
where w.config is not null
  and not exists (
    select 1 from jsonb_array_elements(coalesce(w.config->'acts', '[]'::jsonb)) a where a->>'key' = 'cross'
  );
