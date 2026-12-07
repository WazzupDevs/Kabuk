import {
  createContext,
  type ReactElement,
  type ReactNode,
  type Ref,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  type RefObject,
  useMemo,
  memo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  BackHandler,
  Keyboard,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Animated,
  type ImageSourcePropType,
  ScrollView,
  type ScrollViewProps,
  type StyleProp,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewStyle,
  Text as RNText,
} from 'react-native';
import { FlashList, type FlashListRef, type ViewToken } from '@shopify/flash-list';
import Reanimated, { FadeIn, FadeOut, withSpring, withTiming } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { sameDay } from '@shared/chatRuns.ts';

import { tr } from '@/i18n/tr';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { withAlpha } from '@/theme/contrast';
import { useTheme } from '@/theme/ThemeProvider';
import { ICON, SPACING } from '@/theme/tokens';

import { type WallpaperCanvas, wallpaperCanvas } from '@/theme/chatWallpaper';

import { AuraBackground } from '@/aura/AuraBackground';
import { AURA, MOTION } from '@/theme/aura';
import { Round, useKit } from '@/aura/kit';
import { KIT, KIT_TYPE } from '@/theme/auraKit';

import { ChatWallpaper, WallBand } from './ChatWallpaper';
import { SPLIT_PILL } from './ChatTopBar';
import { faceMovers, sameKeys } from '@/lib/faceMovers';

import { ChatMotionContext, createChatMotion } from './chatScrolling';
import { useTabBarSpace } from './TabBar';
import { AppIcon } from './AppIcon';
import { EASE_ON, EaseFade } from '@/motion/EaseFade';
// Frame by frame with the keyboard (react-native-keyboard-controller), on the UI thread: the
// message bar rises with it (KeyboardStickyView) and the stream keeps its end above it
// (KeyboardChatScrollView), without laying the screen out again on every frame of the keyboard.
import { KeyboardChatScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';

import { GlassTarget } from '@/components/LiquidGlass';
import { shadowParts } from '@/components/NativeShadow';
import { useLabOff } from '@/lib/drawLab';
import { gradientStyle } from '@/theme/gradient';
import { type ChatWall, ChatKindContext, kindOfWall, useChatKind } from './chatKind';
import { DM } from '@/theme/dm';
import { CHAT_LOOK } from '@/theme/chatLook';
import { ChatMetaContext } from './chatMeta';
import { metaHiddenAt } from '@/lib/chatMeta';
import { usePopOpen } from './popHost';
import { floatingDay, type StreamDay } from '@/lib/chatDay';

// How close to the end counts as "at the bottom" (a message's last line may sit under the edge).
const BOTTOM_SLACK = SPACING[12];

// Jumping to a message (docs/SPEC_V3.md §21.1: a tap on a quote): each row reports where it sits
// in the stream; jumpTo scrolls there, and does nothing for a message the page has not loaded.
export type ChatJump = {
  row: (id: string) => (e: LayoutChangeEvent) => void;
  jumpTo: (id: string) => boolean;
};
const ChatJumpContext = createContext<ChatJump | null>(null);

function useChatJump(): ChatJump | null {
  return useContext(ChatJumpContext);
}

// Sending goes to the end of the stream (every chat; the owner's call, 27 Ekim): the message bar
// calls it after its send, the stream follows its end from then on.
const ChatEndContext = createContext<(() => void) | null>(null);

export function useChatEnd(): (() => void) | null {
  return useContext(ChatEndContext);
}

// The down arrow (Telegram Android's: shown whenever the reader is up the stream, the count of new
// messages on its corner; the owner's call, 30 Ekim). A chat screen draws it over the stream, out of
// the stream's glass so it can frost the messages under it; the stream reports to it here.
type JumpState = { show: boolean; count: number };
const JumpSlotContext = createContext<((state: JumpState) => void) | null>(null);

// What a row reads once, when it is put on the screen (`live`: the stream has settled after opening,
// so a row that comes after it is a new message and rises in; `newest`: the stream's newest message,
// the only row that arrives with a slide; rows put on the screen in a batch (older messages from
// "Daha eski mesajlar", the rest of the first page) come up above the reader and are not watched
// arriving; each one animating made the batch stall the screen, the owner's video, 29 Ekim: 0.9 s),
// and the message a quote's tap went to (the owner's call, 30 Ekim: Telegram Android flashes it;
// `n` counts the jumps, so a second jump flashes again). The store is one stable object, so a new
// message or a flash does not draw every row again: a row listens only for its own flash.
type RowHighlight = { id: string | null; n: number };
type RowStore = {
  live: boolean;
  newest: string | undefined;
  highlight: RowHighlight;
  listeners: Set<() => void>;
};
function createRowStore(): RowStore {
  return { live: false, newest: undefined, highlight: { id: null, n: 0 }, listeners: new Set() };
}
function syncRowStore(store: RowStore, live: boolean, newest: string | undefined) {
  store.live = live;
  store.newest = newest;
}
function flashRow(store: RowStore, id: string) {
  store.highlight = { id, n: store.highlight.n + 1 };
  store.listeners.forEach((l) => l());
}
const ChatRowStoreContext = createContext<RowStore | null>(null);
const NO_STORE = createRowStore();
const SETTLE_MS = 800;
// Whether the stream is drawn from the bottom up: a row's arrival then rises from below in its
// flipped cell.
const ChatInvertedContext = createContext(false);
const FLASH_MS = 1400;
// iskelet.md → 5.5: a new message, the reader's own or another's, comes in from 18 below and 0.86
// on springs.pop (MOTION.messageIn), fading in over its first part. Only the row's own look moves:
// its place in the stream, the list's offset and its following the end are the list's (ChatList).
const ARRIVE_FADE_MS = 130;

function riseFrom(distance: number) {
  const { fromScale } = MOTION.messageIn;
  const pop = MOTION.springs.pop;
  return () => {
    'worklet';
    return {
      initialValues: { opacity: 0, transform: [{ translateY: distance }, { scale: fromScale }] },
      animations: {
        opacity: withTiming(1, { duration: ARRIVE_FADE_MS }),
        transform: [{ translateY: withSpring(0, pop) }, { scale: withSpring(1, pop) }],
      },
    };
  };
}
const KEEP_VISIBLE = { minIndexForVisible: 0 } as const;

// One message's row in the stream: reports its place for jumpTo and hands jumpTo to its bubble
// (a quote's tap). Outside a ChatScroll it is a plain View and jumpTo does nothing. A message that
// arrives while the chat is open fades up into place (none with reduce motion).
export const ChatRow = memo(function ChatRow({
  id,
  first,
  day,
  mine,
  children,
}: {
  id: string;
  // A run's first message: the room between two writers above it (iskelet.md → 5.5: 12, a run's
  // bubbles 3 apart).
  first?: boolean;
  // Opened by a day line (DmSohbet `.flow .day`: 10 under the message above, no `.gap`): the day's
  // own 10 stands for the room between writers.
  day?: boolean;
  // The reader's own: it grows from its own side when it comes in.
  mine?: boolean;
  children: (jumpTo: (id: string) => void) => ReactNode;
}) {
  const jump = useChatJump();
  const store = useContext(ChatRowStoreContext) ?? NO_STORE;
  const inverted = useContext(ChatInvertedContext);
  const flash = useSyncExternalStore(
    (listener) => {
      store.listeners.add(listener);
      return () => void store.listeners.delete(listener);
    },
    () => (store.highlight.id === id ? store.highlight.n : 0),
  );
  const reduce = useReduceMotion();
  const [arriving] = useState(store.live && !reduce && id === store.newest);
  // In a list drawn from the bottom up the cell is flipped: a rise from below is a move up in it.
  const rise = MOTION.messageIn.fromY;
  const entering = arriving ? riseFrom(inverted ? -rise : rise) : undefined;
  return (
    <Reanimated.View
      entering={entering}
      onLayout={jump?.row(id)}
      style={{
        gap: SPACING[2],
        marginTop: first && !day ? KIT.size.runApart - KIT.size.runGap : 0,
        // It grows from the side its bubble stands on.
        transformOrigin: mine ? 'right center' : 'left center',
      }}
    >
      {flash > 0 ? <Flash key={flash} /> : null}
      {children((target) => void jump?.jumpTo(target))}
    </Reanimated.View>
  );
});

// The flash over a message a quote's tap went to: the row's whole width in the accent, fading out.
function Flash() {
  const { shape } = useTheme();
  const [fade] = useState(() => new Animated.Value(1));
  useEffect(() => {
    const anim = Animated.timing(fade, {
      toValue: 0,
      duration: FLASH_MS,
      easing: (u) => u * u,
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [fade]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: -SPACING[1],
        bottom: -SPACING[1],
        left: -shape.screenPadding,
        right: -shape.screenPadding,
        backgroundColor: withAlpha(KIT.primary, FLASH_ALPHA),
        opacity: fade,
      }}
    />
  );
}
const FLASH_ALPHA = 0.22;

// The reaction bar (CLAUDE.md → Ekran davranışı): one open at a time, closed by a tap outside it, a
// scroll, the keyboard opening and the back button. A bubble opens it by its own id; the bar marks
// its own touches (`markInside`) so a tap on an emoji is not taken for a tap outside: touches reach the
// bar before the screen's handler.
export type ChatBar = {
  open: string | null;
  setOpen: (id: string | null) => void;
  // The bar's own touch: not a tap outside.
  markInside: () => void;
};
const ChatBarContext = createContext<ChatBar | null>(null);

function useChatBar(): ChatBar | null {
  return useContext(ChatBarContext);
}

function useChatBarState() {
  const [open, setOpen] = useState<string | null>(null);
  const inside = useRef(false);
  const close = useCallback(() => setOpen(null), []);
  useEffect(() => {
    if (open === null) return undefined;
    const keyboard = Keyboard.addListener('keyboardDidShow', close);
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => {
      keyboard.remove();
      back.remove();
    };
  }, [open, close]);
  const markInside = useCallback(() => {
    inside.current = true;
  }, []);
  const bar = useMemo<ChatBar>(() => ({ open, setOpen, markInside }), [open, markInside]);
  // On the screen's root: a touch that did not start on the bar closes it.
  const onTouchStart = () => {
    if (inside.current) inside.current = false;
    else if (open !== null) close();
  };
  return { bar, close, onTouchStart };
}

type ScrollProps = {
  children: ReactNode;
  // The newest message: when it changes, a viewer at the bottom follows it; one who scrolled up
  // gets the "Yeni mesaj" button instead. The viewer's own message is always followed.
  newestKey?: string;
  newestMine?: boolean;
  // Open at the newest message (DMs, the venue chat). The room opens at its top: the game.
  startAtEnd?: boolean;
  contentContainerStyle?: ViewStyle;
  testID?: string;
  // The message bar floating over the stream's bottom: the "Yeni mesaj" button stays above it.
  bottomInset?: number;
  // Set to this stream's "go to the end" (ChatScreen hands it to the message bar).
  endRef?: RefObject<(() => void) | null>;
  // A chat screen's stream above the keyboard: the distance from its bottom to the screen's bottom
  // (ChatScreen). At its end it rises with the keyboard; scrolled up it stays where the reader is
  // and the keyboard covers its foot, as the screen shrinking did. Without it a plain stream.
  keyboardOffset?: number;
  // What lies over the stream's top (the chat's top bar): a jump stops under it.
  topInset?: number;
};

// A chat's message stream (canvas: Aşama 8 · Saha → Sohbet): at the bottom (the keyboard open too)
// it follows each new message; scrolled up it stays where the reader is and offers "Yeni mesaj".
export function ChatScroll({
  children,
  newestKey,
  newestMine,
  startAtEnd,
  contentContainerStyle,
  testID,
  bottomInset = 0,
  endRef,
  keyboardOffset,
  topInset = 0,
}: ScrollProps) {
  const scroll = useRef<ScrollView>(null);
  // The screen's reaction bar (ChatScreen), or this stream's own (the game's chat panel).
  const outerBar = useChatBar();
  const ownBar = useChatBarState();
  const bar = outerBar ?? ownBar.bar;
  // Where the reader is: offset, visible height and content height, from the last events, and the
  // room the keyboard adds under the content (KeyboardChatScrollView; not in the scroll events).
  const metrics = useRef({ offset: 0, height: 0, content: 0, inset: 0 });
  // Following the end: from the start for a stream that opens at the newest message, again after
  // the reader comes back down or sends. Only the reader's own drag away from the end lets go, so
  // late content (the first page, photos, quotes) never leaves the stream half way.
  const pinned = useRef(!!startAtEnd);
  const touched = useRef(false);
  const followed = useRef(newestKey);
  const [atBottom, setAtBottom] = useState(true);
  const [pending, setPending] = useState(0);
  const [live, setLive] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLive(true), SETTLE_MS);
    return () => clearTimeout(timer);
  }, []);
  const rows = useRef(new Map<string, number>());
  const [store] = useState(createRowStore);
  syncRowStore(store, live, newestKey);
  const jump = useMemo<ChatJump>(
    () => ({
      row: (id) => (e) => void rows.current.set(id, e.nativeEvent.layout.y),
      jumpTo: (id) => {
        const y = rows.current.get(id);
        if (y === undefined) return false;
        pinned.current = false;
        scroll.current?.scrollTo({ y: Math.max(0, y - SPACING[4] - topInset), animated: true });
        flashRow(store, id);
        return true;
      },
    }),
    [topInset, store],
  );

  // A new message while the reader is up the stream: count it for the button.
  const [seenKey, setSeenKey] = useState(newestKey);
  if (newestKey !== seenKey) {
    setSeenKey(newestKey);
    if (seenKey !== undefined && newestKey !== undefined && !atBottom && !newestMine) {
      setPending((n) => n + 1);
    }
  }

  const bottomOf = (content: number) =>
    metrics.current.offset + metrics.current.height >=
    content + metrics.current.inset - BOTTOM_SLACK;
  // To the end now, and again two frames later: on Android a scroll asked for in the same breath as
  // new content can run before the content's new height reaches the screen, and stops at the old
  // end, somewhere up the stream (the owner's report, 29 Ekim: chats opened in the middle). Not
  // while the reader's finger is on it.
  const dragging = useRef(false);
  const settleFrame = useRef<number | null>(null);
  const stayAtEnd = () => {
    scroll.current?.scrollToEnd({ animated: false });
    if (settleFrame.current !== null) cancelAnimationFrame(settleFrame.current);
    settleFrame.current = requestAnimationFrame(() => {
      settleFrame.current = requestAnimationFrame(() => {
        settleFrame.current = null;
        if (pinned.current && !dragging.current) scroll.current?.scrollToEnd({ animated: false });
      });
    });
  };
  useEffect(
    () => () => {
      if (settleFrame.current !== null) cancelAnimationFrame(settleFrame.current);
    },
    [],
  );
  const toEnd = (animated: boolean) => {
    pinned.current = true;
    scroll.current?.scrollToEnd({ animated });
    setAtBottom(true);
    setPending(0);
  };
  useEffect(() => {
    if (!endRef) return undefined;
    endRef.current = () => toEnd(true);
    return () => {
      endRef.current = null;
    };
  });

  // The reaction bar opening over a message makes the stream taller, but it is not new content: the
  // stream stays where it is, so the message under the finger does not jump, and closing the bar
  // leaves no scroll to pull back (a long press right after it was lost). Following the end
  // resumes when the bar closes.
  const pinnedBeforeBar = useRef<boolean | null>(null);
  useLayoutEffect(() => {
    if (bar.open !== null) {
      if (pinnedBeforeBar.current === null) pinnedBeforeBar.current = pinned.current;
      pinned.current = false;
    } else if (pinnedBeforeBar.current !== null) {
      pinned.current = pinnedBeforeBar.current;
      pinnedBeforeBar.current = null;
    }
  }, [bar.open]);

  // A stream that starts opening at the end once it has messages (the room), before the reader
  // touched it.
  useEffect(() => {
    if (!startAtEnd || touched.current) return;
    pinned.current = true;
    stayAtEnd();
  }, [startAtEnd]);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
    metrics.current = {
      offset: contentOffset.y,
      height: layoutMeasurement.height,
      content: contentSize.height,
      inset: metrics.current.inset,
    };
    const bottom = bottomOf(contentSize.height);
    if (bottom !== atBottom) setAtBottom(bottom);
    if (bottom && pending > 0) setPending(0);
  };
  const slot = useContext(JumpSlotContext);
  useEffect(() => {
    slot?.({ show: !atBottom, count: pending });
  }, [slot, atBottom, pending]);
  // The reader's own drag: lets go of the end, or takes it again when it ends at the bottom.
  const onDragEnd = () => {
    dragging.current = false;
    pinned.current = bottomOf(metrics.current.content);
  };

  const onContentSizeChange = (_w: number, h: number) => {
    metrics.current.content = h;
    if (pinned.current) {
      stayAtEnd();
      if (!atBottom) setAtBottom(true);
      return;
    }
    const own = !!newestMine && newestKey !== followed.current;
    followed.current = newestKey;
    if (own) toEnd(true);
    else setAtBottom(bottomOf(h));
  };

  const streamProps = {
    testID,
    // Rows put above what is shown (the rest of the first page, "Daha eski mesajlar") leave what
    // is shown where it is, in the same frame: the stream opened at its end and showed older
    // messages for a frame or two before coming back (the owner's video, 29 Ekim).
    maintainVisibleContentPosition: startAtEnd ? KEEP_VISIBLE : undefined,
    // Dragging the messages puts the keyboard away, like any chat app.
    keyboardDismissMode: 'on-drag' as const,
    style: { flex: 1 },
    contentContainerStyle,
    keyboardShouldPersistTaps: 'handled' as const,
    scrollEventThrottle: 64,
    onScroll,
    onScrollBeginDrag: () => {
      dragging.current = true;
      touched.current = true;
      bar.setOpen(null);
    },
    onScrollEndDrag: onDragEnd,
    onMomentumScrollEnd: onDragEnd,
    onContentSizeChange,
    // A new height (a stream not under the keyboard shrinks with it): one following the end stays
    // at the end.
    onLayout: (e: LayoutChangeEvent) => {
      metrics.current.height = e.nativeEvent.layout.height;
      if (pinned.current) stayAtEnd();
    },
  };
  const stream = (
    <ChatBarContext.Provider value={bar}>
      <ChatJumpContext.Provider value={jump}>
        <ChatRowStoreContext.Provider value={store}>{children}</ChatRowStoreContext.Provider>
      </ChatJumpContext.Provider>
    </ChatBarContext.Provider>
  );

  return (
    <View className="flex-1" onTouchStart={outerBar ? undefined : ownBar.onTouchStart}>
      {keyboardOffset !== undefined ? (
        <KeyboardChatScrollView
          // At the end it rises with the keyboard; scrolled up it stays (the reader's place).
          keyboardLiftBehavior="whenAtEnd"
          offset={keyboardOffset}
          onContentInsetChange={(inset) => {
            metrics.current.inset = inset.bottom;
          }}
          ref={scroll as RefObject<never>}
          showsVerticalScrollIndicator={false}
          showsHorizontalScrollIndicator={false}
          {...streamProps}
        >
          {stream}
        </KeyboardChatScrollView>
      ) : (
        <ScrollView
          ref={scroll}
          showsVerticalScrollIndicator={false}
          showsHorizontalScrollIndicator={false}
          {...streamProps}
        >
          {stream}
        </ScrollView>
      )}
      {slot ? null : (
        <NewMessages
          show={!atBottom}
          count={pending}
          bottom={SPACING[3] + bottomInset}
          keyboardOffset={keyboardOffset}
          onPress={() => toEnd(true)}
        />
      )}
    </View>
  );
}

// The down arrow (Telegram Android's chat): a frosted round at the right over the message bar,
// shown whenever the reader is up the stream; the count of new messages that came meanwhile in a
// badge on its corner. It rises with the message bar when the keyboard opens.
function NewMessages({
  show,
  count,
  bottom,
  keyboardOffset,
  onPress,
}: {
  show: boolean;
  count: number;
  bottom: number;
  keyboardOffset: number | undefined;
  onPress: () => void;
}) {
  const { c } = useKit();
  // Once shown it stays mounted, so the fade out is the same view's (EaseFade draws nothing
  // while hidden).
  const [seen, setSeen] = useState(show);
  if (show && !seen) setSeen(true);
  if (EASE_ON ? !seen : !show) return null;
  const round = (
    <Round
      testID="chat-new-messages"
      label={count > 0 ? tr.chat.newMessagesLabel(count) : tr.chat.toLatest}
      badge={count}
      onPress={onPress}
    >
      <AppIcon name="chevron-down" size={ICON.md} color={c.ink} />
    </Round>
  );
  return (
    <KeyboardStickyView
      pointerEvents="box-none"
      enabled={keyboardOffset !== undefined}
      offset={{ closed: 0, opened: keyboardOffset ?? 0 }}
      style={{ position: 'absolute', right: SPACING[4], bottom }}
    >
      {EASE_ON ? (
        <EaseFade show={show} ms={JUMP_FADE_MS}>
          {round}
        </EaseFade>
      ) : (
        <Reanimated.View
          entering={FadeIn.duration(JUMP_FADE_MS)}
          exiting={FadeOut.duration(JUMP_FADE_MS)}
        >
          {round}
        </Reanimated.View>
      )}
    </KeyboardStickyView>
  );
}
const JUMP_FADE_MS = 150;

// A row of a ChatList: `key` stays the same for a message from its first draw (a message being
// sent keeps the key it was drawn with when the server's copy takes its place); `id` is what a
// quote jumps to.
export type ChatListItem = { key: string; id: string };

export type ChatListProps<T extends ChatListItem> = {
  // Newest first: the list is drawn from the bottom up (Telegram Android's chat).
  items: readonly T[];
  renderItem: (item: T) => ReactElement;
  // Near the oldest loaded message: the caller loads the page before it.
  onReachOld?: () => void;
  // Over the oldest message (its loading mark).
  older?: ReactNode;
  // Under the newest message (the other side's typing dots).
  latest?: ReactNode;
  // Instead of the list when there are no items (loading, an error, empty).
  empty?: ReactNode;
  // The first unread message: the chat opens there, its "Okunmamış mesajlar" line under the top
  // bar, instead of at the newest (the owner's call, 30 Ekim).
  openAt?: string | null;
  // A message's time (ms): while the reader scrolls, the day of the oldest one on the screen floats
  // at the top (Telegram Android).
  timeOf?: (item: T) => number;
};

// The newest message's cell and where its time line starts above the cell's foot (chatMeta.ts).
type MetaCellReport = { cellHeight: number; metaTop: number | null };
const MetaReportContext = createContext<((report: MetaCellReport) => void) | null>(null);

// A cell's day line (P3): the cell's place in the list's content and the line's within the cell;
// null when the cell has none or has gone.
type DayCellReport = { y: number; h: number; lineTop: number; lineHeight: number; item: unknown };
const DayReportContext = createContext<
  ((key: string, report: DayCellReport | null) => void) | null
>(null);
// What a stream DayLine hands its view to (the cell measures it).
const DayLineRefContext = createContext<((node: View | null) => void) | null>(null);

// The row at a place in the stream (the list's rows as they are now), read when a cell measures:
// a recycled cell keeps its component and is handed another place.
const CellItemContext = createContext<(index: number) => ChatListItem | undefined>(() => undefined);
// The room above every row (the stream's run gap), inside the row's cell so no row moves when one
// comes or goes.
const CellGapContext = createContext(0);

// A stream cell (FlashList's own, its place, style and layout kept): the newest one (index 0, the
// bottom row) hands its bubble a ref for the time line and reports the line's place.
function MetaCell({
  index,
  style,
  onLayout,
  children,
  ref,
}: {
  index: number;
  style?: StyleProp<ViewStyle>;
  onLayout?: (e: LayoutChangeEvent) => void;
  children?: ReactNode;
  ref?: Ref<View>;
}) {
  const report = useContext(MetaReportContext);
  const reportDay = useContext(DayReportContext);
  const itemAt = useContext(CellItemContext);
  const gap = useContext(CellGapContext);
  const layout = useRef({ y: 0, h: 0 });
  const dayNode = useRef<View | null>(null);
  // The row this cell last reported a day line for: a recycled cell takes it back first.
  const reported = useRef<string | null>(null);
  const measureDay = () => {
    const c = cell.current;
    const d = dayNode.current;
    if (!reportDay || !c) return;
    const item = itemAt(index);
    const key = item?.key ?? null;
    if (reported.current !== null && reported.current !== key) reportDay(reported.current, null);
    reported.current = key;
    if (key === null) return;
    if (!d || layout.current.h <= 0) {
      reportDay(key, null);
      return;
    }
    d.measureLayout(
      c,
      (_x, y, _w, h) => reportDay(key, { ...layout.current, lineTop: y, lineHeight: h, item }),
      () => reportDay(key, null),
    );
  };
  const measureDayRef = useRef(measureDay);
  useEffect(() => {
    measureDayRef.current = measureDay;
  });
  const [dayRef] = useState(() => (node: View | null) => {
    dayNode.current = node;
    measureDayRef.current();
  });
  useEffect(() => {
    measureDayRef.current();
  }, [index]);
  useEffect(
    () => () => {
      if (reported.current !== null) reportDay?.(reported.current, null);
      reported.current = null;
    },
    [reportDay],
  );
  const newest = index === 0 && report !== null;
  const cell = useRef<View | null>(null);
  const [cellRef] = useState(() => (node: View | null) => {
    cell.current = node;
  });
  const outerRef = useRef(ref);
  useEffect(() => {
    outerRef.current = ref;
  });
  // The list's own ref (it measures the cell) and the cell's.
  const [bothRefs] = useState(() => (node: View | null) => {
    cellRef(node);
    const r = outerRef.current;
    if (typeof r === 'function') r(node);
    else if (r) (r as RefObject<View | null>).current = node;
  });
  const meta = useRef<View | null>(null);
  const height = useRef(0);
  const measure = () => {
    const c = cell.current;
    if (!newest || !report || !c || height.current <= 0) return;
    const m = meta.current;
    if (!m) {
      report({ cellHeight: height.current, metaTop: null });
      return;
    }
    m.measureLayout(
      c,
      (_x, y) => report({ cellHeight: height.current, metaTop: Math.max(0, height.current - y) }),
      () => report({ cellHeight: height.current, metaTop: null }),
    );
  };
  const measureRef = useRef(measure);
  useEffect(() => {
    measureRef.current = measure;
  });
  const [metaRef] = useState(() => (node: View | null) => {
    meta.current = node;
    measureRef.current();
  });
  useEffect(() => {
    if (newest) measureRef.current();
  }, [newest]);
  return (
    <ChatMetaContext.Provider value={newest ? metaRef : null}>
      <DayLineRefContext.Provider value={reportDay ? dayRef : null}>
        <View
          ref={bothRefs}
          style={[style, gap > 0 ? { paddingTop: gap } : null]}
          onLayout={(e) => {
            height.current = e.nativeEvent.layout.height;
            layout.current = { y: e.nativeEvent.layout.y, h: e.nativeEvent.layout.height };
            onLayout?.(e);
            measure();
            measureDay();
          }}
        >
          {children}
        </View>
      </DayLineRefContext.Provider>
    </ChatMetaContext.Provider>
  );
}

// A chat's message stream as Telegram Android draws it (the owner's call, 29 Ekim): from the
// newest message up, only the rows on the screen and a little round it drawn, older messages loaded
// as the reader nears them, each message keeping its row while it changes. At the bottom (the
// keyboard open too) the stream follows each new message; scrolled up it stays where the reader is
// (the list keeps the first row on the screen in place) and offers "Yeni mesaj". Its scroll view
// keeps its end above the keyboard (KeyboardChatScrollView).
// The stream's scroll view: at the end it rises with the keyboard, scrolled up it stays (the
// reader's place); while a held message's layer is open it holds still (the keyboard it puts away
// moves nothing under it). Only this part reads the layer's state (popHost.tsx), so opening a held
// message redraws no row and not the chat (CLAUDE.md → Çizim bütçesi).
// Its keyboard offset and direction come from the stream (contexts), so the list is handed one
// scroll view for its life: FlashList mounts a new one, with every row, when that function changes.
function HeldScroll(props: ScrollViewProps) {
  const held = usePopOpen();
  const awake = useContext(ChatAwake);
  const inverted = useContext(ChatInvertedContext);
  const offset = useContext(StreamKeyboardOffset);
  return (
    <KeyboardChatScrollView
      {...props}
      inverted={inverted}
      offset={offset}
      keyboardLiftBehavior="whenAtEnd"
      freeze={held || !awake}
    />
  );
}
const StreamKeyboardOffset = createContext(0);
const renderHeldScroll = (props: ScrollViewProps) => <HeldScroll {...props} />;

function ChatList<T extends ChatListItem>({
  items,
  renderItem,
  onReachOld,
  older,
  latest,
  empty,
  openAt,
  timeOf,
  newestKey,
  newestMine,
  contentContainerStyle,
  testID,
  bottomInset = 0,
  endRef,
  keyboardOffset = 0,
  topInset = 0,
  band,
}: ChatListProps<T> &
  Omit<ScrollProps, 'children' | 'startAtEnd' | 'keyboardOffset'> & {
    keyboardOffset?: number;
    // Over the stream, under the floating day and the down arrow: the wallpaper again under the top
    // bar (P2).
    band?: ReactNode;
  }) {
  const list = useRef<FlashListRef<T>>(null);
  const outerBar = useChatBar();
  const ownBar = useChatBarState();
  const bar = outerBar ?? ownBar.bar;
  const [atBottom, setAtBottom] = useState(true);
  const [pending, setPending] = useState(0);
  const [live, setLive] = useState(false);
  // The down arrow (P1c): shown only once the newest message's time line is wholly under the
  // message bar. Apart from `atBottom`, which follows new messages and counts the unread.
  const [metaCell, setMetaCell] = useState<MetaCellReport | null>(null);
  const [latestHeight, setLatestHeight] = useState(0);
  const [metaHidden, setMetaHidden] = useState(false);
  const scrollY = useRef(0);
  // Following the end (Telegram Android's chat, `wasManualScroll`): only the reader's own drag or
  // fling away from the end lets go; the keyboard, a taller message bar and new rows never do.
  // The end is the list's offset 0 (it is drawn from the newest up): a taller bar, a row that grows
  // and the keyboard's room all grow the content from there, so nothing has to put it back; a new
  // row at the end is followed by the list itself (FOLLOW), with no scroll of ours.
  const pinned = useRef(true);
  const dragging = useRef(false);
  // The last drag's fling: its momentum is the reader's (not one of the list's own scrolls).
  const flung = useRef(false);
  const [reportMeta] = useState(() => (next: MetaCellReport) => {
    setMetaCell((prev) =>
      prev && prev.cellHeight === next.cellHeight && prev.metaTop === next.metaTop ? prev : next,
    );
  });
  const padUnder =
    typeof contentContainerStyle?.paddingTop === 'number' ? contentContainerStyle.paddingTop : 0;
  const rowGap = typeof contentContainerStyle?.gap === 'number' ? contentContainerStyle.gap : 0;
  const hiddenAt = metaCell
    ? metaHiddenAt({
        gapUnder: padUnder - bottomInset,
        latest: latest && latestHeight > 0 ? latestHeight + rowGap : 0,
        cellHeight: metaCell.cellHeight,
        metaTop: metaCell.metaTop,
      })
    : BOTTOM_SLACK;
  useEffect(() => {
    setMetaHidden(items.length > 0 && !pinned.current && scrollY.current >= hiddenAt);
  }, [hiddenAt, items.length]);
  useEffect(() => {
    const timer = setTimeout(() => setLive(true), SETTLE_MS);
    return () => clearTimeout(timer);
  }, []);

  const toEnd = (animated: boolean) => {
    pinned.current = true;
    list.current?.scrollToOffset({ offset: 0, animated });
    setAtBottom(true);
    setPending(0);
    scrollY.current = 0;
    setMetaHidden(false);
  };
  useEffect(() => {
    if (!endRef) return undefined;
    endRef.current = () => toEnd(true);
    return () => {
      endRef.current = null;
    };
  });

  // A new message: the reader's own goes to the end; another's, with the reader up the stream, is
  // counted for the button (at the bottom the list follows it by itself).
  const [seenKey, setSeenKey] = useState(newestKey);
  if (newestKey !== seenKey) {
    setSeenKey(newestKey);
    // `atBottom` holds while the list follows the end (pinned, see onScroll).
    if (seenKey !== undefined && newestKey !== undefined && !atBottom && !newestMine) {
      setPending((n) => n + 1);
    }
    // Followed to the end (below): the arrow goes with the stale offset.
    if (newestMine || atBottom) setMetaHidden(false);
  }
  // The reader's own message sent from up the stream: one scroll down to it (Telegram's
  // `moveScrollToLastMessage`), a frame later, once the list has kept the rows on the screen in
  // place for the new one (it would stop a scroll started before).
  const followed = useRef(newestKey);
  const followFrame = useRef<number | null>(null);
  useEffect(() => {
    if (newestKey === followed.current) return;
    followed.current = newestKey;
    const away = scrollY.current > BOTTOM_SLACK;
    if (newestMine) pinned.current = true;
    if (pinned.current && away) {
      if (followFrame.current !== null) cancelAnimationFrame(followFrame.current);
      followFrame.current = requestAnimationFrame(() => {
        followFrame.current = null;
        if (pinned.current && !dragging.current) {
          list.current?.scrollToOffset({ offset: 0, animated: true });
        }
      });
    }
    // The list ends at the new message (the reader's own is followed, at the bottom the list keeps
    // to the end by itself): the last scroll offset is stale, and with the new cell's time line
    // measured (a sent message gets its line) it put the down arrow up at the bottom (ui 1.2).
    if (newestMine || atBottom || pinned.current) scrollY.current = 0;
  });
  useEffect(
    () => () => {
      if (followFrame.current !== null) cancelAnimationFrame(followFrame.current);
    },
    [],
  );

  // The same for the whole list (a new one would draw every row again): it reads the rows as they
  // are when a quote is tapped.
  // Before the cells' own effects: a cell handed a new place reads its row from here.
  const shownItems = useRef(items);
  useLayoutEffect(() => {
    shownItems.current = items;
  });
  const [itemAt] = useState(() => (index: number) => shownItems.current[index]);
  const [store] = useState(createRowStore);
  syncRowStore(store, live, newestKey);
  const jump = useMemo<ChatJump>(
    () => ({
      row: () => () => undefined,
      jumpTo: (id) => {
        const index = shownItems.current.findIndex((i) => i.id === id);
        if (index < 0) return false;
        pinned.current = false;
        // FlashList reaches a row not drawn yet by itself (it measures on the way).
        void list.current?.scrollToIndex({ index, animated: true, viewPosition: 0.5 });
        flashRow(store, id);
        return true;
      },
    }),
    [store],
  );

  // Opening at the first unread message: once, when it is among the rows, its top under the top
  // bar (in a list drawn from the bottom up a larger offset puts it lower).
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current || !openAt || items.length === 0) return undefined;
    opened.current = true;
    const index = items.findIndex((i) => i.id === openAt);
    if (index <= 0) return undefined;
    pinned.current = false;
    const frame = requestAnimationFrame(() => {
      void list.current?.scrollToIndex({
        index,
        animated: false,
        viewPosition: 1,
        viewOffset: topInset + SPACING[2],
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [openAt, items, topInset]);

  // The floating day: the oldest message on the screen, shown while the reader scrolls and a
  // moment after.
  const [floatDay, setFloatDay] = useState<number | null>(null);
  const [scrolling, setScrolling] = useState(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timeOfRef = useRef(timeOf);
  useEffect(() => {
    timeOfRef.current = timeOf;
  });
  // What the rows read of the stream's motion (chatScrolling.ts): written here, never a state.
  const [motion] = useState(createChatMotion);
  // The same function for the list's life.
  const [onViewable] = useState(() => ({ viewableItems }: { viewableItems: ViewToken<T>[] }) => {
    // The faces that move: the newest few of the rows on the screen.
    const next = faceMovers(viewableItems);
    if (!sameKeys(motion.movers(), next)) motion.setMovers(next);
    const time = timeOfRef.current;
    if (!time) return;
    let oldest: T | null = null;
    let at = -1;
    for (const v of viewableItems) {
      if (v.index !== null && v.index > at) {
        at = v.index;
        oldest = v.item;
      }
    }
    const ms = oldest ? time(oldest) : NaN;
    if (oldest && Number.isFinite(ms)) {
      const d = new Date(ms);
      setFloatDay(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime());
    }
  });
  const showDay = () => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    setScrolling(true);
    motion.setScrolling(true);
  };
  const hideDaySoon = () => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => {
      setScrolling(false);
      motion.setScrolling(false);
    }, DAY_HIDE_MS);
  };
  useEffect(
    () => () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
    },
    [],
  );

  // P3: the stream's day lines on the screen and the floating line's own handoff (lib/chatDay.ts).
  const dayCells = useRef(new Map<string, DayCellReport>());
  const listHeight = useRef(0);
  const [floatHeight, setFloatHeight] = useState(0);
  const [handoff, setHandoff] = useState<{ show: boolean; day: number | null }>({
    show: true,
    day: null,
  });
  const dayOf = (ms: number) => {
    const d = new Date(ms);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  };
  const placeDay = () => {
    const time = timeOfRef.current;
    if (!time || listHeight.current <= 0) return;
    const lines: StreamDay[] = [];
    // The cells' places are within the rows' own container, past the list's padding and the
    // newest end's part (`latest`).
    const first = list.current?.getFirstItemOffset() ?? 0;
    for (const cell of dayCells.current.values()) {
      const ms = time(cell.item as T);
      if (!Number.isFinite(ms)) continue;
      lines.push({
        top: listHeight.current - (first + cell.y + cell.h - scrollY.current) + cell.lineTop,
        height: cell.lineHeight,
        day: dayOf(ms),
      });
    }
    const floatTop = topInset + FLOAT_GAP;
    const next = floatingDay({
      lines,
      headerBottom: topInset,
      floatBottom: floatTop + (floatHeight || FLOAT_GUESS),
      fallback: floatDay,
    });
    setHandoff((prev) => (prev.show === next.show && prev.day === next.day ? prev : next));
  };
  const placeDayRef = useRef(placeDay);
  useEffect(() => {
    placeDayRef.current = placeDay;
  });
  const [reportDay] = useState(() => (key: string, report: DayCellReport | null) => {
    if (report) dayCells.current.set(key, report);
    else dayCells.current.delete(key);
    placeDayRef.current();
  });
  useEffect(() => {
    placeDayRef.current();
  }, [floatDay, topInset, floatHeight]);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    const bottom = y <= BOTTOM_SLACK;
    // Only the reader's own scroll moves the end's state: the keyboard's and the bar's (pinned)
    // are put back.
    if (bottom && !pinned.current && !dragging.current) pinned.current = true;
    const held = bottom || pinned.current;
    if (held !== atBottom) setAtBottom(held);
    if (held && pending > 0) setPending(0);
    scrollY.current = y;
    const hidden = !pinned.current && y >= hiddenAt;
    if (hidden !== metaHidden) setMetaHidden(hidden);
    if (timeOf) placeDay();
  };
  const slot = useContext(JumpSlotContext);
  useEffect(() => {
    slot?.({ show: metaHidden, count: pending });
  }, [slot, metaHidden, pending]);

  // Çizim ölçümü's `ters` (a preview build only): the list not flipped, to measure what the flip
  // costs a frame; it reads newest first then.
  const flipped = !useLabOff('ters');
  // Rows ready a screen above and below the one shown (Telegram keeps the rows round the screen
  // laid out): a fast fling reaches drawn rows, not empty room.
  const drawAhead = useWindowDimensions().height;
  // One function while the rows' own function stays: a new one draws every row on the screen again.
  const renderRow = useCallback(({ item }: { item: T }) => renderItem(item), [renderItem]);
  // The run gap goes inside the cells (CellGapContext) and under the newest end's part: in the
  // list's content it would also stand between the list's own parts.
  const listStyle = contentContainerStyle
    ? { ...contentContainerStyle, gap: undefined, rowGap: undefined }
    : undefined;

  return (
    <View className="flex-1" onTouchStart={outerBar ? undefined : ownBar.onTouchStart}>
      <ChatBarContext.Provider value={bar}>
        <ChatJumpContext.Provider value={jump}>
          <ChatRowStoreContext.Provider value={store}>
            <ChatInvertedContext.Provider value={flipped}>
              <ChatMotionContext.Provider value={motion}>
                {items.length === 0 && empty ? (
                  // Clear of the top bar and the message bar (the list's own padding, unflipped).
                  <View
                    style={{
                      flex: 1,
                      paddingTop: contentContainerStyle?.paddingBottom,
                      paddingBottom: contentContainerStyle?.paddingTop,
                      paddingHorizontal: contentContainerStyle?.paddingHorizontal,
                    }}
                  >
                    {empty}
                  </View>
                ) : (
                  <MetaReportContext.Provider value={reportMeta}>
                    <DayReportContext.Provider value={timeOf ? reportDay : null}>
                      <CellItemContext.Provider value={itemAt}>
                        <CellGapContext.Provider value={rowGap}>
                          <StreamKeyboardOffset.Provider value={keyboardOffset}>
                            <FlashList
                              ref={list}
                              testID={testID}
                              data={items}
                              inverted={flipped}
                              keyExtractor={(item) => item.key}
                              renderItem={renderRow}
                              renderScrollComponent={renderHeldScroll}
                              drawDistance={drawAhead}
                              CellRendererComponent={MetaCell}
                              onLayout={(e) => {
                                listHeight.current = e.nativeEvent.layout.height;
                                placeDay();
                              }}
                              showsVerticalScrollIndicator={false}
                              showsHorizontalScrollIndicator={false}
                              // Rows added under the reader leave what is shown where it is (the
                              // first row on the screen keeps its place, Telegram's anchor); at
                              // the end the list goes on to the new one.
                              maintainVisibleContentPosition={FOLLOW}
                              onEndReached={onReachOld}
                              onEndReachedThreshold={OLD_THRESHOLD}
                              ListFooterComponent={older ? <>{older}</> : null}
                              ListHeaderComponent={
                                latest ? (
                                  <View
                                    onLayout={(e) => setLatestHeight(e.nativeEvent.layout.height)}
                                  >
                                    {latest}
                                  </View>
                                ) : null
                              }
                              ListHeaderComponentStyle={
                                latest && rowGap > 0 ? { marginBottom: rowGap } : undefined
                              }
                              // Dragging the messages puts the keyboard away, like any chat app.
                              keyboardDismissMode="on-drag"
                              keyboardShouldPersistTaps="handled"
                              contentContainerStyle={listStyle}
                              scrollEventThrottle={64}
                              onScroll={onScroll}
                              onScrollBeginDrag={() => {
                                dragging.current = true;
                                flung.current = true;
                                pinned.current = false;
                                bar.setOpen(null);
                                showDay();
                              }}
                              onScrollEndDrag={(e) => {
                                dragging.current = false;
                                if (e.nativeEvent.contentOffset.y <= BOTTOM_SLACK) {
                                  pinned.current = true;
                                }
                                hideDaySoon();
                              }}
                              // Only the reader's own fling shows the floating day: the list's
                              // own scrolls (to the end on a send, with the keyboard) showed it
                              // over a day line still on the screen, two "Bugün" (the owner's
                              // report, 25 Kasım).
                              onMomentumScrollBegin={() => {
                                if (flung.current) showDay();
                              }}
                              onMomentumScrollEnd={(e) => {
                                flung.current = false;
                                if (e.nativeEvent.contentOffset.y <= BOTTOM_SLACK) {
                                  pinned.current = true;
                                }
                                hideDaySoon();
                              }}
                              onViewableItemsChanged={onViewable}
                              viewabilityConfig={VIEWABLE}
                            />
                          </StreamKeyboardOffset.Provider>
                        </CellGapContext.Provider>
                      </CellItemContext.Provider>
                    </DayReportContext.Provider>
                  </MetaReportContext.Provider>
                )}
              </ChatMotionContext.Provider>
            </ChatInvertedContext.Provider>
          </ChatRowStoreContext.Provider>
        </ChatJumpContext.Provider>
      </ChatBarContext.Provider>
      {band}
      {timeOf && scrolling && handoff.show && (handoff.day ?? floatDay) !== null ? (
        // 8 under the top bar (P3); a stream day line near it takes its place.
        <Reanimated.View
          pointerEvents="none"
          entering={FadeIn.duration(JUMP_FADE_MS)}
          exiting={FadeOut.duration(JUMP_FADE_MS)}
          onLayout={(e) => setFloatHeight(e.nativeEvent.layout.height)}
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: topInset + FLOAT_GAP,
            alignItems: 'center',
          }}
        >
          <DayLine floating label={dayLabel(new Date(handoff.day ?? floatDay ?? 0))} />
        </Reanimated.View>
      ) : null}
      {slot ? null : (
        <NewMessages
          show={metaHidden}
          count={pending}
          bottom={SPACING[3] + bottomInset}
          keyboardOffset={keyboardOffset}
          onPress={() => toEnd(true)}
        />
      )}
    </View>
  );
}

// A row counts as on the screen when half of it shows.
const VIEWABLE = { itemVisiblePercentThreshold: 50 } as const;
const DAY_HIDE_MS = 1200;
// The floating day 8 under the top bar (P3), and its height before it is measured.
const FLOAT_GAP = SPACING[2];
const FLOAT_GUESS = SPACING[6];

const OLD_THRESHOLD = 0.6;
// At the end (within this of it) a new row is followed: the list goes to it in the same frame.
const FOLLOW = { autoscrollToTopThreshold: BOTTOM_SLACK } as const;

// The stream a chat's message bar shows through its glass (the owner's call, 27 Ekim): the id of
// the GlassTarget around the wallpaper and the stream; null where there is none.
const ComposerGlassContext = createContext<string | null>(null);

type Props<T extends ChatListItem> = {
  top: ReactNode;
  // The stream's rows; with `list`, what lies over the screen instead (its sheets).
  children?: ReactNode;
  // The stream drawn as Telegram Android draws its chat (ChatList): from the newest message up,
  // only the rows on the screen.
  list?: ChatListProps<T>;
  // The message bar, fixed at the bottom.
  composer: ReactNode;
  // See ChatScroll.
  newestKey?: string;
  newestMine?: boolean;
  startAtEnd?: boolean;
  testID?: string;
  // The chat's wall (skall tuvali: dm, masa, mekan); null: none (the table's games).
  wall?: ChatWall | null;
  // The wall's own picture (Masa sohbeti: the table's tall riso card, U25) with its curtain.
  wallSource?: ImageSourcePropType;
  // The screen hides the tab bar while it is open (a DM, useHideTabBar): laid out without the
  // bar's room from its first frame, not again once the bar has gone (mid-slide).
  hidesTabBar?: boolean;
  // On screen (a DM built ahead on the DM surface is not): out of sight its message bar and stream
  // do not follow the keyboard (Mesajlar's search field would move them for nothing).
  awake?: boolean;
};

// Whether the chat is on screen, for its stream's keyboard (HeldScroll).
const ChatAwake = createContext(true);

// A chat app's screen as Telegram Android draws its chat (the owner's call, 30 Ekim): one wallpaper
// from the top of the screen to its foot, the stream over all of it, running on under the top bar's
// frosted pills and under the message bar; the down arrow over the stream; the message bar floating
// at the bottom above the keyboard.
export function ChatScreen<T extends ChatListItem>({
  top,
  children,
  list,
  composer,
  newestKey,
  newestMine,
  startAtEnd,
  testID,
  wall = 'dm',
  wallSource,
  hidesTabBar = false,
  awake = true,
}: Props<T>) {
  const { shape, scheme } = useTheme();
  // Under the tabs (a DM) the floating tab bar covers the bottom: the message bar sits above it.
  const tabSpace = useTabBarSpace();
  const barSpace = hidesTabBar ? 0 : tabSpace;
  // The reaction bar's state for the whole screen: a tap on the top bar or the message bar closes it
  // too.
  const reactions = useChatBarState();
  const insets = useSafeAreaInsets();
  // The system's navigation bar under the message bar (none under the tab bar, which has its own).
  const bottomPad = barSpace ? 0 : insets.bottom;
  // The message bar floats over the stream (the owner's call, 27 Ekim: the messages run on under
  // it); the stream keeps its last message clear of it.
  const [barHeight, setBarHeight] = useState(0);
  const under = composer ? barHeight : barSpace + bottomPad;
  // The top bar floats over the stream too (30 Ekim): the stream keeps its first message clear of
  // it; before it is measured, the status bar and a bar of pills.
  const [topHeight, setTopHeight] = useState(insets.top + SPLIT_PILL + SPACING[1.5] * 2);
  const end = useRef<(() => void) | null>(null);
  const followEnd = useCallback(() => end.current?.(), []);
  const glassId = useId();
  const [jump, setJump] = useState<JumpState>({ show: false, count: 0 });
  // The wallpaper's size: the area's width and the tallest it has been (the keyboard never scales
  // it), and the area's height now (the navigation bar's strip at its foot).
  const [canvas, setCanvas] = useState<WallpaperCanvas | null>(null);
  const [areaHeight, setAreaHeight] = useState(0);
  // P2 (Grup 3): in the DM and the venue chat the wallpaper is drawn again under the whole top bar,
  // to its measured foot, fading over its last 12: no message shows through the bar's glass. It
  // lies in the stream's glass target, so the bar's frosted pills show the wallpaper. The table chat
  // keeps the band under the status bar only.
  const bandUnderBar = wall === 'dm' || wall === 'mekan' || wall === 'semt';
  // Çizim ölçümü's chat parts (lib/drawLabParts.ts → CHAT_PARTS), a preview build only.
  const wallOff = useLabOff('duvar');
  const bandOff = useLabOff('bant');
  const walled = wall && canvas && !wallOff ? wall : null;
  const banded = walled && !bandOff ? walled : null;
  // The wallpaper covers the whole area once it is drawn: the screen's ground under it is never
  // seen and is not drawn (one full-screen layer less on every frame of a scroll;
  // docs/perf/akicilik-denetimi.md → 4.3, A-42). Until then, and with no wallpaper, the ground.
  const [wallDrawn, setWallDrawn] = useState(false);
  const onWallDrawn = useCallback(() => setWallDrawn(true), []);
  // Only the kinds' own pictures, which are opaque; a chat's own picture keeps the ground.
  const covered =
    walled !== null && !wallSource && wallDrawn && canvas !== null && canvas.h >= areaHeight;
  return (
    <ChatAwake.Provider value={awake}>
      <ChatEndContext.Provider value={followEnd}>
        <ChatKindContext.Provider value={kindOfWall(wall ?? 'dm')}>
          <ChatBarContext.Provider value={reactions.bar}>
            <JumpSlotContext.Provider value={setJump}>
              <SafeAreaView
                edges={['left', 'right']}
                style={{ flex: 1, backgroundColor: covered ? undefined : AURA[scheme].ground }}
                onTouchStart={reactions.onTouchStart}
                onLayout={(e) => {
                  const { width, height } = e.nativeEvent.layout;
                  setAreaHeight(height);
                  setCanvas((prev) => wallpaperCanvas(prev, width, height));
                }}
              >
                {/* The stream and what lies under it: what the frosted pills, the message bar and the
                  down arrow show through their glass. */}
                <GlassTarget targetId={glassId} backdrop style={StyleSheet.absoluteFill}>
                  {walled && canvas ? (
                    <ChatWallpaper
                      kind={walled}
                      canvas={canvas}
                      source={wallSource}
                      onDrawn={onWallDrawn}
                    />
                  ) : null}
                  {wall ? null : <AuraBackground />}
                  {list ? (
                    <ChatList
                      {...list}
                      testID={testID}
                      newestKey={newestKey}
                      newestMine={newestMine}
                      bottomInset={under}
                      topInset={topHeight}
                      endRef={end}
                      keyboardOffset={bottomPad}
                      band={
                        bandUnderBar && banded && canvas ? (
                          <WallBand
                            kind={banded}
                            canvas={canvas}
                            source={wallSource}
                            top={0}
                            // The wallpaper itself, in line with the one behind, down to the
                            // bar's foot: the picture goes on over the whole screen and the
                            // messages go under the bar on a clean edge (the owner's call, 5
                            // Aralık: a band of the chat's ground cut the wallpaper, and the
                            // fades blurred the screen).
                            height={topHeight}
                            fade={0}
                            direction="down"
                          />
                        ) : null
                      }
                      // Drawn from the bottom up: its start is the screen's foot.
                      contentContainerStyle={{
                        flexGrow: 1,
                        // tuval Dm: the bubbles 18 from the sides (12 and each row's 6).
                        paddingHorizontal: wall ? DM.side : shape.screenPadding,
                        // DmSohbet: the last message 16 over the field (`.flow` 114, `.cmp`
                        // 46 + 52), of which the bar keeps 8 over it.
                        paddingTop: (wall === 'dm' ? SPACING[2] : SPACING[3]) + under,
                        paddingBottom: SPACING[2] + topHeight,
                        // iskelet.md → 5.5: a run's bubbles 2 apart, runs 12 (ChatRow).
                        gap: KIT.size.runGap,
                      }}
                    />
                  ) : (
                    <ChatScroll
                      testID={testID}
                      newestKey={newestKey}
                      newestMine={newestMine}
                      startAtEnd={startAtEnd}
                      bottomInset={under}
                      topInset={topHeight}
                      endRef={end}
                      keyboardOffset={bottomPad}
                      contentContainerStyle={{
                        flexGrow: 1,
                        // 16 at the sides; iskelet.md → 5.5: a run's bubbles 2 apart, runs 12.
                        paddingHorizontal: shape.screenPadding,
                        paddingTop: SPACING[2] + topHeight,
                        paddingBottom: SPACING[3] + under,
                        gap: KIT.size.runGap,
                      }}
                    >
                      {children}
                    </ChatScroll>
                  )}
                </GlassTarget>
                {/* The wallpaper again under the status bar's words and the navigation bar's buttons,
                  fading into the stream: messages pass under the system bars unseen. */}
                {banded && canvas && !(bandUnderBar && list) ? (
                  <WallBand
                    kind={banded}
                    canvas={canvas}
                    source={wallSource}
                    top={0}
                    height={insets.top}
                    fade={SPACING[3]}
                    direction="down"
                  />
                ) : null}
                {banded && canvas && bottomPad > 0 && areaHeight > 0 ? (
                  <WallBand
                    kind={banded}
                    canvas={canvas}
                    source={wallSource}
                    top={areaHeight - bottomPad}
                    height={bottomPad}
                    fade={SPACING[3]}
                    direction="up"
                  />
                ) : null}
                <View
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    top: 0,
                    paddingTop: insets.top,
                  }}
                  onLayout={(e) => setTopHeight(e.nativeEvent.layout.height)}
                >
                  {top}
                </View>
                {composer ? (
                  <KeyboardStickyView
                    enabled={awake}
                    offset={{ closed: 0, opened: bottomPad }}
                    style={{
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      bottom: 0,
                      paddingBottom: barSpace + bottomPad,
                    }}
                    onLayout={(e) => setBarHeight(e.nativeEvent.layout.height)}
                  >
                    <ComposerGlassContext.Provider value={glassId}>
                      {composer}
                    </ComposerGlassContext.Provider>
                  </KeyboardStickyView>
                ) : null}
                <NewMessages
                  show={jump.show}
                  count={jump.count}
                  bottom={SPACING[3] + under}
                  keyboardOffset={bottomPad}
                  onPress={followEnd}
                />
                {list ? children : null}
              </SafeAreaView>
            </JumpSlotContext.Provider>
          </ChatBarContext.Provider>
        </ChatKindContext.Provider>
      </ChatEndContext.Provider>
    </ChatAwake.Provider>
  );
}

// "Bugün" or "3 Ekim" over a day's first message; fresh: "Yeni mesajlar" over the first message
// that came while the chat was closed, in the link colour (skall.css → `.day.new`).
export function DayLine({
  label,
  fresh,
  floating,
}: {
  label: string;
  fresh?: boolean;
  // Over the stream (ChatList's floating day): no margins, not one of the stream's lines.
  floating?: boolean;
}) {
  const { scheme } = useKit();
  const lineRef = useContext(DayLineRefContext);
  const shadowOff = useLabOff('golge');
  // The venue and the district chat's day (SemtDolu, MekanSohbet `.flow .day`): 28 high in its line.
  const tall = useChatKind() === 'mekan' && !fresh;
  // Every chat draws the day and the unread line as the DM's board does (yeni arayüz tuvali,
  // DmSohbet, MekanSohbet, MasaSohbet, SemtSohbet: the same `.day`, `.new`).
  if (fresh) {
    // Yeni arayüz tuvali, DmSohbet `.new`: the words (12/600, the ink) on a glass pill between two
    // hairlines, 8 apart, 8 above and under.
    const look = DM[scheme];
    const line = { flex: 1, height: KIT.size.hair, backgroundColor: look.freshLine };
    return (
      <View
        className="flex-row items-center"
        // 8 under it and the stream's 2 (`.flow{gap:2}`) to the bubble: the row's 8 counts.
        style={{
          gap: DM.fresh.gap,
          marginTop: DM.fresh.margin,
          marginBottom: DM.fresh.margin + KIT.size.runGap - SPACING[2],
        }}
      >
        <View style={line} />
        <View
          style={{
            ...gradientStyle(look.day.fill),
            borderWidth: KIT.size.edge,
            borderColor: look.day.edge,
            borderRadius: KIT.size.chip,
            paddingHorizontal: DM.day.padX,
            paddingVertical: DM.day.padY,
          }}
        >
          <RNText maxFontSizeMultiplier={DAY_SCALE} style={[KIT_TYPE.day, { color: look.dayInk }]}>
            {label}
          </RNText>
        </View>
        <View style={line} />
      </View>
    );
  }
  // iskelet.md → 5.5 and 2.2: a glass pill ("Dün", "Bugün"), the clear glass drawn without a live
  // blur (it is one of the stream's rows). Yeni arayüz tuvali, DmSohbet `.flow .day`: 4 / 12
  // inside, 12/600 in the ink, no shadow, 10 under the message above and 8 over the next.
  const g = DM[scheme].day;
  const shadow = shadowParts(
    shadowOff,
    g.shadow || undefined,
    g.inset || undefined,
    KIT.size.chip,
    true,
    KIT.size.edge,
  );
  return (
    <View
      ref={floating ? undefined : (lineRef ?? undefined)}
      className="self-center"
      style={{
        marginTop: floating ? 0 : DM.day.top,
        // The board's 8 and the stream's 2 (`.flow{gap:2}`) under it; the row's 8 counts.
        marginBottom: floating ? 0 : DM.day.bottom + KIT.size.runGap - SPACING[2],
        ...gradientStyle(g.fill),
        borderWidth: KIT.size.edge,
        borderColor: g.edge,
        boxShadow: shadow.boxShadow,
        borderRadius: KIT.size.chip,
        paddingHorizontal: DM.day.padX,
        paddingVertical: tall ? 0 : DM.day.padY,
        minHeight: tall ? CHAT_LOOK.day.height + 2 * KIT.size.edge : undefined,
        justifyContent: 'center',
      }}
    >
      {shadow.node}
      <RNText
        maxFontSizeMultiplier={DAY_SCALE}
        style={[KIT_TYPE.day, { color: DM[scheme].dayInk }]}
      >
        {label}
      </RNText>
    </View>
  );
}
const DAY_SCALE = 1.3;

// "Bugün", "Dün" (yeni arayüz tuvali, DmSohbet `.day`) or the date. `now` from Date.now (the visual
// gate stops that clock).
export function dayLabel(day: Date, now = new Date(Date.now())): string {
  if (sameDay(day, now)) return tr.chat.today;
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  return sameDay(day, yesterday) ? tr.chat.yesterday : tr.chat.day(day.toISOString());
}
