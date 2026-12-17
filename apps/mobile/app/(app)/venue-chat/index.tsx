import { REPORT_REASONS, type ReportReason } from '@shared/chat.ts';
import {
  canRetry,
  mergeOutbox,
  type OutboxMessage,
  outboxReducer,
  QUIET_RETRY_MS,
  retriesQuietly,
} from '@shared/chatOutbox.ts';
import { toRuns } from '@shared/chatRuns.ts';
import { callStands, type TableCall, withCalls } from '@shared/tableCall.ts';
import { setBalloonOf } from '@shared/gifts.ts';
import type { ReactionCount } from '@shared/messageExtras.ts';
import type { Reaction } from '@shared/reactions.ts';
import {
  prepareVenueMessage,
  senderLabel,
  VENUE_CHAT,
  VENUE_CHAT_REACTION_BROADCAST,
  VENUE_CHAT_REMOVED_BROADCAST,
  type VenueChatMessage,
  venueChatChannel,
} from '@shared/venueChat.ts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { memo, useEffect, useMemo, useReducer, useState } from 'react';
import { View } from 'react-native';

import { Banner } from '@/components/Banner';
import { ChatBubble, type ChatQuote, skinMovers } from '@/components/ChatBubble';
import { SET_BALLOONS, type SetBalloon } from '@/theme/setBalloons';
import { ChatRow, ChatScreen, DayLine, dayLabel } from '@/components/ChatScreen';
import { ChatTopBar } from '@/components/ChatTopBar';
import { DraftComposer } from '@/components/Composer';
import { EmptyState } from '@/components/EmptyState';
import { IdentityToggle } from '@/components/IdentityToggle';
import { ChatLookAvatar, LookAvatar } from '@/components/LookAvatar';
import { Menu, MenuItem } from '@/components/Menu';
import { Screen } from '@/components/Screen';
import { PageTop } from '@/components/PageTop';
import { Sheet } from '@/components/Sheet';
import { CHAT_MUTES_KEY, ChatOptionsMenu } from '@/features/chat/ChatOptionsMenu';
import { ReportModal } from '@/features/chat/ReportModal';
import { useFreshLine } from '@/features/chat/fresh';
import { OlderFoot } from '@/features/chat/OlderFoot';
import { useOlderPages } from '@/features/chat/useOlderPages';
import {
  quoteJump,
  reactionsShown,
  type ReplyTarget,
  toChatQuote,
  useReplyTarget,
} from '@/features/chat/messageExtras';
import { IdentitySheet } from '@/features/checkin/IdentitySheet';
import { useActiveTable } from '@/features/checkin/useActiveTable';
import { ConfirmWithReport } from '@/features/friends/ConfirmWithReport';
import { refreshFriends } from '@/features/friends/queries';
import { useOwnPhoto } from '@/features/profile/useOwnPhoto';
import { useCurrentRoom } from '@/features/rooms/queries';
import { useBroadcast } from '@/features/rooms/useBroadcast';
import {
  readVenueChatNewer,
  readVenueChatOlder,
  useVenueChat,
  useVenueChatReactions,
  venueChatKeys,
  markVenueChatSeen,
} from '@/features/venueChat/queries';
import { errorMessage } from '@/i18n/errors';
import { EmptyScene } from '@/aura/EmptyScene';
import { Av, Btn, Glass, T } from '@/aura/kit';
import { tr } from '@/i18n/tr';
import { KIT } from '@/theme/auraKit';
import { CHAT_LOOK } from '@/theme/chatLook';
import { SCENE_IN_CARD } from '@/theme/pastelArt';
import { track } from '@/lib/analytics';
import { ApiError, safetyApi, venueChatApi } from '@/lib/api';
import { FEEL_ERROR } from '@/lib/hapticMoments';
import { requestKey } from '@/lib/requestKey';
import { sameRowProps } from '@/lib/rowEqual';
import { useModeratorHide } from '@/features/moderation/useModeratorHide';
import { useLatestCallback } from '@/lib/useLatestCallback';
import { useFlash } from '@/lib/useFlash';
import { useNow } from '@/lib/useNow';
import { Tap } from '@/motion';
import { useDailyQuestion } from '@/features/venueChat/DailyQuestion';
import { nameInk } from '@/theme/nameInk';
import { useTheme } from '@/theme/ThemeProvider';
import { type ColorScheme, SPACING } from '@/theme/tokens';
import { FxMoves } from '@/components/FxSvg';

// The venue's chat room (docs/SPEC_V3.md §7; skall tuvali, Mekan sohbeti panoları): everyone with a
// live table at the venue reads and writes, with the check-in's identity (docs/SPEC_V4.md §4.D):
// the capsule and its nick, or the name and the photo. The toggle in the top bar says which,
// and changes it once per check-in. A sender's face opens their card (profile, mute, report,
// block); a held message its faces and actions (reply; report, or delete one's own).
// The accessories move here (the owner's call, 7 Kasım; components/FxSvg.tsx → FxMoves), drawn by
// the native player (4 Aralık; components/capsulePlayer/NativeFx.tsx).
export default function VenueChatScreen() {
  return (
    <FxMoves>
      <VenueChatScreenBody />
    </FxMoves>
  );
}

function VenueChatScreenBody() {
  const { colors, scheme } = useTheme();
  const queryClient = useQueryClient();
  const table = useActiveTable();
  const venueId = table.data?.venue_id;
  const sessionId = table.data?.id;
  const page = useVenueChat(venueId, sessionId);
  // A call's line goes when its time runs out: the clock runs only while one stands.
  const now = useNow(CALL_TICK_MS, (page.data?.calls.length ?? 0) > 0);
  // Read while open: Mekan's count starts again from leaving.
  useEffect(() => {
    if (!sessionId) return undefined;
    markVenueChatSeen(sessionId);
    return () => markVenueChatSeen(sessionId);
  }, [sessionId]);
  const currentRoom = useCurrentRoom(table.data);
  const identity = page.data?.identity ?? table.data?.identity ?? null;
  const photo = useOwnPhoto();
  const [sheet, setSheet] = useState<'identity' | null>(null);
  const [person, setPerson] = useState<VenueChatMessage | null>(null);
  const [reporting, setReporting] = useState<VenueChatMessage | null>(null);
  const [blocking, setBlocking] = useState<VenueChatMessage | null>(null);
  const [note, flash] = useFlash();
  const daily = useDailyQuestion();
  // docs/SPEC_V3.md §21: swipe a message to answer it, hold it for a face.
  const reply = useReplyTarget();
  // Opened light: the newest messages while the screen slides in, the rest after.
  const reactions = useVenueChatReactions(venueId);
  // The live page, and over it the older pages read as the list reaches its top.
  const older = useOlderPages({
    key: `${venueId ?? ''}:${sessionId ?? ''}`,
    newest: page.data?.messages,
    pageSize: VENUE_CHAT.pageSize,
    dated: (m: VenueChatMessage) => ({ id: m.id, at: m.createdAt }),
    read: (before: string) => readVenueChatOlder(venueId ?? '', before),
  });
  // A reaction moved or a message went: on the older pages too (the newest page reads again in
  // useVenueChat).
  useBroadcast(
    venueId ? venueChatChannel(venueId) : null,
    VENUE_CHAT_REACTION_BROADCAST,
    older.reread,
  );
  useBroadcast(
    venueId ? venueChatChannel(venueId) : null,
    VENUE_CHAT_REMOVED_BROADCAST,
    older.reread,
  );
  const messages = page.data ? older.rows : undefined;
  const fresh = useFreshLine(venueId && `venue:${venueId}`, messages);

  const refresh = () => {
    if (venueId) void queryClient.invalidateQueries({ queryKey: venueChatKeys.messages(venueId) });
  };
  // Sending is optimistic, one message at a time as in the DM (Grup 3, P5; @shared/chatOutbox.ts):
  // the bubble shows at once, faded with "Gönderiliyor…", and the bar stays free. Each message has
  // its own clientId (its localId); "Tekrar dene" sends it again with the same one, the same bubble
  // goes back to sending, and the server writes it once.
  const [outbox, dispatch] = useReducer(outboxReducer, []);
  // clientId → the server's messageId: the waiting bubble keeps its key until the server's copy is
  // on the page, then gives it to the copy.
  const [sentIds, setSentIds] = useState<ReadonlyMap<string, string>>(new Map());
  const send = useMutation({
    meta: FEEL_ERROR,
    mutationFn: ({
      text,
      replyTo,
      clientId,
    }: {
      text: string;
      replyTo?: string;
      clientId: string;
    }) =>
      venueChatApi.sendAs(venueId ?? '', text, identity?.mode ?? 'anonymous', replyTo, clientId),
  });
  const deliver = (m: { localId: string; body: string; replyTo?: string }, attempt = 0) => {
    send
      .mutateAsync({
        text: m.body,
        clientId: m.localId,
        ...(m.replyTo ? { replyTo: m.replyTo } : {}),
      })
      .then(({ messageId }) => {
        track('venue_chat_sent', { profiled: identity?.mode === 'profiled' });
        setSentIds((ids) => new Map(ids).set(m.localId, messageId));
        if (venueId && sessionId) readVenueChatNewer(queryClient, venueId, sessionId);
      })
      .catch((err: unknown) => {
        const errorCode = err instanceof ApiError ? err.code : null;
        // The flood guard: sent again by itself, nothing shown (docs/SPEC_V3.md §7).
        if (retriesQuietly(errorCode, attempt)) {
          setTimeout(() => deliver(m, attempt + 1), QUIET_RETRY_MS);
          return;
        }
        dispatch({ type: 'failed', localId: m.localId, errorCode });
        // The identity changed elsewhere (or the photo went): nothing was sent; the line over the
        // bar shows the identity again, the bubble says why.
        if (errorCode === 'identity_mismatch' || errorCode === 'photo_required') {
          void queryClient.invalidateQueries({ queryKey: ['activeTable'] });
          refresh();
        }
      });
  };
  const submit = (body: string, clear: () => void) => {
    const replyTo = reply.target?.id;
    const m = { localId: requestKey(), body, ...(replyTo ? { replyTo } : {}) };
    dispatch({ type: 'send', ...m, at: new Date().toISOString() });
    clear();
    reply.clear();
    deliver(m);
  };
  const retry = (m: OutboxMessage) => {
    dispatch({ type: 'retry', localId: m.localId });
    deliver(m);
  };
  const onRetry = useLatestCallback((m: OutboxMessage) => retry(m));
  const onDiscard = useLatestCallback((m: OutboxMessage) =>
    dispatch({ type: 'remove', localId: m.localId }),
  );
  const report = useMutation({
    meta: FEEL_ERROR,
    mutationFn: ({ id, reason }: { id: string; reason: ReportReason }) =>
      safetyApi.reportVenueChat(id, reason),
    onSuccess: () => {
      track('venue_chat_reported', {});
      setReporting(null);
      flash(tr.safety.reportSent);
      refresh();
    },
  });
  const block = useMutation({
    meta: FEEL_ERROR,
    mutationFn: ({ id, reason }: { id: string; reason: ReportReason | undefined }) =>
      safetyApi.blockVenueChat(id, reason),
    onSuccess: () => {
      setBlocking(null);
      refresh();
      // Blocking a friend also ends the friendship (audit CHAT-5).
      void refreshFriends(queryClient, 'friendship');
    },
  });
  const mute = useMutation({
    meta: FEEL_ERROR,
    mutationFn: (m: VenueChatMessage) => venueChatApi.mute(m.id),
    onSuccess: (_data, m) => {
      setPerson(null);
      flash(tr.venueChat.mutedToast(senderLabel(m)));
      void queryClient.invalidateQueries({ queryKey: MUTES_KEY });
      refresh();
    },
  });
  // A moderator's "Kaldır" (docs/SPEC_V4.md §4.AF); null for anyone else. Kept one function for
  // the rows (sameRowProps compares functions by identity).
  const hide = useModeratorHide('venue_chat', () => {
    flash(tr.moderation.hidden);
    refresh();
  });
  const onModerate = useLatestCallback((id: string) => hide?.(id));
  const remove = useMutation({
    meta: FEEL_ERROR,
    mutationFn: (id: string) => venueChatApi.remove(id),
    onSuccess: () => {
      flash(tr.venueChat.deleted);
      refresh();
    },
  });

  // Each sender's name keeps one colour, in their bubbles and in quotes of them; the viewer's own
  // name in a quote is in the accent.
  const quoteOf = (q: VenueChatMessage['replyTo']) => venueQuote(q, scheme, colors.accent);

  // The waiting bubbles whose server copy is on the page leave the outbox (drawn as the copy now).
  const onPage = useMemo(() => new Set((messages ?? []).map((m) => m.id)), [messages]);
  useEffect(() => {
    for (const [localId, id] of sentIds) {
      if (onPage.has(id) && outbox.some((o) => o.localId === localId)) {
        dispatch({ type: 'sent', localId });
      }
    }
  }, [onPage, sentIds, outbox]);
  // In time order (a message from someone else can come while one of the viewer's waits).
  const entries = mergeOutbox(
    messages ?? [],
    (m) => m.createdAt,
    outbox,
    sentIds,
    new Date().toISOString(),
  );
  // The answered message from the loaded page, for the quote of a message on its way.
  const outQuote = (id: string | undefined) => {
    if (!id) return undefined;
    const q = messages?.find((x) => x.id === id);
    return quoteOf(
      q
        ? {
            gone: false,
            id,
            body: q.body,
            fromMe: q.fromMe,
            name: q.fromMe ? null : senderLabel(q),
          }
        : { gone: false, id, body: '', fromMe: false, name: null },
    );
  };

  if (!table.isPending && !venueId) {
    return (
      <Screen top={<PageTop title={tr.venueChat.open} onBack={() => router.back()} />}>
        <EmptyState kind="empty" riso="venueChatLocked" body={tr.venueChat.noTable} />
      </Screen>
    );
  }

  const runs = toRuns(
    entries,
    (e) =>
      e.out || e.m?.fromMe
        ? ''
        : (e.m?.senderKey ?? `${e.m?.profiled ? 'p' : 'a'}:${e.m ? senderLabel(e.m) : ''}`),
    (e) => e.at,
  );
  const profiled = identity?.mode === 'profiled';

  // Newest first: the stream is drawn from the bottom up, as the DM's (Telegram Android's chat; the
  // owner's call, 30 Ekim). Runs and day lines worked out oldest first.
  const said = runs
    .map(({ item, first, last, day }) => ({
      key: item.key,
      id: item.m?.id ?? item.key,
      m: item.m,
      out: item.out,
      call: undefined as TableCall | undefined,
      first,
      last,
      day,
    }))
    .reverse();
  // "Oyuncu aranıyor" (docs/SPEC_V4.md §4.AG): each standing call is an unnamed line at its time,
  // gone once its time runs out (the next read drops it too).
  const calls = (page.data?.calls ?? [])
    .filter((c) => callStands(c, now))
    .map((c) => ({
      key: `call:${c.roomId}:${c.calledAt}`,
      id: `call:${c.roomId}`,
      m: undefined,
      out: undefined,
      call: c,
      first: true,
      last: true,
      day: null,
      calledAt: c.calledAt,
    }));
  const rows = withCalls(said, (r) => r.m?.createdAt ?? r.out?.at ?? '', calls);
  const newest = rows[0];
  const movers = skinMovers(rows, (r) => !!r.m && balloonOf(r.m) !== null);
  const { pending } = reactions;
  const renderRow = ({ key, m, out, call, first, last, day }: (typeof rows)[number]) =>
    call ? (
      <CallLine gameTag={call.gameTag} />
    ) : out ? (
      <VenueMessageRow
        out={out}
        outQuote={outQuote(out.replyTo)}
        first={first}
        last={last}
        day={day ? day.getTime() : null}
        onRetry={onRetry}
        onDiscard={onDiscard}
      />
    ) : m ? (
      <VenueMessageRow
        m={m}
        first={first}
        last={last}
        day={day ? day.getTime() : null}
        fresh={m.id === fresh}
        skinMoves={movers.has(key)}
        pend={m.id in pending ? (pending[m.id] ?? null) : undefined}
        pick={reactions.pick}
        onReply={reply.setTarget}
        onDelete={remove.mutate}
        onReport={setReporting}
        onModerate={hide ? onModerate : undefined}
        onPerson={setPerson}
      />
    ) : (
      <View />
    );

  return (
    <ChatScreen
      wall="mekan"
      testID="venue-chat-messages"
      startAtEnd
      newestKey={newest?.key}
      newestMine={newest ? (newest.out ? true : newest.call ? false : newest.m?.fromMe) : undefined}
      list={{
        items: rows,
        renderItem: renderRow,
        openAt: fresh,
        timeOf: (row) => Date.parse(row.m?.createdAt ?? row.out?.at ?? row.call?.calledAt ?? ''),
        onReachOld: older.loadOlder,
        older: (
          <OlderFoot
            loading={older.loadingOlder}
            failed={older.olderFailed}
            onRetry={older.retryOlder}
          />
        ),
        empty: page.isPending ? (
          <View className="flex-1">
            <EmptyState kind="loading" body={tr.common.loading} />
          </View>
        ) : page.isError ? (
          <EmptyState
            page
            kind="error"
            body={errorMessage(page.error)}
            error={page.error}
            action={{ label: tr.common.retry, onPress: () => void page.refetch() }}
          />
        ) : (
          <View className="flex-1 justify-end gap-2">
            {/* U26 (MekanSohbetiBos): a glass card, the counter's scene (BosHepsi), h3 and fine. */}
            <Glass
              style={{
                alignItems: 'center',
                gap: KIT.venueChatEmpty.gap,
                paddingHorizontal: KIT.venueChatEmpty.padX,
                paddingVertical: KIT.venueChatEmpty.padY,
              }}
            >
              <EmptyScene
                scene="counter"
                width={SCENE_IN_CARD.width}
                height={SCENE_IN_CARD.height}
              />
              <T v="h3" center>
                {tr.venueChat.emptyTitle}
              </T>
              <T v="fine" center>
                {profiled ? tr.venueChat.emptyProfiled : tr.venueChat.emptyAnonymous(photo.nick)}
              </T>
            </Glass>
            <DayLine label={tr.chat.today} />
          </View>
        ),
      }}
      top={
        <ChatTopBar
          dm
          onBack={() => router.back()}
          // Yeni arayüz tuvali, MekanSohbet: the title in the capsule with the identity toggle; under
          // it the last writers' small faces (the live dot went, the owner's call, 6 Aralık) (the board's "N kişi" has no data
          // here), never taller or narrower as writers come (the owner's calls, 6 and 8 Kasım).
          title={tr.venueChat.open}
          titleLines={1}
          under={<Writers messages={messages ?? []} />}
          toggle={
            identity ? (
              <IdentityToggle
                testID="venue-chat-mode"
                mode={identity.mode}
                locked={identity.switchUsed}
                size={CHAT_LOOK.toggle}
                onPick={() => setSheet('identity')}
                onLocked={() => flash(tr.identity.used)}
              />
            ) : null
          }
          // MekanSohbetSecenek: the soft round outside the capsule and the menu grown out of it.
          more={<ChatOptionsMenu label={tr.venueChat.options} testID="venue-chat-options" />}
        />
      }
      composer={
        <DraftComposer
          inputTestID="venue-chat-input"
          sendTestID="venue-chat-send"
          sendLabel={tr.venueChat.send}
          placeholder={tr.venueChat.placeholder}
          prepare={prepareVenueMessage}
          blocked={!identity}
          maxLength={VENUE_CHAT.maxLength}
          onSend={submit}
          replyTo={reply.target?.quote}
          onCancelReply={reply.clear}
          above={
            note ? (
              <Banner tone="info" body={note} testID="venue-chat-note" />
            ) : (
              (daily ?? undefined)
            )
          }
        />
      }
    >
      {identity ? (
        <IdentitySheet
          visible={sheet === 'identity'}
          onClose={() => setSheet(null)}
          toAnonymous={identity.mode === 'profiled'}
          atTable={!!currentRoom.data}
          onChanged={refresh}
        />
      ) : null}
      <Sheet visible={person !== null} onClose={() => setPerson(null)}>
        {person ? (
          <>
            <View className="flex-row items-center" style={{ gap: SPACING[3] }}>
              {faceOf(person, 'md')}
              <View className="flex-1">
                <T v="title">{senderLabel(person)}</T>
                <T v="fine">
                  {person.profiled ? tr.venueChat.profiledPerson : tr.venueChat.anonymousPerson}
                </T>
              </View>
            </View>
            {person.profiled ? (
              <Btn
                block
                label={tr.venueChat.seeProfile}
                testID="venue-chat-see-profile"
                onPress={() => {
                  const id = person.id;
                  setPerson(null);
                  router.push({ pathname: '/venue-chat/[messageId]', params: { messageId: id } });
                }}
              />
            ) : (
              <T v="fine">{tr.venueChat.anonymousNote}</T>
            )}
            <Menu>
              <MenuItem
                label={tr.venueChat.mute}
                icon="volume-mute-outline"
                testID="venue-chat-mute"
                loading={mute.isPending}
                onPress={() => mute.mutate(person)}
              />
              <MenuItem
                label={tr.safety.report}
                icon="alert"
                negative
                onPress={() => {
                  setReporting(person);
                  setPerson(null);
                }}
              />
              <MenuItem
                label={tr.safety.block}
                icon="ban-outline"
                negative
                onPress={() => {
                  setBlocking(person);
                  setPerson(null);
                }}
              />
            </Menu>
            {mute.isError ? <Banner tone="danger" body={errorMessage(mute.error)} /> : null}
          </>
        ) : null}
      </Sheet>
      <ReportModal
        reasons={REPORT_REASONS}
        visible={reporting !== null}
        pending={report.isPending}
        error={report.error}
        onReport={(reason) => reporting && report.mutate({ id: reporting.id, reason })}
        onClose={() => setReporting(null)}
      />
      <ConfirmWithReport
        reasons={REPORT_REASONS}
        visible={blocking !== null}
        title={
          blocking && senderLabel(blocking)
            ? tr.safety.blockNamedTitle(senderLabel(blocking))
            : tr.venueChat.blockConfirmTitle
        }
        hint={tr.venueChat.blockConfirmBody}
        confirmLabel={tr.safety.blockConfirm}
        confirmIcon="block"
        pending={block.isPending}
        error={block.error}
        onConfirm={(reason) => blocking && block.mutate({ id: blocking.id, reason })}
        onClose={() => setBlocking(null)}
      />
    </ChatScreen>
  );
}

const MUTES_KEY = CHAT_MUTES_KEY;
const CALL_TICK_MS = 30_000;

// "Oyuncu aranıyor" (docs/SPEC_V4.md §4.AG): a table's call for players as an unnamed line in the
// stream, the glass pill of the day line with its words and "Lobiye git"; a press opens Mekan, its
// lobby. It says only what the lobby shows: the game tag, never the table's name or anyone in it.
const CallLine = memo(function CallLine({ gameTag }: { gameTag: TableCall['gameTag'] }) {
  const { colors } = useTheme();
  const text = tr.venueChat.call(gameTag ? tr.concepts[gameTag] : null);
  return (
    <Tap
      testID="venue-chat-call"
      accessibilityLabel={`${text}. ${tr.venueChat.callGo}`}
      onPress={() => router.navigate('/venue')}
      style={{ alignSelf: 'center', maxWidth: '100%', marginVertical: SPACING[2] }}
    >
      <Glass
        sm
        radius={KIT.size.chip}
        style={{
          alignItems: 'center',
          paddingHorizontal: SPACING[4],
          paddingVertical: SPACING[2],
        }}
      >
        <T v="fine" ink center>
          {text}
        </T>
        <T v="fine" strong center color={colors.accent}>
          {tr.venueChat.callGo}
        </T>
      </Glass>
    </Tap>
  );
});

function venueQuote(q: VenueChatMessage['replyTo'], scheme: ColorScheme, accent: string) {
  const base = toChatQuote(q);
  if (!base || !q || q.gone) return base;
  return { ...base, color: q.fromMe ? accent : nameInk(scheme, base.name) };
}

// A face: the kit's (Av) for a profile and the rare anonymous message without a capsule look, the
// capsule otherwise. `md` 44 in the person's sheet (temel), `list` 40 in the stream (CHAT_LOOK.face).
function faceOf(m: VenueChatMessage, size: 'list' | 'md', inStream = false) {
  const side = KIT.size.av[size];
  return m.senderLook && !m.profiled ? (
    // In the stream the face moves only on the screen (ChatLookAvatar); elsewhere always.
    inStream ? (
      <ChatLookAvatar look={m.senderLook} size={side} id={m.id} />
    ) : (
      <LookAvatar look={m.senderLook} size={side} />
    )
  ) : (
    <Av name={senderLabel(m)} photoUrl={m.profiled ? m.photoUrl : null} size={size} />
  );
}

type VenueMessageRowProps = {
  m?: VenueChatMessage;
  out?: OutboxMessage;
  outQuote?: ChatQuote;
  first: boolean;
  last: boolean;
  day: number | null;
  fresh?: boolean;
  skinMoves?: boolean;
  pend?: Reaction | null;
  pick?: (messageId: string, list: readonly ReactionCount[] | undefined, emoji: string) => void;
  onReply?: (target: ReplyTarget) => void;
  onDelete?: (id: string) => void;
  onReport?: (m: VenueChatMessage) => void;
  // A moderator's "Kaldır" (docs/SPEC_V4.md §4.AF); only on a moderator's phone.
  onModerate?: (id: string) => void;
  onPerson?: (m: VenueChatMessage) => void;
  onRetry?: (m: OutboxMessage) => void;
  onDiscard?: (m: OutboxMessage) => void;
};

// One row of the venue chat. Memoised: a new message, or another message's reaction, leaves the
// row as it is (data compared by content, functions by identity: sameRowProps).
const VenueMessageRow = memo(function VenueMessageRow({
  m,
  out,
  outQuote,
  first,
  last,
  day,
  fresh = false,
  skinMoves = false,
  pend,
  pick,
  onReply,
  onDelete,
  onReport,
  onModerate,
  onPerson,
  onRetry,
  onDiscard,
}: VenueMessageRowProps) {
  const { colors, scheme } = useTheme();
  if (out) {
    return (
      <ChatRow id={out.localId} first={first} day={day !== null} mine>
        {() => (
          <>
            {day !== null ? <DayLine label={dayLabel(new Date(day))} /> : null}
            <ChatBubble
              testID="venue-chat-pending"
              text={out.body}
              mine
              first={first}
              last={last}
              quote={outQuote}
              // As in the DM (Telegram Android): on its way, its time and a clock where the ticks
              // would go; the server's copy then carries one tick.
              {...(out.status === 'sending'
                ? {
                    time: tr.chat.time(out.at ?? new Date().toISOString()),
                    delivery: 'sending' as const,
                  }
                : {
                    state: 'failed' as const,
                    // Its time stays, the red mark in the ticks' place (docs/decisions/balon-tik.md).
                    time: tr.chat.time(out.at ?? new Date().toISOString()),
                  })}
              failedText={
                out.status === 'failed' && out.errorCode ? tr.errors[out.errorCode] : undefined
              }
              onRetry={out.status === 'failed' && canRetry(out) ? () => onRetry?.(out) : undefined}
              onDiscard={out.status === 'failed' ? () => onDiscard?.(out) : undefined}
            />
          </>
        )}
      </ChatRow>
    );
  }
  if (!m) return <View />;
  const label = senderLabel(m);
  return (
    <ChatRow id={m.id} first={first} day={day !== null} mine={m.fromMe}>
      {(jumpTo) => (
        <>
          {day !== null ? <DayLine label={dayLabel(new Date(day))} /> : null}
          {fresh ? <DayLine fresh label={tr.chat.newLine} /> : null}
          <ChatBubble
            testID={m.fromMe ? 'venue-chat-mine' : 'venue-chat-theirs'}
            skin={balloonOf(m)}
            skinMoves={skinMoves}
            text={m.body}
            mine={m.fromMe}
            quote={venueQuote(m.replyTo, scheme, colors.accent)}
            onPressQuote={quoteJump(m.replyTo, jumpTo)}
            reactions={reactionsShown(m.reactions, pend)}
            onToggleReaction={(emoji) => pick?.(m.id, m.reactions, emoji)}
            onReact={(emoji) => pick?.(m.id, m.reactions, emoji)}
            onReply={() =>
              onReply?.({
                id: m.id,
                quote: {
                  name: m.fromMe ? tr.chat.you : label,
                  text: m.body,
                  color: m.fromMe ? colors.accent : nameInk(scheme, label),
                },
              })
            }
            actions={
              m.fromMe
                ? [
                    {
                      label: tr.chat.delete,
                      icon: 'close',
                      negative: true,
                      testID: 'venue-chat-delete',
                      onPress: () => onDelete?.(m.id),
                    },
                  ]
                : [
                    {
                      label: tr.chat.report,
                      icon: 'alert',
                      negative: true,
                      testID: 'venue-chat-report',
                      onPress: () => onReport?.(m),
                    },
                    ...(onModerate
                      ? [
                          {
                            label: tr.moderation.hide,
                            icon: 'close' as const,
                            negative: true,
                            testID: 'venue-chat-moderate',
                            onPress: () => onModerate(m.id),
                          },
                        ]
                      : []),
                  ]
            }
            first={first}
            last={last}
            time={tr.chat.time(m.createdAt)}
            name={m.fromMe ? undefined : label}
            avatar={m.fromMe ? undefined : faceOf(m, 'list', true)}
            nameInk={m.fromMe ? undefined : nameInk(scheme, label)}
            onPressSender={m.fromMe ? undefined : () => onPerson?.(m)}
          />
        </>
      )}
    </ChatRow>
  );
}, sameRowProps);

// A set worn in all three regions, written anonymously: the set's balloon (§4.U; BalonElf,
// BalonNinja). Written with the name, the plain one.
function balloonOf(m: VenueChatMessage): SetBalloon | null {
  if (m.profiled || !m.senderLook) return null;
  const set = setBalloonOf(m.senderLook);
  return set === 'elf' || set === 'ninja' ? SET_BALLOONS[set] : null;
}

// The last writers' faces in the bar (docs/design/aura → Mekan sohbeti: `.stack`): a capsule for an
// anonymous message, the photo or initial for a profiled one; one face per writer and identity.
function Writers({ messages }: { messages: readonly VenueChatMessage[] }) {
  const seen = new Set<string>();
  const last: VenueChatMessage[] = [];
  for (let i = messages.length - 1; i >= 0 && last.length < WRITERS; i--) {
    const m = messages[i];
    if (!m || m.fromMe) continue;
    const key = m.senderKey ?? `${m.profiled ? 'p' : 'a'}:${senderLabel(m)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    last.push(m);
  }
  return (
    // Under the title after the live dot; as tall as a face with no writers yet, so the bar keeps
    // its height whoever writes.
    <View
      className="flex-row"
      style={{ height: FACE }}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      {last.map((m, i) => (
        <View key={m.id} style={{ marginLeft: i === 0 ? 0 : -FACE_OVERLAP }}>
          {m.profiled ? (
            <Av size="xs" name={senderLabel(m)} photoUrl={m.photoUrl} />
          ) : m.senderLook ? (
            <Av size="xs" name={senderLabel(m)}>
              <LookAvatar look={m.senderLook} size={FACE} />
            </Av>
          ) : (
            <Av size="xs" name={senderLabel(m)} />
          )}
        </View>
      ))}
    </View>
  );
}
const WRITERS = 3;
const FACE = KIT.size.av.xs;
const FACE_OVERLAP = 5;
