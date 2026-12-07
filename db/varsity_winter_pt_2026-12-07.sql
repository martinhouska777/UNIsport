-- Physical therapy in winter points (owner, 2026-12-07: "some people are injured
-- and they are doing physical therapy. it counts for 50 points and the status for
-- the people must be injured so normal people wont have the option to log it").
--
-- The app's defaults have it (lib/varsity/winterPoints.ts, logged as "pt"); this
-- adds it to every event already set up, the captain's draft and the published
-- one, after the activities it has. Log workout offers it only while the
-- athlete's Profile status is Injured. Safe to run twice.

update public.varsity_winter_points w
set draft = jsonb_set(
      w.draft,
      '{acts}',
      coalesce(w.draft->'acts', '[]'::jsonb) || '[{"id":"pt","key":"pt","name":"Physical therapy","type":"pt","color":"#fb923c","points":50,"per":"session","most":null,"over":null,"dayMost":null,"short":null,"cday":null,"hr":false,"cardio":false}]'::jsonb
    )
where not exists (
  select 1 from jsonb_array_elements(coalesce(w.draft->'acts', '[]'::jsonb)) a where a->>'type' = 'pt'
);

update public.varsity_winter_points w
set config = jsonb_set(
      w.config,
      '{acts}',
      coalesce(w.config->'acts', '[]'::jsonb) || '[{"id":"pt","key":"pt","name":"Physical therapy","type":"pt","color":"#fb923c","points":50,"per":"session","most":null,"over":null,"dayMost":null,"short":null,"cday":null,"hr":false,"cardio":false}]'::jsonb
    )
where w.config is not null
  and not exists (
    select 1 from jsonb_array_elements(coalesce(w.config->'acts', '[]'::jsonb)) a where a->>'type' = 'pt'
  );
