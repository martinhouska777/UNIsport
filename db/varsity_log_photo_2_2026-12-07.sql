-- ---------------------------------------------------------------------------
-- A SECOND PICTURE ON AN ERG LOG                                   2026-12-07
-- ---------------------------------------------------------------------------
-- Owner (2026-12-07): "next we need to do that people can upload 2 pictures of
-- erg normal way not the ai". Add picture on an erg session takes two pictures.
--
-- WHAT IT ADDS.
--   - varsity_logs.photo_path_2: the second picture, or null. The first stays
--     in photo_path (db/varsity_log_photos.sql).
--   - the file sits beside the first in the private `log-photos` bucket, at
--     '<athlete_id>/<log_id>-2.jpg', so the write policies (own folder only)
--     already cover it.
--   - the read policy now also follows photo_path_2: a picture is readable by
--     whoever can read the log it belongs to, the same rule as the first.
--
-- Idempotent, safe to run twice.
--
-- UNDO:
--   (run the read policy from db/varsity_log_photos.sql again)
--   drop index if exists public.varsity_logs_photo_path_2;
--   alter table public.varsity_logs drop column if exists photo_path_2;

alter table public.varsity_logs add column if not exists photo_path_2 text;

create index if not exists varsity_logs_photo_path_2
  on public.varsity_logs (photo_path_2)
  where photo_path_2 is not null;

drop policy if exists "Log photos readable with their log" on storage.objects;
create policy "Log photos readable with their log"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'log-photos'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (
        select 1 from public.varsity_logs l
        where l.photo_path = objects.name or l.photo_path_2 = objects.name
      )
    )
  );
