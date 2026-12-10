import type { Db } from './auth.ts';
import { inBackground } from './background.ts';
import { dbError } from './db.ts';
import { deleteProfilePhotos } from './photos.ts';
import {
  drainAnalyticsDeletions,
  forgetAnalyticsDeletion,
  queueAnalyticsDeletion,
} from './posthog.ts';

// "Hesabımı sil", sign-up under 18 and a moderator's ban (docs/SPEC_V4.md §4.AF): end the table,
// delete the photos, delete the account (the rest goes by cascade), then the PostHog person (and
// earlier ones that failed: analytics_deletions).
export async function deleteAccount(db: Db, userId: string): Promise<void> {
  // End the table first so its rooms close or go back to waiting for the other table.
  const ended = await db.rpc('end_table_session', { target_user_id: userId });
  if (ended.error) throw dbError('end_table_session', ended.error);
  // Photos before the account: the profile row names the files.
  await deleteProfilePhotos(db, userId);
  // The PostHog person goes after the account; queued first so a failure is tried again.
  await queueAnalyticsDeletion(db, userId);
  const { error } = await db.auth.admin.deleteUser(userId);
  if (error) {
    // The account is still there: its PostHog person must not go with a later deletion.
    await forgetAnalyticsDeletion(db, userId);
    throw error;
  }
  inBackground(drainAnalyticsDeletions(db, userId));
}
