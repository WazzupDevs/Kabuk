import type { Db } from './auth.ts';
import { inBackground } from './background.ts';
import { broadcastMany } from './broadcast.ts';
import { dbError } from './db.ts';
import { AppError } from './pure/errors.ts';
import { inboxChannel } from './pure/rooms.ts';

// Data-free inbox events (docs/arsiv/SPEC_V2.md §7), sent after the response so timing tells nothing.
// The pushes go through push.ts → notify (docs/SPEC_V4.md §4.AB).
export function notifyInbox(userIds: string[], event: string): void {
  inBackground(broadcastMany(userIds.map((id) => ({ topic: inboxChannel(id), event }))));
}

export async function requireDisplayName(db: Db, userId: string): Promise<void> {
  const { data, error } = await db
    .from('profiles')
    .select('display_name')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw dbError('profiles', error);
  if (!data?.display_name) {
    throw new AppError('display_name_required', 'Choose a display name first.');
  }
}
