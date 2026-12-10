import type { Db } from './auth.ts';
import { deviceReachableUrl } from './pure/devProject.ts';
import { cachedUrl, type PhotoUrlCache, remember, SERVER_REUSE_MS } from './pure/photoUrlCache.ts';
import { PHOTO_BUCKET, PHOTO_URL_SECONDS, uploadPathsOf } from './pure/profile.ts';

// Deletes every profile photo of an account (account deletion and ban), the cover too: the current
// one, an upload that was never committed, every path an upload URL was issued for (upload_paths),
// and anything left in the folder of photos from before random paths ({public_id}/). Storage objects are not removed by foreign keys, so they go explicitly,
// before the account (the profile row names the files).
export async function deleteProfilePhotos(db: Db, userId: string): Promise<void> {
  const { data: p, error } = await db
    .from('profiles')
    .select(
      'public_id, photo_path, photo_pending_path, cover_path, cover_pending_path, upload_paths',
    )
    .eq('id', userId)
    .maybeSingle();
  if (error) throw new Error(`profiles read failed (${error.code})`);
  if (!p) return;
  const bucket = db.storage.from(PHOTO_BUCKET);
  const legacy = await bucket.list(p.public_id, { limit: 1000 });
  if (legacy.error) throw new Error(`storage list failed (${legacy.error.message})`);
  const files = [
    ...new Set([
      p.photo_path,
      p.photo_pending_path,
      p.cover_path,
      p.cover_pending_path,
      ...uploadPathsOf(p.upload_paths),
      ...legacy.data.map((f) => `${p.public_id}/${f.name}`),
    ]),
  ].filter((f): f is string => !!f);
  if (files.length === 0) return;
  const removed = await bucket.remove(files);
  if (removed.error) throw new Error(`storage remove failed (${removed.error.message})`);
}

// A reported photo as hex bytea for the report row (docs/arsiv/SPEC_V2.md §5.3: the copy lives in
// reports.photo_copy and goes with the row after 30 days). undefined if it cannot be read.
export async function photoCopyHex(db: Db, path: string | null): Promise<string | undefined> {
  if (!path) return undefined;
  const file = await db.storage.from(PHOTO_BUCKET).download(path);
  if (file.error) return undefined;
  let hex = '\\x';
  for (const b of new Uint8Array(await file.data.arrayBuffer())) {
    hex += b.toString(16).padStart(2, '0');
  }
  return hex;
}

// Profile photo URLs for the given paths, signed for an hour (photos are private; only Edge
// Functions sign them). Keyed by path. A path signed in this isolate during the last half hour is
// answered with the same URL (pure/photoUrlCache.ts): no Storage call, and the phone does not
// download the photo again. The caller has already decided that the reader may see each path.
const signedUrls: PhotoUrlCache = new Map();

export async function signPhotos(db: Db, paths: readonly string[]): Promise<Map<string, string>> {
  const urls = new Map<string, string>();
  const now = Date.now();
  const missing: string[] = [];
  for (const path of new Set(paths)) {
    const hit = cachedUrl(signedUrls, path, now);
    if (hit) urls.set(path, hit);
    else missing.push(path);
  }
  if (missing.length === 0) return urls;
  const signed = await db.storage.from(PHOTO_BUCKET).createSignedUrls(missing, PHOTO_URL_SECONDS);
  if (signed.error) throw new Error(`storage sign failed (${signed.error.message})`);
  for (const s of signed.data) {
    if (!s.path || !s.signedUrl) continue;
    const url = reachablePhotoUrl(s.signedUrl);
    urls.set(s.path, url);
    remember(signedUrls, s.path, url, now, SERVER_REUSE_MS);
  }
  return urls;
}

// A signed photo URL as the phone opens it: on the local stack with LOCAL_DEVICE_URL set (E2E), on
// the address the emulator reaches; on a hosted project exactly as signed (pure/devProject.ts).
export function reachablePhotoUrl(signedUrl: string): string {
  return deviceReachableUrl(
    signedUrl,
    Deno.env.get('SUPABASE_URL'),
    Deno.env.get('LOCAL_DEVICE_URL'),
  );
}

// A moderator's photo removal after a report (docs/SPEC_V4.md §4.AF), as `pnpm admin:remove-photo`
// does: the current photo and the cover go and their paths empty. The report's copies stay until
// its 30 days end. A photo the owner committed meanwhile stays.
export async function removeProfilePhotos(db: Db, userId: string): Promise<void> {
  const { data, error } = await db
    .from('profiles')
    .select('photo_path, cover_path')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw new Error(`profiles read failed (${error.code})`);
  if (!data) return;
  const bucket = db.storage.from(PHOTO_BUCKET);
  if (data.cover_path) {
    const gone = await bucket.remove([data.cover_path]);
    if (gone.error) throw new Error(`storage remove failed (${gone.error.message})`);
    const cleared = await db
      .from('profiles')
      .update({ cover_path: null, cover_hidden_at: null })
      .eq('id', userId)
      .eq('cover_path', data.cover_path);
    if (cleared.error) throw new Error(`profiles update failed (${cleared.error.code})`);
  }
  if (data.photo_path) {
    const gone = await bucket.remove([data.photo_path]);
    if (gone.error) throw new Error(`storage remove failed (${gone.error.message})`);
    const cleared = await db
      .from('profiles')
      .update({ photo_path: null, photo_hidden_at: null })
      .eq('id', userId)
      .eq('photo_path', data.photo_path);
    if (cleared.error) throw new Error(`profiles update failed (${cleared.error.code})`);
  }
}
