import { REPORT_REASONS, type ReportReason } from '@shared/chat.ts';
import { DM_MAX_LENGTH, prepareDm } from '@shared/friends.ts';
import { canRetry, type OutboxMessage, outboxReducer } from '@shared/chatOutbox.ts';
import { toRuns } from '@shared/chatRuns.ts';
import type { DmInboxThread } from '@shared/api/friends.ts';
import type { DmPageRow } from '@shared/dmInbox.ts';
import { parseDmReactions, parseQuote } from '@shared/messageExtras.ts';
import { BROADCAST, dmChannel } from '@shared/rooms.ts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import {
  memo,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import { AppState, BackHandler, View } from 'react-native';

import { Av, Btn, Round } from '@/aura/kit';
import { ChatBubble, type ChatQuote, type Delivery, TypingBubble } from '@/components/ChatBubble';
import { type ChatListItem, ChatRow, ChatScreen, DayLine, dayLabel } from '@/components/ChatScreen';
import { ChatTopBar } from '@/components/ChatTopBar';
import { DraftComposer } from '@/components/Composer';
import { EmptyState } from '@/components/EmptyState';
import { MenuItem, openMenu } from '@/components/Menu';
import { Loader } from '@/components/Loader';
import { useHideTabBar } from '@/components/TabBar';
import { setVisibleGroup } from '@/features/push/skallPush';
import { quoteJump, toChatQuote, useReplyTarget } from '@/features/chat/messageExtras';
import { ReportModal } from '@/features/chat/ReportModal';
import { ConfirmWithReport } from '@/features/friends/ConfirmWithReport';
import {
  friendKeys,
  refreshDm,
  refreshFriends,
  useDmMessages,
  useDmReactions,
  useFriends,
  useMarkThreadRead,
  useSendDm,
} from '@/features/friends/queries';
import {
  editedAt,
  editErrorText,
  isDeleted,
  useCanEdit,
  useDeleteDm,
  useEditDm,
} from '@/features/dm/edit';
import { SharedKankiRow } from '@/features/dm/SharedKanki';
import { useDmTyping } from '@/features/friends/useDmTyping';
import { useBroadcast } from '@/features/rooms/useBroadcast';
import { errorMessage } from '@/i18n/errors';
import { tr } from '@/i18n/tr';
import { track } from '@/lib/analytics';
import { ApiError, friendsApi, safetyApi } from '@/lib/api';
import { FEEL_ERROR } from '@/lib/hapticMoments';
import { confirm as openConfirm } from '@/lib/overlayStore';
import { useSeen } from '@/lib/useSeen';
import { KIT } from '@/theme/auraKit';
import { DM } from '@/theme/dm';
import { useTheme } from '@/theme/ThemeProvider';
import { ICON, SPACING } from '@/theme/tokens';
import { useAfterTransition } from '@/lib/afterTransition';
import { showToast } from '@/lib/toastStore';

type Params = { threadId: string; publicId: string; name: string };

const isDelivery = (status: string | null): status is Delivery =>
  status === 'sent' || status === 'delivered' || status === 'read';

let nextLocalId = 0;

// A row of the stream: a message from the page, or one of the reader's on its way. `key` stays the
// same from the bubble's first draw: a message sent from here keeps its waiting bubble's key when
// the server's copy takes its place, so only its mark changes (Telegram Android).
type Row = ChatListItem & {
  m?: DmPageRow;
  out?: OutboxMessage;
  // The quote of a message on its way.
  outQuote?: ChatQuote;
  first: boolean;
  last: boolean;
  day: number | null;
  // When it was written (ms): the floating day.
  at: number;
};

type Pages = readonly (readonly DmPageRow[])[];

// A DM thread with a friend (docs/arsiv/SPEC_V2.md §6.4). The dm: channel carries no data; the page is
// reread through dm_messages_page (`from_me`, never the sender's account id). Read state stays
// with the reader. The friend's photo comes from the friends list (its signed URL expires, so it
// never travels in the route). No tab bar here: the message bar sits at the bottom.
// v3 step 6 (docs/SPEC_V3.md §18.3): ticks on the own messages from their status (dm_status asks
// for a reread), a message on its way shows at once with the waiting state, and "yazıyor"
// (dm_typing) shows the other side's dots.
// Back from a conversation is Mesajlar (skall tuvali, Dm): opened from another tab, the bell or a
// profile, the conversation was the Mesajlar stack's only screen and a plain back left the tab, so
// the other conversations could not be seen.
function backToInbox(): void {
  router.dismissTo('/messages');
}

export default function DmScreen() {
  const { threadId, publicId, name } = useLocalSearchParams<Params>();
  return <DmThread threadId={threadId} publicId={publicId} name={name} />;
}

// The conversation itself, for the route and for the visual gate's `ekran/dm` (gorsel/dmFixture.tsx:
// this component over a query cache filled with the board's sample, off the network). `gateTyping`:
// the gate draws the friend typing (no Realtime there); never set by the app.
// On the DM surface (features/friends/DmSurface.tsx: built ahead, over the tabs) a conversation is
// told whether it is the one on screen and whether it has slid in; it closes through the surface.
export type DmSurfaceSlot = {
  visible: boolean;
  settled: boolean;
  onClose: (ended?: boolean) => void;
};

export function DmThread({
  threadId,
  publicId,
  name,
  gateTyping = false,
  surface,
}: Params & { gateTyping?: boolean; surface?: DmSurfaceSlot }) {
  const { scheme } = useTheme();
  // The surface covers the tab bar itself; a pushed DM hides it.
  useHideTabBar(!surface);
  const visible = surface ? surface.visible : true;
  const visibleNow = useRef(visible);
  useEffect(() => {
    visibleNow.current = visible;
  });
  // On screen, the conversation's card leaves the shade and new messages draw none (§4.AB).
  useEffect(() => {
    if (!visible) return undefined;
    setVisibleGroup(`dm:${threadId}`);
    return () => setVisibleGroup(null);
  }, [visible, threadId]);
  const queryClient = useQueryClient();
  const friend = useFriends().data?.find((f) => f.publicId === publicId);
  const photoUrl = friend?.photoUrl ?? null;
  const messages = useDmMessages(threadId);
  // iskelet.md → 3.5 and 5.5: the menu grows out of the three dots, measured as they are pressed.
  // Opened in the app's layer, never kept in this screen's state: opening it redraws no message
  // (CLAUDE.md → Çizim bütçesi). No "Vazgeç"; a tap outside closes it, Engelle red at the foot.
  const moreRef = useRef<View>(null);
  const openOptions = () =>
    openMenu(
      moreRef.current,
      <>
        <MenuItem icon="report" label={tr.dm.report} onPress={() => setReporting(true)} />
        <MenuItem
          icon="person-remove-outline"
          label={tr.friends.removeFriend}
          onPress={() => setConfirm('remove')}
        />
        <MenuItem
          negative
          icon="ban-outline"
          label={tr.friends.block}
          onPress={() => setConfirm('block')}
        />
      </>,
    );
  const [confirm, setConfirm] = useState<'remove' | 'block' | null>(null);
  const [reporting, setReporting] = useState(false);
  const [outbox, dispatch] = useReducer(outboxReducer, []);
  const dmTyping = useDmTyping(threadId);
  const { notifyTyping, clearTyping } = dmTyping;
  const typing = dmTyping.typing || gateTyping;

  // How many of the friend's messages were unread when the DM opened (the inbox's count, read
  // before opening marks them read): the DM opens at the first of them, under its line.
  const unreadNow = () =>
    queryClient
      .getQueryData<DmInboxThread[]>(friendKeys.inbox)
      ?.find((t) => t.threadId === threadId)?.unreadCount ?? 0;
  const [unreadAtOpen, setUnreadAtOpen] = useState(unreadNow);
  const markRead = useMarkThreadRead(threadId);
  // Opening the DM marks it read once it has slid in (the owner's report, 29 Ekim: marking it on
  // the tap changed the Mesajlar list and its count under the slide); the row is under the DM by
  // then. Later, while it is seen, at once.
  const routeSettled = useAfterTransition();
  const settled = surface ? surface.settled : routeSettled;
  const readWhenSettled = useRef(false);
  const markSeen = useCallback(() => {
    // Built ahead and out of sight, it reads nothing.
    if (!visibleNow.current) return;
    if (settled) markRead();
    else readWhenSettled.current = true;
  }, [settled, markRead]);
  useEffect(() => {
    if (!settled || !readWhenSettled.current) return;
    readWhenSettled.current = false;
    markRead();
  }, [settled, markRead]);
  useEffect(() => {
    if (surface && visible && settled && AppState.currentState === 'active') markRead();
  }, [surface, visible, settled, markRead]);
  // Read only while seen: what arrives behind the home screen stays unread until the DM is seen
  // again (audit CHAT-2). Being seen, the first time and every time after, marks it read.
  const seen = useSeen(markSeen);
  const sendDm = useSendDm(threadId);
  // docs/SPEC_V3.md §21: swipe a message to answer it, long press it for a reaction.
  const reply = useReplyTarget();
  const reactions = useDmReactions(threadId);
  // Each broadcast reads only the newest page and puts it in place (refreshDm); a reaction, which
  // may be on an older message, the pages loaded.
  const onMessage = useCallback(() => {
    void refreshDm(queryClient, threadId);
    if (seen() && visibleNow.current) markRead();
  }, [queryClient, threadId, markRead, seen]);
  useBroadcast(dmChannel(threadId), BROADCAST.dmMessage, onMessage);
  // A tick moved (delivered or read).
  const onStatus = useCallback(
    () => void refreshDm(queryClient, threadId),
    [queryClient, threadId],
  );
  useBroadcast(dmChannel(threadId), BROADCAST.dmStatus, onStatus);
  const onReaction = useCallback(
    () => void refreshDm(queryClient, threadId, 'all'),
    [queryClient, threadId],
  );
  useBroadcast(dmChannel(threadId), BROADCAST.dmReaction, onReaction);
  // A message was edited (by either side's phone): any loaded page may hold it.
  useBroadcast(dmChannel(threadId), BROADCAST.dmEdit, onReaction);
  // docs/SPEC_V4.md §4.X: the message being edited, in the message bar.
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  // The last message an edit started on: its bubble takes the saved text's size on a spring (the
  // motion table's A4 4.4), ready before the save lands.
  const [morphId, setMorphId] = useState<string | null>(null);
  const edit = useEditDm(threadId);
  const del = useDeleteDm(threadId);

  // While the DM slides in it shows what it opened with; what changed meanwhile comes once it is
  // in (Telegram Android holds a chat's updates during its opening animation).
  // On the surface it was built ahead with its pages: nothing to hold.
  const livePages = messages.data?.pages;
  const [heldPages, setHeldPages] = useState<Pages | undefined>(livePages);
  if (!surface && !settled && heldPages === undefined && livePages !== undefined) {
    setHeldPages(livePages);
  }
  const pages: Pages | undefined = settled || surface ? livePages : (heldPages ?? livePages);
  const server = useMemo(() => (pages ?? []).flat(), [pages]);

  // The first unread message, worked out once from the first page shown.
  const [freshId, setFreshId] = useState<string | null | undefined>(undefined);
  if (freshId === undefined && pages !== undefined) {
    const theirs = server.filter((m) => !m.from_me);
    setFreshId(
      unreadAtOpen > 0 ? (theirs[unreadAtOpen - 1]?.id ?? theirs.at(-1)?.id ?? null) : null,
    );
  }

  // On the surface each opening counts as the first: its unread count and its line are read again,
  // and once it has slid in (with the app in the foreground) it is read.
  const [openedAs, setOpenedAs] = useState(visible);
  if (surface && visible !== openedAs) {
    setOpenedAs(visible);
    if (visible) {
      setUnreadAtOpen(unreadNow());
      setFreshId(undefined);
    }
  }

  // The reader's messages sent from here: the server's id to the waiting bubble's key.
  const [sentKeys, setSentKeys] = useState<ReadonlyMap<string, string>>(() => new Map());

  // The other side's newest message: when it changes, their typing dots go.
  const newestFromThem = server.find((m) => !m.from_me)?.id;
  const seenFromThem = useRef(newestFromThem);
  useEffect(() => {
    if (newestFromThem === seenFromThem.current) return;
    seenFromThem.current = newestFromThem;
    clearTyping();
  }, [newestFromThem, clearTyping]);

  // Sending is optimistic, as in the room chat (@shared/chatOutbox.ts): the message shows at once
  // with the waiting state and is replaced by the server's copy on the reply, with the sent tick.
  // The answered message from the loaded page, for the quote shown at once.
  const replyOf = (id: string | undefined) => {
    if (!id) return undefined;
    const m = server.find((x) => x.id === id);
    return m ? { id, body: m.body, fromMe: m.from_me } : { id, body: '', fromMe: false };
  };
  const deliver = (localId: string, text: string, replyTo?: string) => {
    sendDm(text, replyOf(replyTo))
      .then((id) => {
        track('dm_sent', {});
        // The server's copy takes the waiting bubble's place (and key); the waiting one goes once
        // the copy is on the page.
        if (id) setSentKeys((keys) => new Map(keys).set(id, localId));
        else dispatch({ type: 'sent', localId });
      })
      .catch((err: unknown) =>
        dispatch({ type: 'failed', localId, errorCode: err instanceof ApiError ? err.code : null }),
      );
  };
  const submitEdit = (body: string) => {
    if (!editing || edit.isPending) return;
    edit.mutate(
      { messageId: editing.id, body },
      {
        onSuccess: () => setEditing(null),
        onError: (err) => {
          // Past the 15 minutes or the fifth edit it cannot succeed; the other refusals leave the
          // text to retry.
          if (
            err instanceof ApiError &&
            (err.code === 'edit_expired' || err.code === 'edit_limit')
          ) {
            setEditing(null);
          }
          showToast(editErrorText(err), 'error');
        },
      },
    );
  };
  const submit = (body: string, clear: () => void) => {
    if (editing) {
      submitEdit(body);
      return;
    }
    nextLocalId += 1;
    const localId = `dm-${nextLocalId}`;
    const replyTo = reply.target?.id;
    dispatch({
      type: 'send',
      localId,
      body,
      at: new Date().toISOString(),
      ...(replyTo ? { replyTo } : {}),
    });
    clear();
    reply.clear();
    deliver(localId, body, replyTo);
  };
  const retry = (m: OutboxMessage) => {
    dispatch({ type: 'retry', localId: m.localId });
    deliver(m.localId, m.body, m.replyTo);
  };

  // The same function for every row (a new one would draw every bubble again): it calls the
  // newest retry.
  const retryNow = useRef(retry);
  useEffect(() => {
    retryNow.current = retry;
  });
  const onRetry = useCallback((m: OutboxMessage) => retryNow.current(m), []);
  const onChangeDraft = (text: string) => {
    if (text.trim()) notifyTyping();
  };

  const back = () => (surface ? surface.onClose() : backToInbox());
  const leave = () => {
    void refreshFriends(queryClient, 'friendship');
    if (surface) surface.onClose(true);
    else backToInbox();
  };
  // Android's back key too (a sheet or the reaction bar, when open, takes it first); on the surface
  // only the conversation on screen takes it.
  const takesBack = visible;
  useFocusEffect(
    useCallback(() => {
      if (!takesBack) return undefined;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        // An edit in the bar goes first, then the conversation.
        if (editing) setEditing(null);
        else if (surface) surface.onClose();
        else backToInbox();
        return true;
      });
      return () => sub.remove();
    }, [editing, takesBack, surface]),
  );
  const end = useMutation({
    meta: FEEL_ERROR,
    mutationFn: ({ kind, reason }: { kind: 'remove' | 'block'; reason?: ReportReason }) =>
      kind === 'remove'
        ? friendsApi.remove(publicId, reason)
        : safetyApi.blockFriend(publicId, reason),
    onSuccess: (_data, { kind, reason }) => {
      if (kind === 'block') track('block_created', {});
      if (reason) track('report_submitted', {});
      setConfirm(null);
      leave();
    },
  });
  const report = useMutation({
    meta: FEEL_ERROR,
    mutationFn: (reason: ReportReason) => safetyApi.reportDm(threadId, reason),
    onSuccess: () => {
      track('report_submitted', {});
      setReporting(false);
      showToast(tr.safety.reportSent);
    },
  });

  // The waiting bubbles whose server copy is on the page leave the outbox (they were drawn as the
  // copy already).
  const sentLocal = useMemo(
    () => new Map([...sentKeys].map(([id, local]) => [local, id])),
    [sentKeys],
  );
  useEffect(() => {
    const onPage = new Set(server.map((m) => m.id));
    for (const [local, id] of sentLocal) {
      if (onPage.has(id) && outbox.some((o) => o.localId === local)) {
        dispatch({ type: 'sent', localId: local });
      }
    }
  }, [server, sentLocal, outbox]);

  // Newest first (the stream is drawn from the bottom up), runs and day lines worked out oldest
  // first.
  const rows = useMemo(() => {
    const onPage = new Set(server.map((m) => m.id));
    // The answered message from the loaded page, for the quote of a message on its way.
    const quoteOf = (id: string) => {
      const q = server.find((x) => x.id === id);
      return toChatQuote(
        { gone: false, id, body: q?.body ?? '', fromMe: q?.from_me ?? false, name: null },
        name,
      );
    };
    const waiting = outbox.filter((o) => {
      const id = sentLocal.get(o.localId);
      return !(id && onPage.has(id));
    });
    type Entry = {
      key: string;
      id: string;
      mine: boolean;
      at: string;
      m?: DmPageRow;
      out?: OutboxMessage;
    };
    const oldestFirst: Entry[] = [
      ...[...server].reverse().map((m) => ({
        key: sentKeys.get(m.id) ?? m.id,
        id: m.id,
        mine: m.from_me,
        at: m.created_at,
        m,
      })),
      ...waiting.map((o) => ({
        key: o.localId,
        id: o.localId,
        mine: true,
        at: o.at ?? new Date().toISOString(),
        out: o,
      })),
    ];
    return toRuns(
      oldestFirst,
      (e) => (e.mine ? 'me' : 'them'),
      (e) => e.at,
    )
      .map(({ item, first, last, day }): Row => ({
        key: item.key,
        id: item.id,
        ...(item.m ? { m: item.m } : {}),
        ...(item.out ? { out: item.out } : {}),
        ...(item.out?.replyTo ? { outQuote: quoteOf(item.out.replyTo) } : {}),
        first,
        last,
        day: day ? day.getTime() : null,
        at: Date.parse(item.at),
      }))
      .reverse();
  }, [server, outbox, sentKeys, sentLocal, name]);

  // From the DM: removing or blocking there goes back to Mesajlar, not to this DM (audit CHAT-6).
  const openProfile = () =>
    router.push({ pathname: '/people/[publicId]', params: { publicId, from: 'dm' } });
  // The newest message, for following it: the reader's own goes to the end.
  const newest = rows[0];
  const newestMine = newest ? (newest.out ? true : newest.m?.from_me) : undefined;
  const setReply = reply.setTarget;
  const onReply = useCallback(
    (m: DmPageRow) =>
      setReply({ id: m.id, quote: { name: m.from_me ? tr.chat.you : name, text: m.body } }),
    [setReply, name],
  );
  const onEdit = useCallback(
    (m: DmPageRow) => {
      reply.clear();
      setEditing({ id: m.id, text: m.body });
      setMorphId(m.id);
    },
    [reply],
  );
  // The centred confirmation (CLAUDE.md → Ekran davranışı); the dialog keeps the button waiting and
  // shows a refused call in its notice.
  const onDelete = useCallback(
    (m: DmPageRow) => {
      openConfirm({
        title: tr.dm.deleteTitle,
        note: tr.dm.deleteNote,
        icon: 'trash',
        tone: 'danger',
        confirmLabel: tr.dm.deleteConfirm,
        confirmIcon: 'trash',
        cancelLabel: tr.common.cancel,
        testID: 'dm-delete-confirm',
        onConfirm: async () => {
          await del.mutateAsync(m.id);
        },
      });
    },
    [del],
  );
  const onDiscard = useCallback(
    (m: OutboxMessage) => dispatch({ type: 'remove', localId: m.localId }),
    [],
  );
  const renderRow = (row: Row) => (
    <DmRow
      rowKey={row.key}
      m={row.m}
      out={row.out}
      outQuote={row.outQuote}
      first={row.first}
      last={row.last}
      day={row.day}
      fresh={row.id === freshId ? tr.dm.unreadLine(unreadAtOpen) : null}
      editing={row.id === editing?.id}
      answering={row.id !== undefined && row.id === reply.target?.id}
      morph={row.id === morphId}
      name={name}
      view={reactions.view}
      pick={reactions.pick}
      onReply={onReply}
      onEdit={onEdit}
      onDelete={onDelete}
      onRetry={onRetry}
      onDiscard={onDiscard}
    />
  );
  const loadOlder = () => {
    if (messages.hasNextPage && !messages.isFetchingNextPage && !messages.isFetchNextPageError) {
      void messages.fetchNextPage();
    }
  };
  // Ortak kanki (deneme özelliği): beside the typing dots, over the message bar.
  const kankiRow = (dots: ReactNode) => (
    <SharedKankiRow
      threadId={threadId}
      name={name}
      visible={visible}
      lastMessageAt={newest?.at ?? null}
      onMakeKimya={() => {
        // The surface lies over the tabs: it goes first.
        surface?.onClose();
        router.push('/profile/edit');
      }}
      typing={dots}
    />
  );
  return (
    <ChatScreen
      startAtEnd
      hidesTabBar
      awake={visible}
      newestKey={newest?.key}
      newestMine={newestMine}
      list={{
        items: rows,
        renderItem: renderRow,
        openAt: freshId,
        timeOf: (row) => row.at,
        onReachOld: loadOlder,
        latest: kankiRow(
          typing ? <TypingBubble testID="dm-typing" label={tr.dm.typingNamed(name)} /> : null,
        ),
        older: messages.isFetchingNextPage ? (
          <View className="items-center" style={{ paddingVertical: SPACING[2] }}>
            <Loader size={SPACING[8]} />
          </View>
        ) : messages.isFetchNextPageError ? (
          <View className="items-center" style={{ paddingVertical: SPACING[2] }}>
            <Btn
              sm
              variant="glassy"
              label={tr.common.retry}
              onPress={() => void messages.fetchNextPage()}
            />
          </View>
        ) : null,
        // Loading and its error (audit CHAT-8): the DM is never shown empty while it loads or
        // when it could not be read.
        empty: messages.isPending ? (
          <View className="flex-1">
            <EmptyState kind="loading" body={tr.common.loading} />
          </View>
        ) : messages.isError ? (
          <EmptyState
            page
            kind="error"
            body={errorMessage(messages.error)}
            error={messages.error}
            action={{ label: tr.common.retry, onPress: () => void messages.refetch() }}
          />
        ) : (
          // Yeni arayüz tuvali, DmBos: the riso, its title and sentence on a card of the surface,
          // 44 from the sides, a little over the middle (`translateY(-58%)`).
          <View className="flex-1 justify-center" style={{ paddingHorizontal: DM.empty.side }}>
            <View
              testID="dm-empty"
              style={{
                transform: [{ translateY: -DM.empty.lift }],
                borderRadius: DM.empty.radius,
                paddingTop: DM.empty.padTop,
                paddingHorizontal: DM.empty.padX,
                paddingBottom: DM.empty.padBottom,
                backgroundColor: DM[scheme].emptyCard.fill,
                boxShadow: DM[scheme].emptyCard.shadow || undefined,
                borderWidth: DM[scheme].emptyCard.edge ? KIT.size.edge : 0,
                borderColor: DM[scheme].emptyCard.edge || undefined,
              }}
            >
              <EmptyState
                kind="empty"
                riso="dm"
                compact
                inCard
                title={tr.dm.emptyTitle}
                body={tr.dm.emptyHint}
              />
            </View>
            <View
              style={{ position: 'absolute', left: DM.side, right: DM.side, bottom: 0 }}
              pointerEvents="box-none"
            >
              {kankiRow(null)}
            </View>
          </View>
        ),
      }}
      top={
        <ChatTopBar
          dm
          onBack={back}
          title={name}
          // iskelet.md → 5.5: "yazıyor…" under the name while the friend types; otherwise "Profili
          // gör" (yeni arayüz tuvali, DmSohbet `.who span`), the capsule opening the profile.
          subtitle={typing ? tr.dm.typingTitle : tr.dm.seeProfile}
          leading={
            <Av
              size="bar"
              name={name}
              photoUrl={photoUrl}
              board={{
                ring: DM.bar.ring,
                ringColor: DM[scheme].faceRing,
                shadow: DM[scheme].faceShadow,
              }}
            />
          }
          onPressTitle={openProfile}
          titleAccessibilityLabel={name}
          actions={
            <View
              ref={moreRef}
              collapsable={false}
              style={{
                width: DM.bar.moreW,
                height: DM.bar.more,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {/* DmSohbet `.ib`: a bare button 40 × 44, the three dots 20 in the ink. */}
              <Round
                glassy={false}
                side={DM.bar.moreW}
                icon="moreV"
                iconSize={ICON.md}
                label={tr.friends.more}
                onPress={openOptions}
              />
            </View>
          }
        />
      }
      composer={
        <DraftComposer
          capsule
          inputTestID="dm-input"
          sendTestID="dm-send"
          sendLabel={tr.dm.send}
          placeholder={tr.dm.placeholder}
          prepare={prepareDm}
          onDraftChange={onChangeDraft}
          maxLength={DM_MAX_LENGTH}
          onSend={submit}
          replyTo={reply.target?.quote}
          onCancelReply={reply.clear}
          sending={edit.isPending}
          edit={
            editing
              ? { id: editing.id, text: editing.text, onCancel: () => setEditing(null) }
              : undefined
          }
        />
      }
    >
      <ReportModal
        reasons={REPORT_REASONS}
        visible={reporting}
        pending={report.isPending}
        error={report.error}
        onReport={(reason) => report.mutate(reason)}
        onClose={() => setReporting(false)}
      />
      <ConfirmWithReport
        reasons={REPORT_REASONS}
        visible={confirm !== null}
        title={confirm === 'block' ? tr.safety.blockNamedTitle(name) : tr.friends.removeFriend}
        hint={confirm === 'block' ? tr.friends.blockHint : tr.friends.removeHint}
        confirmLabel={confirm === 'block' ? tr.friends.blockConfirm : tr.friends.removeConfirm}
        confirmIcon={confirm === 'block' ? 'block' : undefined}
        // iskelet.md → 3.5: the person's picture over the sentence (tuval Dm: 64 in a 3 white
        // ring, its soft shadow).
        picture={
          <Av
            size="lg"
            name={name}
            photoUrl={photoUrl}
            board={{
              ring: DM.confirm.ring,
              ringColor: DM[scheme].confirm.ring,
              shadow: DM[scheme].confirm.faceShadow,
            }}
          />
        }
        pending={end.isPending}
        error={end.error}
        onConfirm={(reason) => confirm && end.mutate({ kind: confirm, reason })}
        onClose={() => setConfirm(null)}
      />
    </ChatScreen>
  );
}

// One message of the stream. The server's copy of a message sent from here is the same row as its
// waiting bubble (the same key and component): only its mark changes, the clock to the tick. A row
// whose message did not change is not drawn again (memo: the message is the same object, from
// @shared/dmPages.ts).
const DmRow = memo(function DmRow({
  rowKey,
  m,
  out,
  outQuote,
  first,
  last,
  day,
  fresh,
  editing,
  answering,
  morph,
  name,
  view,
  pick,
  onReply,
  onEdit,
  onDelete,
  onRetry,
  onDiscard,
}: {
  rowKey: string;
  m: DmPageRow | undefined;
  out: OutboxMessage | undefined;
  outQuote: ChatQuote | undefined;
  first: boolean;
  last: boolean;
  day: number | null;
  // DmSohbet `.new`: "2 yeni mesaj" over the first unread message.
  fresh: string | null;
  editing: boolean;
  answering: boolean;
  morph: boolean;
  name: string;
  view: ReturnType<typeof useDmReactions>['view'];
  pick: ReturnType<typeof useDmReactions>['pick'];
  onReply: (m: DmPageRow) => void;
  onEdit: (m: DmPageRow) => void;
  onDelete: (m: DmPageRow) => void;
  onRetry: (m: OutboxMessage) => void;
  onDiscard: (m: OutboxMessage) => void;
}) {
  return (
    <ChatRow id={rowKey} first={first} day={day !== null} mine={!!out || !!m?.from_me}>
      {(jumpTo) => (
        <>
          {day !== null ? <DayLine label={dayLabel(new Date(day))} /> : null}
          {fresh ? <DayLine fresh label={fresh} /> : null}
          {/* One bubble element for the message on its way and for the server's copy that takes
              its place (the same key): the bubble is not built again and keeps its size (the
              owner's report, 25 Kasım: it grew and shrank as the tick came). */}
          {m || out ? (
            <DmBubble
              m={m}
              out={out}
              outQuote={outQuote}
              name={name}
              first={first}
              last={last}
              editing={editing}
              answering={answering}
              morph={morph}
              jumpTo={jumpTo}
              view={view}
              pick={pick}
              onReply={onReply}
              onEdit={onEdit}
              onDelete={onDelete}
              onRetry={onRetry}
              onDiscard={onDiscard}
            />
          ) : null}
        </>
      )}
    </ChatRow>
  );
});

function DmBubble({
  m,
  out,
  outQuote,
  onRetry,
  onDiscard,
  name,
  first,
  last,
  editing,
  answering,
  morph,
  jumpTo,
  view,
  pick,
  onReply,
  onEdit,
  onDelete,
}: {
  m: DmPageRow | undefined;
  out: OutboxMessage | undefined;
  outQuote: ChatQuote | undefined;
  onRetry: (m: OutboxMessage) => void;
  onDiscard: (m: OutboxMessage) => void;
  name: string;
  first: boolean;
  last: boolean;
  editing: boolean;
  answering: boolean;
  morph: boolean;
  jumpTo: (id: string) => void;
  view: ReturnType<typeof useDmReactions>['view'];
  pick: ReturnType<typeof useDmReactions>['pick'];
  onReply: (m: DmPageRow) => void;
  onEdit: (m: DmPageRow) => void;
  onDelete: (m: DmPageRow) => void;
}) {
  // "Düzenle" only on one's own message, in the 15 minutes after it was sent (docs/SPEC_V4.md §4.X).
  const canEdit = useCanEdit(m?.created_at ?? out?.at ?? '', !!m?.from_me);
  if (!m) {
    if (!out) return null;
    return (
      <ChatBubble
        text={out.body}
        mine
        first={first}
        last={last}
        quote={outQuote}
        // On its way: its time and a clock where the ticks go (Telegram Android).
        {...(out.status === 'sending'
          ? {
              time: tr.chat.time(out.at ?? new Date().toISOString()),
              delivery: 'sending' as const,
            }
          : {
              state: 'failed' as const,
              // Its time stays, the red mark in the ticks' place (docs/decisions/balon-tik.md).
              time: tr.chat.time(out.at ?? new Date().toISOString()),
              failedText: out.errorCode ? tr.errors[out.errorCode] : undefined,
              onRetry: canRetry(out) ? () => onRetry(out) : undefined,
              onDiscard: () => onDiscard(out),
            })}
      />
    );
  }
  const gone = isDeleted(m);
  const edited = !gone && editedAt(m) !== null;
  const clock = tr.chat.time(m.created_at);
  const counts = parseDmReactions(m.reactions);
  const quote = parseQuote(m.reply_to);
  return (
    <ChatBubble
      testID={`dm-message-${m.id}`}
      text={gone ? tr.dm.deleted : m.body}
      gone={gone}
      mine={m.from_me}
      quote={toChatQuote(quote, name)}
      onPressQuote={quoteJump(quote, jumpTo)}
      reactions={gone ? undefined : view(m.id, counts)}
      onToggleReaction={gone ? undefined : (emoji) => pick(m.id, counts, emoji)}
      onReact={gone ? undefined : (emoji) => pick(m.id, counts, emoji)}
      onReply={gone ? undefined : () => onReply(m)}
      first={first}
      last={last}
      time={clock}
      edited={edited ? tr.dm.edited : undefined}
      editing={editing}
      answering={answering}
      morph={morph}
      // tuval DmMenuSureDoldu: one's own message past its 15 minutes says why "Düzenle" is gone.
      menuNote={m.from_me && !gone && !canEdit ? tr.dm.editWindowNote : undefined}
      actions={
        gone || !m.from_me
          ? undefined
          : [
              ...(canEdit
                ? [
                    {
                      label: tr.dm.edit,
                      icon: 'create-outline' as const,
                      onPress: () => onEdit(m),
                      testID: 'dm-edit',
                    },
                  ]
                : []),
              {
                label: tr.dm.delete,
                icon: 'trash' as const,
                negative: true,
                onPress: () => onDelete(m),
                testID: 'dm-delete',
              },
            ]
      }
      // Every own message its own ticks (the owner's call, 5 Aralık, docs/decisions/balon-tik.md).
      delivery={m.from_me && isDelivery(m.status) ? m.status : undefined}
      // A DM shows no photo or name by the bubbles (skall tuvali, Dm): the top bar says who it is
      // and opens the profile.
    />
  );
}
