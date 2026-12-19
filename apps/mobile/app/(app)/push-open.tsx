import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { useActiveTable } from '@/features/checkin/useActiveTable';
import { useDmInbox } from '@/features/friends/queries';

// Where a tapped phone notification lands (modules/skall-push → masa:///push-open?open=…;
// docs/SPEC_V4.md §4.AB). The notification carries only the conversation or the post: the screen's
// own params are read here (a DM's friend from the inbox, a post's feed from the live check-in) and
// this route is replaced by that screen. Nothing found: Mesajlar, Mekan or the bell. A new report
// opens the moderators' queue (docs/SPEC_V4.md §4.AF).
export default function PushOpenScreen() {
  const { open, ref, post } = useLocalSearchParams<{
    open?: string;
    ref?: string;
    post?: string;
  }>();
  const inbox = useDmInbox();
  const table = useActiveTable();
  const inboxReady = !inbox.isPending;
  const tableReady = !table.isPending;
  const thread = inbox.data?.find((t) => t.threadId === ref);
  const venueId = table.data?.venue_id;

  useEffect(() => {
    if (open === 'dm') {
      if (!inboxReady) return;
      if (thread) {
        router.replace({
          pathname: '/messages/[threadId]',
          params: {
            threadId: thread.threadId ?? '',
            publicId: thread.publicId,
            name: thread.displayName ?? '',
          },
        });
      } else {
        router.replace('/messages');
      }
    } else if (open === 'post') {
      if (!tableReady) return;
      if (venueId && post) {
        router.replace({ pathname: '/venue-feed/[postId]', params: { postId: post, venueId } });
      } else {
        router.replace('/venue');
      }
    } else if (open === 'table') {
      router.replace('/venue');
    } else if (open === 'messages') {
      router.replace('/messages');
    } else if (open === 'moderation') {
      router.replace('/moderation');
    } else {
      router.replace('/notifications');
    }
  }, [open, post, inboxReady, tableReady, thread, venueId]);

  return <View style={{ flex: 1 }} />;
}
