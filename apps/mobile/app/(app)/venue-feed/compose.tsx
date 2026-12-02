import { QUIET_RETRY_MS, retriesQuietly } from '@shared/chatOutbox.ts';
import { prepareVenuePost, VENUE_FEED, type VenuePost } from '@shared/venueFeed.ts';
import { type InfiniteData, useMutation, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { Av, Btn, T, useKit } from '@/aura/kit';
import { Banner } from '@/components/Banner';
import { BareField } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { useActiveTable } from '@/features/checkin/useActiveTable';
import { PhotoSheet } from '@/features/profile/PhotoSheet';
import { useOwnPhoto } from '@/features/profile/useOwnPhoto';
import { feedLength, feedOver } from '@/features/venueFeed/feedLogic';
import { QuoteCard } from '@/features/venueFeed/PostRow';
import { venueFeedKeys } from '@/features/venueFeed/queries';
import { errorMessage } from '@/i18n/errors';
import { tr } from '@/i18n/tr';
import { ApiError, venueFeedApi } from '@/lib/api';
import { FEEL_ERROR } from '@/lib/hapticMoments';
import { useAfterTransition } from '@/lib/afterTransition';
import { haptic } from '@/lib/haptics';
import { useNow } from '@/lib/useNow';
import { requestKey } from '@/lib/requestKey';
import { Tap } from '@/motion';
import { KIT } from '@/theme/auraKit';
import { VENUE_FEED_LOOK } from '@/theme/venueFeed';

// Where a post is written (yeni arayüz tuvali, AkisYaz, AkisYazBos; docs/SPEC_V4.md §4.Y), and a
// reply to a post (the same page: `replyTo`; no replies to a reply). A page over the whole screen:
// "Vazgeç", the title and "Paylaş" on its bar, "Profilinle paylaşıyorsun" with the venue's name,
// the field, and the count over the keyboard. "Paylaş" waits for words (1 to 280). Everyone writes
// with the profile: without a profile photo the page says so before the press (the server answers
// photo_required) and "Fotoğraf ekle" opens the photo's sheet.
// The same press again is the same post (clientId); a changed text is a new one. With `quoteOf`,
// a post quoting another (ifade tuvali, AkisAlinti): the quoted post under the words, as the feed
// showed it; it cannot be changed here.
export default function VenueFeedComposeScreen() {
  const params = useLocalSearchParams<{
    venueId: string;
    replyTo?: string;
    replyName?: string;
    quoteOf?: string;
  }>();
  const { venueId, replyTo, replyName, quoteOf } = params;
  const queryClient = useQueryClient();
  const now = useNow(30_000);
  // The quoted post from the feed already read (the button that opens this page is on it).
  const quoted = quoteOf
    ? queryClient
        .getQueryData<InfiniteData<VenuePost[]>>(venueFeedKeys.page(venueId))
        ?.pages.flat()
        .find((p) => p.id === quoteOf)
    : undefined;
  const table = useActiveTable();
  const photo = useOwnPhoto();
  const { c, scheme } = useKit();
  const L = VENUE_FEED_LOOK.compose;
  const [body, setBody] = useState('');
  const [photoSheet, setPhotoSheet] = useState(false);
  // The id of the press: kept for the same text, so a repeat is the same post.
  const attempt = useRef<{ body: string; clientId: string } | null>(null);
  // The keyboard opens once the page has slid in: Android drops a focus asked for during the slide
  // (the owner's report, 2 Aralık: the page opened with no keyboard).
  const input = useRef<ComponentRef<typeof BareField>>(null);
  const settled = useAfterTransition();
  useEffect(() => {
    if (settled) input.current?.focus();
  }, [settled]);

  const prepared = prepareVenuePost(body);
  const needsPhoto = photo.known && !photo.has;
  const length = feedLength(body);
  const over = feedOver(body);

  const post = useMutation({
    meta: FEEL_ERROR,
    mutationFn: async (text: string) => {
      if (attempt.current?.body !== text) attempt.current = { body: text, clientId: requestKey() };
      const { clientId } = attempt.current;
      // The flood guard: sent again by itself, nothing shown, the same clientId (the server writes
      // it once).
      for (let tries = 0; ; tries++) {
        try {
          return await venueFeedApi.post(venueId, text, clientId, replyTo, quoteOf);
        } catch (err) {
          const code = err instanceof ApiError ? err.code : null;
          if (!retriesQuietly(code, tries)) throw err;
          await new Promise((resolve) => setTimeout(resolve, QUIET_RETRY_MS));
        }
      }
    },
    onSuccess: () => {
      haptic('sent');
      void queryClient.invalidateQueries({ queryKey: venueFeedKeys.page(venueId) });
      if (replyTo) {
        void queryClient.invalidateQueries({ queryKey: venueFeedKeys.replies(replyTo) });
      }
      router.back();
    },
    onError: (err) => {
      // The photo went (or was never seen): the profile is read again, the page says so.
      if (err instanceof ApiError && err.code === 'photo_required') void photo.refresh();
    },
  });

  const share = () => {
    if (prepared && !over && !needsPhoto && !post.isPending) post.mutate(prepared);
  };
  const venueName = table.data?.venue?.name ?? '';
  const sub = replyTo ? tr.venueFeed.composeReplyTo(replyName ?? tr.venueFeed.someone) : venueName;
  const photoMissing =
    needsPhoto || (post.error instanceof ApiError && post.error.code === 'photo_required');

  return (
    <Screen
      plain
      top={
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            minHeight: L.bar,
          }}
        >
          {/* Both sides as wide as each other: the title in the bar's middle whatever their words
              (the owner's report, 2 Aralık: it stood right of the middle). */}
          <View style={{ flex: 1, alignItems: 'flex-start' }}>
            <Tap
              testID="venue-feed-cancel"
              sink={false}
              accessibilityLabel={tr.venueFeed.composeBack}
              onPress={() => router.back()}
              style={{ minHeight: L.bar, justifyContent: 'center', paddingRight: L.barLeft }}
            >
              <T v="h3" ink>
                {tr.venueFeed.composeBack}
              </T>
            </Tap>
          </View>
          <T v="h3" ink accessibilityRole="header">
            {replyTo
              ? tr.venueFeed.composeReplyTitle
              : quoteOf
                ? tr.venueFeed.composeQuoteTitle
                : tr.venueFeed.composeTitle}
          </T>
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            {/* Its own side's end: a button left alone keeps to its column's start (Btn), and the
                bar row centres this side, so it sits in Vazgeç's and the title's line. */}
            <Btn
              sm
              testID="venue-feed-share"
              label={tr.venueFeed.composeShare}
              loadingLabel={tr.common.sending}
              disabled={!prepared || over || needsPhoto}
              loading={post.isPending}
              onPress={share}
              style={{ minWidth: L.share, alignSelf: 'flex-end' }}
            />
          </View>
        </View>
      }
      footer={
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', paddingTop: L.footTop }}>
          <T
            v="fine"
            strong
            tabular
            color={over ? KIT.danger : c.muted}
            accessibilityLiveRegion="polite"
          >
            {tr.venueFeed.composeCount(length, VENUE_FEED.maxLength)}
          </T>
        </View>
      }
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: L.whoGap }}>
        <Av name={photo.name} photoUrl={photo.url} size="list" />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T v="body" ink strong>
            {tr.venueFeed.composeAs}
          </T>
          {sub ? <T v="fine">{sub}</T> : null}
        </View>
      </View>
      <View style={{ marginTop: L.textTop }}>
        <BareField
          ref={input}
          testID="venue-feed-input"
          value={body}
          onChangeText={setBody}
          placeholder={
            replyTo
              ? tr.venueFeed.composeReplyPlaceholder
              : quoteOf
                ? tr.venueFeed.composeQuotePlaceholder
                : tr.venueFeed.composePlaceholder
          }
          selectionColor={KIT.pink}
          minHeight={L.textMin}
        />
      </View>
      {quoteOf ? (
        <QuoteCard
          quote={
            quoted
              ? {
                  gone: false,
                  id: quoted.id,
                  displayName: quoted.displayName,
                  photoUrl: quoted.photoUrl,
                  body: quoted.body,
                  createdAt: quoted.createdAt,
                }
              : { gone: true }
          }
          now={now}
          scheme={scheme}
        />
      ) : null}
      {photoMissing ? (
        <View style={{ gap: L.whoGap }}>
          <Banner tone="warn" body={tr.errors.photo_required} />
          <Btn
            block
            icon="photo"
            testID="venue-feed-add-photo"
            label={tr.identity.addPhoto}
            onPress={() => setPhotoSheet(true)}
          />
        </View>
      ) : post.isError ? (
        <Banner
          tone="danger"
          body={
            post.error instanceof ApiError && post.error.code === 'message_invalid'
              ? tr.venueFeed.tooLong(VENUE_FEED.maxLength)
              : errorMessage(post.error)
          }
        />
      ) : null}
      <PhotoSheet visible={photoSheet} onClose={() => setPhotoSheet(false)} />
    </Screen>
  );
}
