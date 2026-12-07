/*
  ERG PHOTOS — the monitor shot behind a team-workout result, and behind a
  rower's own logged session.
  ---------------------------------------------------------------------------
  A board of self-reported times is only worth what people trust it with. The
  photo is the evidence: tap any result and see the screen the numbers came off.
  It is also what makes a misread scan fixable — you correct the numbers against
  the picture rather than re-rowing the piece.

  Stored in the PRIVATE `erg-photos` bucket (db/varsity_results.sql) at
  '<athleteId>/<dayKey>.jpg'. That first folder is the entire write permission:
  the storage policy only lets you write inside a folder named with your own
  user id, so this module must never build a path any other way.

  Reads go through short-lived SIGNED urls, so a photo can't be hotlinked out of
  the app by anyone who guesses a path.

  The same photo can be kept twice: once on the squad board (above, everyone
  signed in can see it) when the session is a team workout, and once with the
  rower's private log, in `log-photos` (db/varsity_log_photos.sql) at
  '<athleteId>/<logId>.jpg' — readable only by whoever can read that log, which
  is the rower and their coach. Every scanned session gets the second copy.
*/
import { createClient, hasSupabaseEnv } from "@/lib/supabase/client";

const BUCKET = "erg-photos";
const LOG_BUCKET = "log-photos";

// How long a viewing link stays alive. Long enough to open a board and scroll
// it, short enough that a copied url is worthless tomorrow.
const SIGNED_URL_SECONDS = 60 * 60;

// "data:image/jpeg;base64,…" → the bytes to upload.
function dataUrlToBlob(dataUrl: string): Blob | null {
  const m = /^data:(image\/[a-z+]+);base64,(.+)$/i.exec(dataUrl);
  if (!m) return null;
  try {
    const bytes = atob(m[2]);
    const buf = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) buf[i] = bytes.charCodeAt(i);
    return new Blob([buf], { type: m[1] });
  } catch {
    return null;
  }
}

// Put one photo at `path` in `bucket`, replacing what was there.
async function put(bucket: string, path: string, dataUrl: string): Promise<string | null> {
  const blob = dataUrlToBlob(dataUrl);
  if (!blob) return null;
  const supabase = createClient();
  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, blob, { contentType: blob.type, upsert: true });
  if (error) {
    console.error(`upload to ${bucket}:`, error.message);
    return null;
  }
  // A new photo at the same path: the old link would show the old picture.
  links.delete(`${bucket}/${path}`);
  return path;
}

/*
  ONE LINK PER PHOTO, KEPT (owner, 2026-12-05: "sometimes when i click other
  people the picture dont load or it takes long to load them").

  Every opening of a workout used to ask for a brand-new signed link, and a new
  link is a new address, so the phone downloaded the whole photo (up to 700 KB)
  again each time and could never show it from its own cache. A link is now
  kept until shortly before it runs out, a second ask for the same photo while
  the first is on its way waits for that one, and a failed ask is tried once
  more before the photo counts as unopenable.
*/
const links = new Map<string, { url: string; until: number }>();
const asking = new Map<string, Promise<string | null>>();
const KEEP_MS = (SIGNED_URL_SECONDS - 10 * 60) * 1000;

function keep(bucket: string, path: string, url: string) {
  links.set(`${bucket}/${path}`, { url, until: Date.now() + KEEP_MS });
}

function kept(bucket: string, path: string): string | null {
  const hit = links.get(`${bucket}/${path}`);
  return hit && hit.until > Date.now() ? hit.url : null;
}

async function signed(bucket: string, path: string | null | undefined): Promise<string | null> {
  if (!path) return null;
  if (path.startsWith("data:")) return path;
  if (!hasSupabaseEnv()) return null;
  const hit = kept(bucket, path);
  if (hit) return hit;
  const key = `${bucket}/${path}`;
  const pending = asking.get(key);
  if (pending) return pending;
  const ask = (async () => {
    const supabase = createClient();
    for (let attempt = 0; attempt < 2; attempt++) {
      const { data, error } = await supabase.storage
        .from(bucket)
        .createSignedUrl(path, SIGNED_URL_SECONDS);
      if (data?.signedUrl) {
        keep(bucket, path, data.signedUrl);
        return data.signedUrl;
      }
      console.error(`sign ${bucket}:`, error?.message);
    }
    return null;
  })().finally(() => asking.delete(key));
  asking.set(key, ask);
  return ask;
}

/* Forget the kept link and ask again: for a picture whose link failed to load. */
async function signedAgain(bucket: string, path: string | null | undefined): Promise<string | null> {
  if (path) links.delete(`${bucket}/${path}`);
  return signed(bucket, path);
}

/*
  Upload (or replace) the photo behind one athlete's result for one workout.
  Returns the stored path, or null if there was nothing to store / no database —
  the caller treats a missing photo as normal, never as a failed save.
*/
export async function uploadErgPhoto(
  athleteId: string,
  dayKey: string,
  dataUrl: string,
): Promise<string | null> {
  if (!athleteId || !dataUrl || !hasSupabaseEnv()) return null;
  // One photo per athlete per workout: re-logging replaces it rather than
  // leaving the old screen attached to corrected numbers.
  return put(BUCKET, `${athleteId}/${dayKey}.jpg`, dataUrl);
}

/* A short-lived link to view one photo. Null when it can't be signed.
   A value that is already an image (the drawn stand-in the example board uses)
   is handed straight back — there is nothing stored to sign. */
export const ergPhotoUrl = (path: string | null): Promise<string | null> => signed(BUCKET, path);
export const ergPhotoUrlAgain = (path: string | null): Promise<string | null> => signedAgain(BUCKET, path);

/* Remove a photo — used when its result comes off the board. */
export async function deleteErgPhoto(path: string | null): Promise<void> {
  if (!path || path.startsWith("data:") || !hasSupabaseEnv()) return;
  const supabase = createClient();
  await supabase.storage.from(BUCKET).remove([path]);
}

/* ── The photo kept with a private log ── */

/* Where a log's photo lives. One per log, named after it, so a re-scan
   replaces the old screen and deleting the log knows what to delete without
   reading the row first. */
export const logPhotoPath = (athleteId: string, logId: string, slot: 1 | 2 = 1) =>
  slot === 2 ? `${athleteId}/${logId}-2.jpg` : `${athleteId}/${logId}.jpg`;

/* Upload the photo for one saved log. Returns its path, or null (no database,
   nothing to store, or the upload failed — never a failed save). */
export async function uploadLogPhoto(
  athleteId: string,
  logId: string,
  dataUrl: string,
  slot: 1 | 2 = 1,
): Promise<string | null> {
  if (!athleteId || !logId || !dataUrl || !hasSupabaseEnv()) return null;
  return put(LOG_BUCKET, logPhotoPath(athleteId, logId, slot), dataUrl);
}

export const logPhotoUrl = (path: string | null | undefined): Promise<string | null> =>
  signed(LOG_BUCKET, path);
export const logPhotoUrlAgain = (path: string | null | undefined): Promise<string | null> =>
  signedAgain(LOG_BUCKET, path);

/*
  READY BEFORE THE TAP. A calendar or a Workouts list that has just loaded asks
  for every photo's link in ONE request, and the newest few start downloading,
  so the workout opened next shows its picture at once instead of waiting for
  a link and then the download. `logs` newest last, the order the lists read.
*/
const WARM = 4;
const warmed = new Set<string>();

export async function prefetchLogPhotos(
  logs: { photoPath?: string | null; photoPath2?: string | null }[],
): Promise<void> {
  if (!hasSupabaseEnv() || typeof window === "undefined") return;
  const paths = [
    ...new Set(
      logs.flatMap((l) => [l.photoPath, l.photoPath2]).filter((p): p is string => !!p && !p.startsWith("data:")),
    ),
  ];
  if (paths.length === 0) return;
  const missing = paths.filter((p) => !kept(LOG_BUCKET, p));
  if (missing.length) {
    const supabase = createClient();
    const { data } = await supabase.storage.from(LOG_BUCKET).createSignedUrls(missing, SIGNED_URL_SECONDS);
    for (const row of data ?? []) if (row.path && row.signedUrl) keep(LOG_BUCKET, row.path, row.signedUrl);
  }
  for (const p of paths.slice(-WARM).reverse()) {
    const url = kept(LOG_BUCKET, p);
    if (!url || warmed.has(url)) continue;
    warmed.add(url);
    const img = new Image();
    img.decoding = "async";
    img.src = url;
  }
}

export async function deleteLogPhoto(athleteId: string, logId: string, slot: 1 | 2 = 1): Promise<void> {
  if (!athleteId || !logId || !hasSupabaseEnv()) return;
  const supabase = createClient();
  await supabase.storage.from(LOG_BUCKET).remove([logPhotoPath(athleteId, logId, slot)]);
}
