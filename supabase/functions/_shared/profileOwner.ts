// Whose profile the viewer may open through what they see (rule 4): the profile itself, a profiled
// message, a feed post, an open table's card, a profiled row of Odadakiler, a profile card in a DM. Null for everything
// else, all alike. Asked by profile/get, by dm/send-profile and by the reports.
import type { Db } from './auth.ts';
import { dbError } from './db.ts';
import type { ProfileRef } from './pure/api/profile.ts';

// `limited`: across a block, a row of Odadakiler shows no more than the list already does.
export type ProfileOwner = { id: string; limited: boolean };

export async function profileOwner(
  db: Db,
  viewer: string,
  ref: ProfileRef,
): Promise<ProfileOwner | null> {
  if ('own' in ref) return { id: viewer, limited: false };
  if ('districtPersonRef' in ref) {
    const { data, error } = await db.rpc('district_person_profile_owner', {
      target_user_id: viewer,
      target_ref: ref.districtPersonRef,
    });
    if (error) throw dbError('district_person_profile_owner', error);
    const row = data[0];
    return row ? { id: row.owner_id, limited: row.limited } : null;
  }
  if ('publicId' in ref) {
    const { data, error } = await db.rpc('profile_view', {
      viewer,
      target_public_id: ref.publicId,
    });
    if (error) throw dbError('profile_view', error);
    const row = data[0];
    return row ? { id: row.user_id, limited: false } : null;
  }
  const { data, error } =
    'lobbyRoomId' in ref
      ? await db.rpc('lobby_profile_owner', {
          target_user_id: viewer,
          target_room_id: ref.lobbyRoomId,
        })
      : 'venuePostId' in ref
        ? await db.rpc('venue_post_profile_owner', {
            target_user_id: viewer,
            target_post_id: ref.venuePostId,
          })
        : 'districtChatMessageId' in ref
          ? await db.rpc('district_chat_profile_owner', {
              target_user_id: viewer,
              target_message_id: ref.districtChatMessageId,
            })
          : 'dmMessageId' in ref
            ? await db.rpc('dm_profile_owner', {
                target_user_id: viewer,
                target_message_id: ref.dmMessageId,
              })
            : await db.rpc('venue_chat_profile_owner', {
                target_user_id: viewer,
                target_message_id: ref.venueChatMessageId,
              });
  if (error) throw dbError('profile owner', error);
  return data ? { id: data, limited: false } : null;
}
