import { QUIET_RETRY_MS, retriesQuietly } from '@shared/chatOutbox.ts';
import { prepareVenuePost, VENUE_FEED } from '@shared/venueFeed.ts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type ComponentRef, type RefObject, useRef, useState } from 'react';
import { View } from 'react-native';

import { CapIcon } from '@/aura/CapIcon';
import { Btn, T, useKit } from '@/aura/kit';
import { Banner } from '@/components/Banner';
import { Composer } from '@/components/Composer';
import { PhotoSheet } from '@/features/profile/PhotoSheet';
import { useOwnPhoto } from '@/features/profile/useOwnPhoto';
import { errorMessage } from '@/i18n/errors';
import { tr } from '@/i18n/tr';
import { ApiError, venueFeedApi } from '@/lib/api';
import { FEEL_ERROR } from '@/lib/hapticMoments';
import { haptic } from '@/lib/haptics';
import { requestKey } from '@/lib/requestKey';
import { Tap } from '@/motion';
import { useTheme } from '@/theme/ThemeProvider';
import { ICON } from '@/theme/tokens';
import { VENUE_FEED_LOOK } from '@/theme/venueFeed';

import { useAnswerTarget } from './answerTarget';
import { venueFeedKeys } from './queries';

export type ReplyInput = ComponentRef<typeof Composer>;

// The field at the foot of a post's replies (ifade tuvali, AkisYanit, 2 Aralık; docs/SPEC_V4.md
// §4.Y): the chats' message bar, written in place (no page of its own). While something is typed
// "Fırat'a yanıt" stands over it. Everyone writes with the profile: without a profile photo the bar
// says so before the press (the server answers photo_required) and "Fotoğraf ekle" opens the
// photo's sheet. The same press again is the same reply (clientId); a changed text is a new one.
// What is typed lives here, so a key draws the bar only.
export function ReplyBar({
  venueId,
  postId,
  name,
  inputRef,
  onSent,
}: {
  venueId: string;
  postId: string;
  // The post's writer, for "Fırat'a yanıt".
  name: string;
  inputRef: RefObject<ReplyInput | null>;
  // The reply is in the list (read again): the page goes to its end.
  onSent: () => void;
}) {
  const queryClient = useQueryClient();
  const photo = useOwnPhoto();
  const [draft, setDraft] = useState('');
  const [photoSheet, setPhotoSheet] = useState(false);
  // The same press again (the same words to the same reply) is the same reply.
  const attempt = useRef<{ key: string; clientId: string } | null>(null);
  const body = prepareVenuePost(draft);
  // "Yanıtla" on a reply (ifade tuvali, Akış · Yanıta yanıt): the strip over the field says which.
  const answer = useAnswerTarget((st) => st.target);
  const setAnswer = useAnswerTarget((st) => st.set);
  const { colors } = useTheme();
  const { c } = useKit();
  const AB = VENUE_FEED_LOOK.thread.answerBar;
  const needsPhoto = photo.known && !photo.has;

  const send = useMutation({
    meta: FEEL_ERROR,
    mutationFn: async ({ text, answerOf }: { text: string; answerOf?: string }) => {
      const key = `${answerOf ?? ''}|${text}`;
      if (attempt.current?.key !== key) attempt.current = { key, clientId: requestKey() };
      const { clientId } = attempt.current;
      // The flood guard: sent again by itself, nothing shown, the same clientId.
      for (let tries = 0; ; tries++) {
        try {
          return await venueFeedApi.post(venueId, text, clientId, postId, undefined, answerOf);
        } catch (err) {
          const code = err instanceof ApiError ? err.code : null;
          if (!retriesQuietly(code, tries)) throw err;
          await new Promise((resolve) => setTimeout(resolve, QUIET_RETRY_MS));
        }
      }
    },
    onSuccess: async (_data, { text }) => {
      haptic('sent');
      // Typed on meanwhile, the bar keeps the new words.
      setDraft((now) => (prepareVenuePost(now) === text ? '' : now));
      attempt.current = null;
      setAnswer(null);
      void queryClient.invalidateQueries({ queryKey: venueFeedKeys.page(venueId) });
      await queryClient.invalidateQueries({ queryKey: venueFeedKeys.replies(postId) });
      onSent();
    },
    onError: (err) => {
      if (err instanceof ApiError && err.code === 'photo_required') void photo.refresh();
    },
  });

  const photoMissing =
    needsPhoto || (send.error instanceof ApiError && send.error.code === 'photo_required');
  const above = photoMissing ? (
    <View style={{ gap: VENUE_FEED_LOOK.compose.whoGap }}>
      <Banner tone="warn" body={tr.errors.photo_required} />
      <Btn
        block
        icon="photo"
        testID="venue-feed-reply-photo"
        label={tr.identity.addPhoto}
        onPress={() => setPhotoSheet(true)}
      />
    </View>
  ) : send.isError && !send.isPending ? (
    <Banner
      tone="danger"
      body={
        send.error instanceof ApiError && send.error.code === 'message_invalid'
          ? tr.venueFeed.tooLong(VENUE_FEED.maxLength)
          : errorMessage(send.error)
      }
    />
  ) : answer ? (
    <View
      testID="venue-feed-answer-strip"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingLeft: AB.padLeft,
        borderRadius: AB.radius,
        borderLeftWidth: AB.bar,
        borderLeftColor: colors.violet,
        backgroundColor: colors.raised,
      }}
    >
      <View style={{ flex: 1, minWidth: 0, paddingVertical: AB.padY }}>
        <T v="fine" strong color={colors.violet}>
          {tr.venueFeed.replyingTo(answer.name)}
        </T>
        <T v="fine" ink lines={1}>
          {answer.text}
        </T>
      </View>
      <Tap
        testID="venue-feed-answer-cancel"
        accessibilityLabel={tr.venueFeed.answerCancel}
        onPress={() => setAnswer(null)}
        style={{
          width: AB.close,
          height: AB.close,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <CapIcon name="close" color={c.muted} size={ICON.md} />
      </Tap>
    </View>
  ) : draft ? (
    <T v="fine">{tr.venueFeed.replyingTo(name)}</T>
  ) : undefined;

  return (
    <>
      <Composer
        ref={inputRef}
        value={draft}
        onChangeText={setDraft}
        placeholder={tr.venueFeed.repliesField}
        maxLength={VENUE_FEED.maxLength}
        sendLabel={tr.venueFeed.replySend}
        sendDisabled={!body || needsPhoto}
        sending={send.isPending}
        inputTestID="venue-feed-reply-field"
        sendTestID="venue-feed-reply-send"
        above={above}
        onSend={() => {
          if (body && !needsPhoto && !send.isPending) {
            send.mutate({ text: body, answerOf: answer?.id });
          }
        }}
      />
      <PhotoSheet visible={photoSheet} onClose={() => setPhotoSheet(false)} />
    </>
  );
}
