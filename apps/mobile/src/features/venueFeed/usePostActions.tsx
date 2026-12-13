import { REPORT_REASONS, type ReportReason } from '@shared/chat.ts';
import type { VenuePost, VenuePostReaction } from '@shared/venueFeed.ts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import type { View } from 'react-native';

import { ReportModal } from '@/features/chat/ReportModal';
import { useModeratorHide } from '@/features/moderation/useModeratorHide';
import { errorMessage } from '@/i18n/errors';
import { tr } from '@/i18n/tr';
import { refreshFriends } from '@/features/friends/queries';
import { track } from '@/lib/analytics';
import { safetyApi, venueFeedApi } from '@/lib/api';
import { FEEL_ERROR } from '@/lib/hapticMoments';
import { haptic } from '@/lib/haptics';
import { confirm } from '@/lib/overlayStore';
import { useFlash } from '@/lib/useFlash';

import { useFeedDelete, useFeedLike, venueFeedKeys } from './queries';
import { openReactBar } from './ReactBar';

// What the ⋮, "Beğen" and "Alıntıla" do on a post or a reply, for the feed and for a post's
// replies: "Sil" (own; asks first, a centred dialog), "Şikayet et" (the reasons' sheet), "Sessize
// al", the reaction shown at once (a long press opens the seven faces, ReactBar), the quote's page.
// `note` is the line to show over the list (a toast's words); `sheet` is the report's sheet, drawn
// once by the screen. `owner`: the screen's ReactBarHost.
export function usePostActions(owner: string, venueId?: string) {
  const queryClient = useQueryClient();
  const [note, flash] = useFlash();
  const [reporting, setReporting] = useState<VenuePost | null>(null);
  const like = useFeedLike();
  const remove = useFeedDelete(() => flash(tr.venueFeed.deleted));
  const report = useMutation({
    meta: FEEL_ERROR,
    mutationFn: ({ id, reason }: { id: string; reason: ReportReason }) =>
      venueFeedApi.report(id, reason),
    onSuccess: () => {
      setReporting(null);
      flash(tr.safety.reportSent);
    },
  });
  const mute = useMutation({
    meta: FEEL_ERROR,
    mutationFn: (post: VenuePost) => venueFeedApi.mute(post.id),
    onSuccess: (_data, post) => {
      flash(tr.venueFeed.mutedToast(post.displayName ?? tr.venueFeed.someone));
      // The list of the muted (Ayarlar → Gizlilik) is the venue chat's.
      void queryClient.invalidateQueries({ queryKey: ['venueChatMutes'] });
      void queryClient.invalidateQueries({ queryKey: venueFeedKeys.all });
      void queryClient.invalidateQueries({ queryKey: venueFeedKeys.repliesAll });
    },
  });

  const onReact = (post: VenuePost, kind: VenuePostReaction | null) => {
    haptic('selection');
    like.mutate(
      { postId: post.id, reaction: kind, was: post.reaction },
      { onError: (err) => flash(errorMessage(err)) },
    );
  };
  const onHold = (post: VenuePost, view: View | null) =>
    openReactBar(owner, view, post.reaction, (kind) => onReact(post, kind));
  // A post quoting this one (docs/SPEC_V4.md §4.Y): the page to write, the quoted post under it.
  const onQuote = venueId
    ? (post: VenuePost) =>
        router.push({ pathname: '/venue-feed/compose', params: { venueId, quoteOf: post.id } })
    : undefined;
  // The quoted post's time goes along: the page looks for it in older pages of the feed up to then.
  const onOpenQuote = venueId
    ? (postId: string, at: string) =>
        router.push({ pathname: '/venue-feed/[postId]', params: { postId, venueId, at } })
    : undefined;
  // A thrown error leaves the dialog open for another try (lib/overlayStore → confirm).
  const onDelete = (post: VenuePost) =>
    confirm({
      title: tr.venueFeed.deleteTitle,
      note: tr.venueFeed.deleteBody,
      icon: 'trash',
      tone: 'danger',
      confirmLabel: tr.venueFeed.deleteConfirm,
      confirmIcon: 'trash',
      cancelLabel: tr.common.cancel,
      testID: 'venue-feed-delete-confirm',
      onConfirm: async () => {
        await remove.mutateAsync(post.id);
      },
    });
  // C+ (docs/decisions/engelleme.md): the author's profiled identity; asks first, a thrown error
  // leaves the dialog open.
  const block = useMutation({
    meta: FEEL_ERROR,
    mutationFn: (post: VenuePost) => safetyApi.blockVenuePost(post.id),
    onSuccess: (_data, post) => {
      track('block_created', {});
      flash(tr.safety.blockedToast(post.displayName ?? tr.venueFeed.someone));
      void refreshFriends(queryClient, 'friendship');
      void queryClient.invalidateQueries({ queryKey: venueFeedKeys.all });
      void queryClient.invalidateQueries({ queryKey: venueFeedKeys.repliesAll });
    },
  });
  const onBlock = (post: VenuePost) =>
    confirm({
      title: tr.safety.blockNamedTitle(post.displayName ?? tr.venueFeed.someone),
      note: tr.venueChat.blockConfirmBody,
      icon: 'block',
      tone: 'danger',
      confirmLabel: tr.safety.blockConfirm,
      confirmIcon: 'block',
      cancelLabel: tr.common.cancel,
      testID: 'venue-feed-block-confirm',
      onConfirm: async () => {
        await block.mutateAsync(post);
      },
    });
  const onMute = (post: VenuePost) => {
    if (!mute.isPending) mute.mutate(post, { onError: (err) => flash(errorMessage(err)) });
  };

  // A moderator's "Kaldır" (docs/SPEC_V4.md §4.AF): gone for everyone but its author. Null for
  // anyone else, and the menu row is not drawn.
  const hide = useModeratorHide('venue_post', () => {
    flash(tr.moderation.hidden);
    void queryClient.invalidateQueries({ queryKey: venueFeedKeys.all });
    void queryClient.invalidateQueries({ queryKey: venueFeedKeys.repliesAll });
  });
  const onModerate = hide ? (post: VenuePost) => hide(post.id) : undefined;

  // The author's profile, through the post (docs/SPEC_V4.md §4.Y).
  const onProfile = (post: VenuePost) =>
    router.push({ pathname: '/venue-feed/profile/[postId]', params: { postId: post.id } });

  return {
    note,
    onProfile,
    flash,
    onReact,
    onHold,
    onQuote,
    onOpenQuote,
    onDelete,
    onMute,
    onBlock,
    onModerate,
    onReport: setReporting,
    sheet: (
      <ReportModal
        reasons={REPORT_REASONS}
        visible={reporting !== null}
        pending={report.isPending}
        error={report.error}
        onReport={(reason) => reporting && report.mutate({ id: reporting.id, reason })}
        onClose={() => setReporting(null)}
      />
    ),
  };
}
