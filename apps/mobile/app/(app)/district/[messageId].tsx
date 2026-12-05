import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';

import { useDistrictChatProfile } from '@/features/district/queries';
import { refreshFriends } from '@/features/friends/queries';
import { SenderProfileScreen } from '@/features/profile/SenderProfileScreen';
import { track } from '@/lib/analytics';
import { districtChatApi, friendsApi, safetyApi } from '@/lib/api';

// The sender of a profiled district chat message, opened through the message (docs/SPEC_V4.md
// §4.V): only to the room's people, no public_id. The screen is the shared
// `SenderProfileScreen`; "Engelle" names the profiled identity (C+, docs/decisions/engelleme.md;
// a report goes first, then the block).
export default function DistrictChatProfileScreen() {
  const { messageId } = useLocalSearchParams<{ messageId: string }>();
  const view = useDistrictChatProfile(messageId);
  const queryClient = useQueryClient();
  return (
    <SenderProfileScreen
      view={view}
      sendRequest={() => friendsApi.requestFromDistrictChat(messageId)}
      report={{ send: (reason) => districtChatApi.report(messageId, reason) }}
      block={{
        send: async (reason) => {
          if (reason) await districtChatApi.report(messageId, reason);
          return safetyApi.blockDistrictChat(messageId);
        },
        onDone: () => {
          track('block_created', {});
          void queryClient.invalidateQueries({ queryKey: ['district', 'chat'] });
          void refreshFriends(queryClient, 'friendship');
          router.back();
        },
      }}
      ids={{
        screen: 'district-chat-profile',
        request: 'district-chat-profile-request',
        confirm: 'district-chat-request-confirm',
        block: 'district-chat-profile-block',
      }}
    />
  );
}
