import type { LookSlot } from '@shared/capsule.ts';
import { CAPSULE_CATALOG } from '@shared/capsuleCatalog.ts';
import { GIFT_CATALOG } from '@shared/giftCatalog.ts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import {
  memo,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { BackHandler, Image, ScrollView, type StyleProp, View, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Svg, { Path } from 'react-native-svg';
import Reanimated, {
  type AnimatedStyle,
  Easing,
  interpolate,
  makeMutable,
  runOnJS,
  type SharedValue,
  useAnimatedRef,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaFrame, useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { CapIcon } from '@/aura/CapIcon';
import { Btn, Glass, Round, T, useKit } from '@/aura/kit';
import { CachedSvg, readAhead } from '@/components/CachedSvg';
import { EmptyState } from '@/components/EmptyState';
import { LookAvatar } from '@/components/LookAvatar';
import { FxMoves } from '@/components/FxSvg';
import { shadowParts } from '@/components/NativeShadow';
import { PageTop } from '@/components/PageTop';
import { Screen } from '@/components/Screen';
import { Toast, TOAST_TOP, type ToastMessage } from '@/components/Toast';
import { useHideTabBar } from '@/components/TabBar';
import { useProfile } from '@/features/account/useProfile';
import {
  type ArtNeed,
  capsuleArt,
  capsulePrep,
  keepTile,
  lastTile,
  makeArt,
  prepAhead,
  prepNow,
  useArt,
} from '@/capsule/useArt';
import { NEAR, REST } from '@/capsule/prepQueue';
import { tileShown } from '@/capsule/stageGate';
import { useSkiaKit, useWholeKit } from '@/components/skiaInside';
import {
  CapsuleStage,
  type Play,
  readStageAhead,
  neededBy,
  stageHeadroom,
  stageNeed,
} from '@/features/capsule/CapsuleStage';
import { useLookDraft } from '@/features/capsule/draft';
import {
  accessories,
  accessoryIn,
  bare,
  code,
  dice,
  type Look,
  parse,
  takeAccessoryOff,
  wearAccessory,
} from '@/features/capsule/look';
import { setPieces } from '@/features/capsule/catalog';
import { FEELING_MOVES, JUMP, type Move, SHUFFLE } from '@/features/capsule/motion';
import { findChosen, type Option, shownIn, slotOptions } from '@/features/capsule/options';
import { stageAhead, tileOrder } from '@/features/capsule/readAhead';
import { saveNoticeShown } from '@/features/capsule/saveNotice';
import { AURA_RINGS_ROOM, AuraBackdrop, AuraRings } from '@/motion/AuraBackdrop';
import { SusleTabs } from '@/features/capsule/SusleTabs';
import { packOptions } from '@/features/capsule/strip';
import { optionFigure } from '@/features/capsule/tileArt';
import { TIER_GEMS_HEIGHT, TierGems } from '@/features/gifts/parts';
import { giftKeys, useGiftState } from '@/features/gifts/queries';
import { profileViewKeys, useProfileView } from '@/features/profile/queries';
import { errorMessage } from '@/i18n/errors';
import { tr } from '@/i18n/tr';
import { profileApi } from '@/lib/api';
import { haptic } from '@/lib/haptics';
import { FEEL_ERROR } from '@/lib/hapticMoments';
import { useAfterTransition } from '@/lib/afterTransition';
import { useLabOff } from '@/lib/drawLab';
import { useAskBeforeLeaving } from '@/lib/leaveGuard';
import { closeOverlay, confirm } from '@/lib/overlayStore';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { FadeMark, FloatStage, Tap } from '@/motion';
import { KIT } from '@/theme/auraKit';
import { CAPSULE_EDIT } from '@/theme/capsuleEdit';
import { FEELINGS } from '@/theme/capsuleLook';
import { useTheme } from '@/theme/ThemeProvider';
import { AURA_BACKDROP } from '@/theme/capsuleAura';
import { TIER_COLOR } from '@/theme/gifts';
import { ICON, SPACING } from '@/theme/tokens';

// v46 feel(): the feeling's face stays 1850 ms.
const FEELING_MS = 1850;
// The least of the scene's height a short screen leaves it (300 on the board).
const SCENE_MIN = 0.7;
// The drawer (tuval "Kapsül süsle çekmece" B, the owner's call, 26 Kasım): the options four to a
// row in a drawer under the scene; drawn up, it reaches up under a small capsule in the middle,
// "Hepsini çıkar" and "Rastgele" as rounds either side of it.
const G = CAPSULE_EDIT.catalog;
const GRID_SIDE = 16;
// The small capsule's circle and the room it stands in over the open drawer.
const SMALL = 112;
const SMALL_ROOM = SMALL + 2 * SPACING[3];
// What the closed drawer keeps at the least: the tabs and a row and a half.
const DRAWER_MIN = 330;
// The tiles the stage waits for (CapsuleStage → tiles): the closed drawer's first rows.
const FIRST_TILES = 8;
// The grid's rows bound at first and added each time the scroll nears the end, and how near.
const FIRST_ROWS = 4;
const MORE_AT = 600;
// The sets' view: 16 from the panel's sides, its head as high as the tabs' pill, the row and the
// cards round, the capsule 104 across.
const E_SETS = { side: 16, head: 72, rowRadius: 20, cardRadius: 24, avatar: 104 } as const;
// The capsule's white ring (A3), the aura's rings leave from it.
const CAPSULE_RING = 3;
const SNAP = { duration: 320, easing: Easing.bezier(0.2, 0.8, 0.2, 1) };
const FLING = 500;

// Drawn up or not: a small store, read only by the parts that change with it (CLAUDE.md → Çizim
// bütçesi).
const useDrawer = create<{ open: boolean; set: (open: boolean) => void }>((set) => ({
  open: false,
  set: (open) => set({ open }),
}));
// The tabs' names are the board's (the catalog calls Gövde "Boyun").
const SLOTS = CAPSULE_CATALOG.slots.map((s) => ({
  id: s.id as LookSlot,
  name: tr.capsule.slotNames[s.id as LookSlot] ?? s.name,
}));

// A look read ahead: its list of plans and pictures (made here, in its job), then each of them its
// own job in the same generation.
function aheadLook(need: ArtNeed, gen: number): void {
  makeArt(need);
  const needs = neededBy(capsuleArt.peek(need.key));
  if (needs) prepAhead(needs, NEAR, gen);
}

// The feeling shown (its place in FEELINGS), else the last one shown (-1: none yet).
function feelingIndex(feeling: { id: string } | null, last: number): number {
  return feeling ? FEELINGS.findIndex(([id]) => id === feeling.id) : last;
}

// Kapsülün (docs/SPEC_V4.md §4.D, K-46; docs/design/iskelet.md → 5.10): the `sayfa` bar with the back
// button and Kaydet (clear, as Profili düzenle's). The capsule large on a riso scene, floating over
// its breathing shadow (a tap on it shows the next feeling, v46); "Hepsini çıkar" and the die at the
// scene's foot. Over the slots' chips the theme packs; under them the trying strip, the centred
// option worn at once; its name and the dots under it. Nothing is saved until Kaydet; leaving with
// changes asks first.
export default function CapsuleScreen() {
  // Editing, the tab bar is out of sight (the owner's call, 2 Kasım, 11.5, 12.2).
  useHideTabBar();
  const own = useProfile();
  const view = useProfileView(own.data?.public_id);
  const saved = view.data?.capsuleLook ?? null;
  if (view.isPending || own.isPending) {
    return (
      <SafeAreaView className="flex-1 bg-canvas">
        <EmptyState kind="loading" body={tr.common.loading} />
      </SafeAreaView>
    );
  }
  if (!saved) {
    return (
      <SafeAreaView className="flex-1 justify-center bg-canvas p-4">
        <EmptyState
          kind="error"
          body={errorMessage(view.error)}
          error={view.error}
          action={{ label: tr.common.retry, onPress: () => void view.refetch() }}
        />
      </SafeAreaView>
    );
  }
  return <Editor saved={saved} publicId={own.data?.public_id ?? ''} />;
}

function Editor({ saved, publicId }: { saved: string; publicId: string }) {
  const { scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const reduce = useReduceMotion();
  const queryClient = useQueryClient();
  // What the saved look wears keeps a part that became a pack accessory on offer (§4.U).
  const kept = useMemo(() => parse(saved), [saved]);
  // The look being tried on is the draft Tüm aksesuarlar shares (features/capsule/draft.ts); until
  // something is tried, the saved look. It is dropped when Süsle is left.
  const draft = useLookDraft((d) => d.look);
  const setLook = useLookDraft((d) => d.set);
  const clearDraft = useLookDraft((d) => d.clear);
  const look: Look = draft ?? kept;
  useEffect(() => clearDraft, [clearDraft]);
  // The look last shown, to tell a change made in the catalog on the way back (hareket 6.2).
  const seen = useRef(code(look));
  // The failed save's one notice: the dialog's when "Kaydet ve çık" started it (saveNotice.ts).
  const [viaDialog, setViaDialog] = useState(false);
  const [slot, setSlot] = useState<LookSlot>('h');
  // The drawer shows the sets instead of the slot's options (Setler, tuval "Kapsül süsle çekmece").
  const [setsOpen, setSetsOpen] = useState(false);
  const feelingAt = useRef(-1);
  const now = code(look);
  const changed = now !== code(parse(saved));
  // The owned pack accessories, each offered in its slots (KapsulHediye; §4.U).
  const gifts = useGiftState();
  const owned = useMemo(() => new Set((gifts.data?.owned ?? []).map((o) => o.id)), [gifts.data]);

  // The parts with set-look (the server keeps the accessories through it), then the worn set with
  // gifts/wear when it changed.
  const save = useMutation({
    meta: FEEL_ERROR,
    // The parts and the worn set in one atomic write (`profile/save-look`).
    mutationFn: () => profileApi.saveLook(now, accessories(look)),
    onSuccess: () => {
      haptic('accountReady');
      // The button ends with the answer; the two re-reads run on their own.
      void queryClient.invalidateQueries({ queryKey: profileViewKeys.view(publicId) });
      void queryClient.invalidateQueries({ queryKey: giftKeys.state });
    },
  });
  const dirty = changed && !save.isSuccess;
  const failed: ToastMessage | null = saveNoticeShown({
    failed: save.isError,
    fromDialog: viaDialog,
  })
    ? {
        id: save.submittedAt,
        title: tr.capsule.saveFailed,
        sub: errorMessage(save.error),
        action: {
          label: tr.common.retry,
          testID: 'capsule-save-retry',
          onPress: () => save.mutate(),
        },
      }
    : null;
  // Saving, the dialog stays; a failed save keeps it open and says so in the top notice over it,
  // "Tekrar dene" saving again (Ortak kurallar C4, SusleKaydedilemedi).
  const askToLeave = useCallback(() => {
    const id = confirm({
      title: tr.capsule.unsavedTitle,
      note: tr.capsule.unsavedBody,
      tone: 'plain',
      confirmLabel: tr.capsule.saveAndLeave,
      cancelLabel: tr.common.cancel,
      testID: 'capsule-leave-save',
      errorTitle: tr.capsule.saveFailed,
      onConfirm: async () => {
        setViaDialog(true);
        await save.mutateAsync();
        router.back();
      },
      children: (
        <Btn
          block
          variant="glassy"
          testID="capsule-leave-discard"
          label={tr.capsule.leaveUnsaved}
          onPress={() => {
            closeOverlay(id, false);
            router.back();
          }}
        />
      ),
    });
  }, [save, setViaDialog]);
  const leave = useCallback(() => {
    if (changed && !save.isSuccess) askToLeave();
    else router.back();
  }, [changed, save.isSuccess, askToLeave]);
  useAskBeforeLeaving(changed && !save.isSuccess, askToLeave);
  // The drawer: 0 down under the scene, 1 drawn up under the small capsule.
  const drawer = useSharedValue(0);
  useEffect(() => () => useDrawer.getState().set(false), []);
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        // The drawn-up drawer goes down first (CLAUDE.md → Ekran davranışı).
        // The sets' view goes back to the tabs, then the drawn-up drawer goes down (CLAUDE.md →
        // Ekran davranışı).
        if (setsOpen) setSetsOpen(false);
        else if (useDrawer.getState().open) {
          drawer.value = withTiming(0, SNAP);
          useDrawer.getState().set(false);
        } else leave();
        return true;
      });
      return () => sub.remove();
    }, [leave, drawer, setsOpen]),
  );
  // What the stage plays: a jump for "Hepsini çıkar", a wobble for the die, a feeling for a tap; a
  // part from the strip drops the capsule onto its feet instead (FloatStage).
  const [play, setPlay] = useState<Play | null>(null);
  const [beat, setBeat] = useState(0);
  const [drop, setDrop] = useState(0);
  const [feeling, setFeeling] = useState<{ id: string; name: string; key: number } | null>(null);
  useEffect(() => {
    if (!feeling) return undefined;
    const timer = setTimeout(() => setFeeling(null), FEELING_MS);
    return () => clearTimeout(timer);
  }, [feeling]);
  // `move`: the capsule's move; null drops it in; false none (a choice in the strip: the owner's
  // report, 22 Kasım, the drop looked odd each time a piece came on).
  const put = (next: Look, move: Move | null | false = JUMP) => {
    haptic('selection');
    save.reset();
    setFeeling(null);
    seen.current = code(next);
    setLook(next);
    if (move) setPlay({ move, key: Date.now() });
    else if (move === null) setDrop(Date.now());
  };
  // A piece put on in Tüm aksesuarlar plays the drop on the way back (hareket 6.2).
  useFocusEffect(
    useCallback(() => {
      if (seen.current === now) return;
      seen.current = now;
      setFeeling(null);
      setPlay({ move: JUMP, key: Date.now() });
    }, [now]),
  );
  // A tap on the capsule (v46 feel()): the next feeling for a moment; it is never saved.
  const feel = () => {
    haptic('selection');
    const at = feelingIndex(feeling, feelingAt.current);
    const next = FEELINGS[(at + 1) % FEELINGS.length];
    if (!next) return;
    feelingAt.current = (at + 1) % FEELINGS.length;
    const [id, name] = next;
    const key = Date.now();
    setFeeling({ id, name, key });
    setBeat(key);
    const move = FEELING_MOVES[id];
    if (move) setPlay({ move, key });
  };

  const ready = useAfterTransition();
  // Every slot's options (options.ts); the open slot's theme packs and the options the strip shows.
  const color = look.c;
  const options = useMemo(
    () =>
      SLOTS.map((s) => ({
        ...s,
        ...slotOptions(s.id, color, kept, owned, tr.capsule.empty(s.name)),
      })),
    [color, kept, owned],
  );
  const current = options.find((s) => s.id === slot) ?? options[0];
  const groups = useMemo(() => current?.groups ?? [], [current]);
  // Every option of the slot, the theme packs' row gone (the owner's call, 26 Kasım).
  const shown = useMemo(() => packOptions(groups, null), [groups]);
  const chosen = findChosen(slot, look, shown);
  // The capsule's circle as large as the hale was, and no hale round it (the owner's call, 22
  // Kasım: one ring, not three).
  const stageSize = CAPSULE_EDIT.scene.circle;
  // Skia's own reading ahead while it draws the big capsule (components/skiaInside.ts: the same
  // one load as the stage's).
  const prepare = useSkiaKit()?.prepare;
  // While the whole capsule is Skia's (useWholeKit): what its canvas needs for a look, and the
  // strips' tiles as ready pictures (FxSkia.tsx → lookNeed, tileNeed).
  const wholeKit = useWholeKit();
  const needOf = wholeKit?.lookNeed;
  const tilesOff = useLabOff('karo');
  const tileNeed = tilesOff ? undefined : wholeKit?.tileNeed;
  // Read ahead, a few at a time, one resource a job, in idle time (capsule/prepQueue.ts): the look
  // shown and the tiles on the screen ask for theirs first (CapsuleStage, OptionArt); then the big
  // capsule as the options next to the chosen one (and the next feeling) would draw it, so that
  // choosing one draws with nothing left to read (the owner's report, 11 Kasım: a suit's first
  // choice stalled); then every option's tile, the open slot's from the chosen one outwards. A new
  // choice drops what the last one read ahead and has not reached yet.
  useEffect(() => {
    if (!ready) return undefined;
    const gen = capsulePrep.next();
    const moving = !reduce;
    const at = Math.max(chosen, 0);
    const near = stageAhead(shown.length, at).flatMap((i) => {
      const o = shown[i];
      return o ? [code(o.apply(look))] : [];
    });
    // A look's own job finds what it needs (its list, kept in the store: read once) and queues each
    // of its plans and pictures; the views' way reads it all at once (once a look).
    for (const next of near) {
      capsulePrep.ahead(
        `ahead|${needOf ? 'whole' : 'views'}|${moving ? 1 : 0}|${stageSize}|${next}`,
        () => {
          if (needOf) aheadLook(stageNeed(next, stageSize, moving, needOf), gen);
          else readStageAhead(next, stageSize, moving, prepare);
        },
        NEAR,
        gen,
        !needOf,
      );
    }
    const rows = options.map((s) => ({ id: s.id, flat: s.flat.map((o) => ({ slot: s.id, o })) }));
    const open = rows.find((r) => r.id === slot);
    const from = open ? open.flat.findIndex((t) => t.o === shown[at]) : 0;
    for (const t of tileOrder(rows, slot, Math.max(from, 0))) {
      // The tile's text is made in its job too: a slot's options are many.
      capsulePrep.ahead(
        `tile|${t.slot}|${t.o.key}|${color ?? ''}|${tileNeed ? 'png' : 'svg'}`,
        () => {
          const xml = optionFigure(t.slot, t.o, color);
          if (!xml) return;
          if (tileNeed) makeArt(tileNeed(xml, G.thumb));
          else readAhead(xml);
        },
        REST,
        gen,
        true,
      );
    }
  }, [
    ready,
    options,
    shown,
    chosen,
    slot,
    look,
    color,
    stageSize,
    reduce,
    prepare,
    needOf,
    tileNeed,
  ]);
  // Leaving Süsle drops what is still queued (a new choice does it in the effect above: once).
  useEffect(
    () => () => {
      capsulePrep.next();
    },
    [],
  );
  // The feeling a tap on the capsule shows next, in the same generation (dropped with it).
  useEffect(() => {
    if (!ready || !needOf || reduce) return;
    const after = FEELINGS[(feelingIndex(feeling, feelingAt.current) + 1) % FEELINGS.length];
    if (!after) return;
    const gen = capsulePrep.generation;
    capsulePrep.ahead(
      `ahead|feeling|${after[0]}|${now}`,
      () => aheadLook(stageNeed(now, stageSize, true, needOf, after[0]), gen),
      NEAR,
      gen,
    );
  }, [ready, needOf, reduce, feeling, now, stageSize]);

  // The closed drawer's first tiles: the stage's new look waits for their pictures too
  // (CapsuleStage → tiles).
  const screenTiles = useMemo(() => {
    if (!tileNeed) return null;
    const out: ArtNeed[] = [];
    for (const o of shown.slice(0, FIRST_TILES)) {
      const xml = optionFigure(slot, o, color);
      if (xml) out.push(tileNeed(xml, G.thumb));
    }
    return out;
  }, [tileNeed, shown, slot, color]);

  const E = CAPSULE_EDIT;
  const k = E[scheme];

  // A short screen: the scene gives its height to the drawer, never under SCENE_MIN of its height.
  const [bodyHeight, setBodyHeight] = useState<number | null>(null);
  const [bodyTop, setBodyTop] = useState(0);
  const pinnedRef = useRef<View>(null);
  const [pinnedY, setPinnedY] = useState<number | null>(null);
  const frame = useSafeAreaFrame();
  const sceneHeight = E.scene.height + E.scene.actionsRoom;
  const room = bodyHeight === null ? sceneHeight : bodyHeight - E.panel.top - DRAWER_MIN;
  const sceneScale = Math.min(1, Math.max(SCENE_MIN, room / sceneHeight));
  // The night card's height, and the stage set so that the capsule's circle stands in the card's
  // middle (the owner's report, 23 Kasım); the room over the circle reaches up over the card's top.
  const cardHeight = sceneHeight * sceneScale - KIT.size.btnSm - SPACING[3];
  const headroom = stageHeadroom(CAPSULE_EDIT.scene.circle);
  const stageTop = cardHeight / 2 / sceneScale - headroom - CAPSULE_EDIT.scene.circle / 2;
  // Drawn up: the capsule SMALL across in the middle of the room over the drawer.
  const closedTop = sceneHeight * sceneScale + E.panel.top;
  const travel = Math.max(0, closedTop - SMALL_ROOM);
  const smallScale = SMALL / CAPSULE_EDIT.scene.circle;
  const smallTop = SMALL_ROOM / 2 - (headroom + CAPSULE_EDIT.scene.circle / 2) * smallScale;
  const stageMotion = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(drawer.value, [0, 1], [stageTop * sceneScale, smallTop]) },
      { scale: interpolate(drawer.value, [0, 1], [sceneScale, smallScale]) },
    ],
  }));
  const sceneFade = useAnimatedStyle(() => ({ opacity: 1 - drawer.value }));
  // The aura (AuraBackdrop) is drawn behind the whole screen, round the capsule: it finds the disc's
  // centre by measuring this mark at the disc's centre (CapsuleStage → behind), and its radius by
  // the stage's scale as the drawer moves it.
  const discMark = useAnimatedRef<Reanimated.View>();
  const discScale = useDerivedValue(() => sceneScale + (smallScale - sceneScale) * drawer.get());
  // The disc's centre in the body, from the same values that move the stage (stageMotion) and the
  // drop's lift (FloatStage): the ground's middle moves in the same frame as the stage. The float
  // is not in it: the rings float with the capsule, inside its stage.
  const lift = useSharedValue(0);
  const discY = useDerivedValue(() => {
    const d = drawer.get();
    const scale = sceneScale + (smallScale - sceneScale) * d;
    const top = stageTop * sceneScale + (smallTop - stageTop * sceneScale) * d;
    return top + (headroom + CAPSULE_RING + CAPSULE_EDIT.scene.circle / 2 + lift.get()) * scale;
  });

  const roundsIn = useAnimatedStyle(() => ({ opacity: drawer.value }));
  const drawerMotion = useAnimatedStyle(() => ({
    transform: [{ translateY: travel * (1 - drawer.value) }],
  }));
  const panelShadow = shadowParts(
    useLabOff('golge'),
    k.panel.shadow || undefined,
    k.panel.inset || undefined,
    [E.panel.radius, E.panel.radius, 0, 0],
  );
  // The accessory worn in the open slot (the strip's chosen option is it): "Aksesuarı çıkar".
  const wornHere = accessoryIn(look, slot);
  const tabs = options.map((s) => ({
    id: s.id,
    name: s.name,
    label: shownIn(s.id, look) !== shownIn(s.id, kept) ? tr.capsule.slotChanged(s.name) : s.name,
  }));
  const shuffled = () => dice(Math.floor(Math.random() * 2 ** 32), owned, kept);
  const onPick = (o: Option) => put(o.apply(look), false);
  // The owned sets, each worn whole (catalog.ts → setPieces); the one fully on is ringed.
  const setItems = useMemo(
    () =>
      GIFT_CATALOG.sets.flatMap((set) => {
        const pieces = setPieces(set.id, owned);
        return pieces.length > 0
          ? [{ key: set.id, name: tr.capsule.setName(set.name), pieces }]
          : [];
      }),
    [owned],
  );
  const wornSet = setItems.find((item) =>
    item.pieces.every((id) => accessories(look).includes(id)),
  );

  return (
    <>
      <Screen
        // yeni arayüz tuvali, KapsulSusle `.ptb`: the back button, the title beside it and Kaydet
        // on one 48 row. The page runs from edge to edge and to the screen's foot: the tray reaches
        // it.
        edges={['top', 'left', 'right']}
        plain
        backdrop={<AuraBackdrop look={scheme} mark={discMark} discY={discY} scale={discScale} />}
        side={0}
        pinned={
          <View
            ref={pinnedRef}
            onLayout={() =>
              pinnedRef.current?.measureInWindow((_x, y) => {
                if (Number.isFinite(y)) setPinnedY(Math.round(y));
              })
            }
            // Down to the screen's foot (the drawer reaches it), whatever the page's own foot is.
            style={{
              marginTop: bodyTop,
              height: pinnedY === null ? (bodyHeight ?? 0) : frame.height - pinnedY,
            }}
            pointerEvents="box-none"
          >
            {/* The scene on the page's ground: the night card, the capsule over its breathing shadow;
          "Hepsini çıkar" and "Rastgele" side by side at its foot. Drawn up, the card and the two
          fade and the capsule shrinks into the room over the drawer. */}
            <View style={{ height: sceneHeight * sceneScale }}>
              <Scene fade={sceneFade}>
                <View style={{ width: E.actions.each }}>
                  <Btn
                    sm
                    block
                    variant="glassy"
                    icon="reply"
                    look={{
                      type: 'coverBtn',
                      padLeft: E.clear.padLeft,
                      padRight: E.clear.padRight,
                      gap: E.clear.gap,
                      icon: E.clear.icon,
                    }}
                    label={tr.capsule.clearAll}
                    onPress={() => put(bare(look))}
                  />
                </View>
                <View style={{ width: E.actions.each }}>
                  <Btn
                    sm
                    block
                    variant="glassy"
                    icon="shuffle"
                    testID="capsule-shuffle"
                    look={{
                      type: 'coverBtn',
                      padLeft: E.clear.padLeft,
                      padRight: E.clear.padRight,
                      gap: E.clear.gap,
                      icon: E.clear.icon,
                    }}
                    label={tr.capsule.shuffleShort}
                    onPress={() => put(shuffled(), SHUFFLE)}
                  />
                </View>
              </Scene>
            </View>
            {/* The capsule, large in the scene, small over the drawn-up drawer; under the drawer, which it
              never reaches, so that its aura's rings go under it. */}
            <Reanimated.View
              pointerEvents="box-none"
              style={[
                {
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  top: 0,
                  alignItems: 'center',
                  transformOrigin: 'top',
                },
                stageMotion,
              ]}
            >
              <FloatStage drop={drop} dropPx={KIT.size.capsuleDrop} lift={lift}>
                <FxMoves>
                  <CapsuleStage
                    testID="capsule-preview"
                    look={now}
                    feeling={feeling}
                    play={play}
                    beat={beat}
                    size={stageSize}
                    ring={CAPSULE_RING}
                    ringColor={AURA_BACKDROP[scheme].ring}
                    behind={
                      <View>
                        <AuraRings look={scheme} disc={stageSize + CAPSULE_RING * 2} />
                        <Reanimated.View
                          ref={discMark}
                          style={{
                            position: 'absolute',
                            width: 2,
                            height: 2,
                            left: ((stageSize + CAPSULE_RING * 2) * AURA_RINGS_ROOM) / 2 - 1,
                            top: ((stageSize + CAPSULE_RING * 2) * AURA_RINGS_ROOM) / 2 - 1,
                          }}
                        />
                      </View>
                    }
                    label={tr.capsule.tapHead}
                    hint={null}
                    onPress={feel}
                    warm={ready}
                    tiles={screenTiles}
                  />
                </FxMoves>
              </FloatStage>
            </Reanimated.View>
            <Rounds fade={roundsIn} top={SMALL_ROOM / 2 - KIT.size.round / 2}>
              <Round
                side={KIT.size.round}
                icon="reply"
                label={tr.capsule.clearAll}
                onPress={() => put(bare(look))}
              />
              <Round
                side={KIT.size.round}
                icon="shuffle"
                label={tr.capsule.shuffleShort}
                onPress={() => put(shuffled(), SHUFFLE)}
              />
            </Rounds>
            {/* The drawer to the screen's foot: the six tabs, the options
          four to a row and, with an accessory on, "Aksesuarı çıkar". */}
            <Drawer drawer={drawer} travel={travel} top={SMALL_ROOM} style={drawerMotion}>
              <View
                style={{
                  flex: 1,
                  paddingTop: E.panel.padTop,
                  borderTopLeftRadius: E.panel.radius,
                  borderTopRightRadius: E.panel.radius,
                  backgroundColor: k.panel.fill,
                  boxShadow: panelShadow.boxShadow,
                }}
              >
                {panelShadow.node}
                {/* The six tabs in a glass pill on the panel, as Profil's Kapsülün | Gönderiler (the
              owner's call, 23 Kasım). */}
                {setsOpen ? (
                  <SetsHead onBack={() => setSetsOpen(false)} />
                ) : (
                  <View style={{ marginHorizontal: E.split.side }}>
                    <Glass radius={E.split.radius} style={{ paddingVertical: E.split.tabsPad }}>
                      <SusleTabs
                        tabs={tabs}
                        open={slot}
                        onPick={setSlot}
                        accessibilityLabel={tr.capsule.slots}
                        inPill
                      />
                    </Glass>
                  </View>
                )}
                {!setsOpen ? (
                  <SetsRow names={setItems.map((i) => i.name)} onPress={() => setSetsOpen(true)} />
                ) : null}
                {ready && setsOpen ? (
                  <SetGrid
                    items={setItems}
                    look={look}
                    worn={wornSet?.key ?? null}
                    bottom={KIT.size.btn + E.padBottom + insets.bottom + SPACING[4]}
                    onPick={(item) =>
                      put(
                        item.pieces.reduce((l, id) => wearAccessory(l, id), look),
                        false,
                      )
                    }
                  />
                ) : ready ? (
                  <OptionGrid
                    key={slot}
                    slot={slot}
                    shown={shown}
                    chosen={chosen}
                    color={color}
                    tileNeed={tileNeed}
                    bottom={KIT.size.btn + E.padBottom + insets.bottom + SPACING[4]}
                    onPick={onPick}
                  />
                ) : (
                  <View style={{ flex: 1 }} />
                )}
                {(setsOpen ? wornSet : wornHere) ? (
                  <View
                    style={{
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      bottom: E.padBottom + insets.bottom,
                      alignItems: 'center',
                    }}
                  >
                    <View style={{ alignSelf: 'center' }}>
                      {setsOpen && wornSet ? (
                        <Btn
                          icon="block"
                          testID="capsule-remove-set"
                          label={tr.capsule.removeSet}
                          onPress={() =>
                            put(wornSet.pieces.reduce((l, id) => takeAccessoryOff(l, id), look))
                          }
                        />
                      ) : wornHere ? (
                        <Btn
                          icon="block"
                          testID="capsule-remove-accessory"
                          label={tr.capsule.removeAccessory}
                          onPress={() => put(takeAccessoryOff(look, wornHere))}
                        />
                      ) : null}
                    </View>
                  </View>
                ) : null}
              </View>
            </Drawer>
          </View>
        }
        barSide={E.barSide}
        padTop={E.padTop}
        top={
          <PageTop
            title={tr.capsule.title}
            onBack={leave}
            inline={{ row: E.bar.row, back: KIT.size.round, gap: E.bar.gap }}
            trailing={
              // SusleKaydetPasif, SusleKaydediliyor: the solid Kaydet, flat and quiet with nothing
              // to save, the ring turning in place of its words while it saves.
              <Btn
                bar
                testID="capsule-save"
                label={save.isSuccess ? tr.capsule.savedShort : tr.capsule.save}
                disabled={!dirty && !save.isPending}
                loading={save.isPending}
                onPress={() => {
                  if (dirty && !save.isPending) {
                    setViaDialog(false);
                    save.mutate();
                  }
                }}
                style={{ minWidth: KIT.saveMinWidth }}
              />
            }
          />
        }
      >
        {/* The page's room only: what is on it is drawn in `pinned`, outside the page's scroll,
        which would cut the aura's rings at its top. */}
        <View
          style={{ flexGrow: 1, marginBottom: -SPACING[8] }}
          onLayout={(e) => {
            setBodyHeight(Math.round(e.nativeEvent.layout.height));
            setBodyTop(Math.round(e.nativeEvent.layout.y));
          }}
        />
      </Screen>
      {/* SusleKaydedilemedi (79): the failed save in the top notice, "Tekrar dene" saving again. */}
      <Toast message={failed} top={insets.top + TOAST_TOP} testID="capsule-save-failed" />
    </>
  );
}

// A view's animated style (the scene's fade, the drawer's travel).
type FadeStyle = StyleProp<AnimatedStyle<ViewStyle>>;

// "Hepsini çıkar" and "Rastgele" at the scene's foot: they fade as the drawer comes up, and take no
// touches once it is up.
function Scene({ fade, children }: { fade: FadeStyle; children: ReactNode }) {
  const open = useDrawer((d) => d.open);
  const E = CAPSULE_EDIT;
  return (
    <Reanimated.View
      pointerEvents={open ? 'none' : 'box-none'}
      style={[
        {
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          flexDirection: 'row',
          justifyContent: 'center',
          flexWrap: 'wrap',
          gap: E.actions.gap,
        },
        fade,
      ]}
    >
      {children}
    </Reanimated.View>
  );
}

// The same two as rounds either side of the small capsule, while the drawer is up.
function Rounds({ fade, top, children }: { fade: FadeStyle; top: number; children: ReactNode }) {
  const open = useDrawer((d) => d.open);
  return (
    <Reanimated.View
      pointerEvents={open ? 'box-none' : 'none'}
      style={[
        {
          position: 'absolute',
          left: SPACING[8],
          right: SPACING[8],
          top,
          flexDirection: 'row',
          justifyContent: 'space-between',
        },
        fade,
      ]}
    >
      {children}
    </Reanimated.View>
  );
}

// The drawer: it follows the finger up and down and settles up or down (by the fling, else by
// where it was let go). Down, a drag anywhere on it moves it; up, the options scroll and a drag
// down from their top brings it down.
function Drawer({
  drawer,
  travel,
  top,
  style,
  children,
}: {
  drawer: SharedValue<number>;
  travel: number;
  top: number;
  style: FadeStyle;
  children: ReactNode;
}) {
  const set = useDrawer((d) => d.set);
  // Settled from the JS thread: the curve is made there.
  const settle = (up: boolean) => {
    drawer.set(withTiming(up ? 1 : 0, SNAP));
    set(up);
  };
  const start = useSharedValue(0);
  const follow = useSharedValue(false);
  const pan = Gesture.Pan()
    .activeOffsetY([-8, 8])
    .failOffsetX([-12, 12])
    .onStart(() => {
      start.value = drawer.value;
      // Up with the options scrolled: the list's own.
      follow.value = drawer.value < 1 || gridTop.value <= 0;
    })
    .onUpdate((e) => {
      if (!follow.value || travel <= 0) return;
      if (start.value >= 1 && e.translationY < 0) return;
      drawer.set(Math.min(1, Math.max(0, start.value - e.translationY / travel)));
    })
    .onEnd((e) => {
      if (!follow.value) return;
      const up = e.velocityY < -FLING ? true : e.velocityY > FLING ? false : drawer.value > 0.5;
      runOnJS(settle)(up);
    })
    .simultaneousWithExternalGesture(gridScroll);
  return (
    <GestureDetector gesture={pan}>
      <Reanimated.View style={[{ position: 'absolute', left: 0, right: 0, bottom: 0, top }, style]}>
        {children}
        <DrawerToggle drawer={drawer} onToggle={() => settle(!useDrawer.getState().open)} />
      </Reanimated.View>
    </GestureDetector>
  );
}

// A thin arrow at the drawer's top edge (the owner's call, 26 Kasım): a tap brings the drawer up or
// down. It points up while the drawer is down and turns as the drawer comes up.
const TOGGLE = { width: 28, height: 10, stroke: 2.5, slop: 14 } as const;
function DrawerToggle({ drawer, onToggle }: { drawer: SharedValue<number>; onToggle: () => void }) {
  const { c } = useKit();
  const open = useDrawer((d) => d.open);
  const turn = useAnimatedStyle(() => ({
    transform: [{ rotate: `${180 * drawer.get()}deg` }],
  }));
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: 0,
        height: CAPSULE_EDIT.panel.padTop,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Tap
        testID="capsule-drawer-toggle"
        accessibilityRole="button"
        accessibilityLabel={open ? tr.capsule.drawerDown : tr.capsule.drawerUp}
        onPress={onToggle}
        hitSlop={TOGGLE.slop}
      >
        <Reanimated.View style={turn}>
          <Svg width={TOGGLE.width} height={TOGGLE.height}>
            <Path
              d={`M${TOGGLE.stroke} ${TOGGLE.height - TOGGLE.stroke} L${TOGGLE.width / 2} ${TOGGLE.stroke} L${TOGGLE.width - TOGGLE.stroke} ${TOGGLE.height - TOGGLE.stroke}`}
              stroke={c.muted}
              strokeWidth={TOGGLE.stroke}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </Svg>
        </Reanimated.View>
      </Tap>
    </View>
  );
}

// The options' scroll, shared with the drawer's drag: how far the list is scrolled (the drawer
// follows a drag down only from its top) and its native gesture.
const gridTop = makeMutable(0);
const gridScroll = Gesture.Native();

// The open slot's options four to a row (TumAksesuarlar's tiles): a tap wears the option at once.
const OptionGrid = memo(function OptionGrid({
  slot,
  shown,
  chosen,
  color,
  tileNeed,
  bottom,
  onPick,
}: {
  slot: LookSlot;
  shown: readonly Option[];
  chosen: number;
  color: string | undefined;
  tileNeed: ((xml: string, size: number) => ArtNeed) | undefined;
  bottom: number;
  onPick: (o: Option) => void;
}) {
  const open = useDrawer((d) => d.open);
  const pick = useRef(onPick);
  useLayoutEffect(() => {
    pick.current = onPick;
  });
  const choose = useCallback((o: Option) => pick.current(o), []);
  // The rows bound: the first few (and the chosen one's), more as the scroll nears the end.
  const [count, setCount] = useState(() =>
    Math.max(FIRST_ROWS, Math.ceil((chosen + 1) / G.columns) + 1),
  );
  const total = Math.ceil(shown.length / G.columns);
  const more = () => {
    if (count < total) setCount((n) => Math.min(total, n + FIRST_ROWS));
  };
  const rows = Array.from({ length: Math.min(count, total) }, (_, r) =>
    shown.slice(r * G.columns, (r + 1) * G.columns),
  );
  return (
    <GestureDetector gesture={gridScroll}>
      <ScrollView
        style={{ flex: 1 }}
        scrollEnabled={open}
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        overScrollMode="never"
        onScroll={(e) => {
          const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
          gridTop.value = contentOffset.y;
          // Near the end: the next rows (a slot's options are many; bound as they are reached).
          if (contentOffset.y + layoutMeasurement.height > contentSize.height - MORE_AT) more();
        }}
        scrollEventThrottle={16}
        contentContainerStyle={{
          paddingHorizontal: GRID_SIDE,
          paddingTop: SPACING[4],
          paddingBottom: bottom,
          gap: G.rowGap,
        }}
      >
        {rows.map((row, r) => (
          <View key={row[0]?.key ?? r} style={{ flexDirection: 'row', gap: G.colGap }}>
            {Array.from({ length: G.columns }, (_, c) => {
              const o = row[c];
              const i = r * G.columns + c;
              return o ? (
                <GridTile
                  key={o.key}
                  slot={slot}
                  option={o}
                  color={color}
                  tileNeed={tileNeed}
                  ringed={i === chosen}
                  onPick={choose}
                />
              ) : (
                <View key={`empty-${c}`} style={{ flex: 1 }} />
              );
            })}
          </View>
        ))}
      </ScrollView>
    </GestureDetector>
  );
});

type SetItem = { key: string; name: string; pieces: readonly string[] };

// The sets' row under the tabs (tuval "Kapsül süsle çekmece", Setler 2): their names, a tap opens
// them in the drawer.
function SetsRow({ names, onPress }: { names: readonly string[]; onPress: () => void }) {
  const { c, scheme } = useKit();
  return (
    <Tap
      testID="capsule-sets"
      accessibilityRole="button"
      accessibilityLabel={tr.capsule.sets}
      onPress={onPress}
      // Clear of the grid's top edge: the options scroll under a straight line, not the round corners.
      style={{ marginHorizontal: E_SETS.side, marginTop: SPACING[3], marginBottom: SPACING[2] }}
    >
      <Glass
        radius={E_SETS.rowRadius}
        style={{
          minHeight: KIT.size.btn + SPACING[2],
          paddingHorizontal: SPACING[4],
          flexDirection: 'row',
          alignItems: 'center',
          gap: SPACING[3],
        }}
      >
        <CapIcon name="sparkles" color={TIER_COLOR[scheme].efsanevi} />
        <T v="rowTitle" ink>
          {tr.capsule.sets}
        </T>
        <View style={{ flex: 1 }}>
          <T v="fine" lines={1} fit>
            {names.length > 0 ? names.join(', ') : tr.capsule.setsNoneShort}
          </T>
        </View>
        <CapIcon name="chevron" color={c.muted} size={ICON.sm} />
      </Glass>
    </Tap>
  );
}

// The sets' view's head in place of the tabs: back to them, and its name.
function SetsHead({ onBack }: { onBack: () => void }) {
  return (
    <View
      style={{
        marginHorizontal: E_SETS.side,
        minHeight: E_SETS.head,
        flexDirection: 'row',
        alignItems: 'center',
        gap: SPACING[3],
      }}
    >
      <Round side={KIT.size.round} icon="back" label={tr.common.back} onPress={onBack} />
      <T v="h3" ink>
        {tr.capsule.sets}
      </T>
    </View>
  );
}

// The owned sets two to a row: the capsule wearing the whole set, its gems, name and piece count;
// a tap puts every piece on.
function SetGrid({
  items,
  look,
  worn,
  bottom,
  onPick,
}: {
  items: readonly SetItem[];
  look: Look;
  worn: string | null;
  bottom: number;
  onPick: (item: SetItem) => void;
}) {
  const open = useDrawer((d) => d.open);
  const rows = Array.from({ length: Math.ceil(items.length / 2) }, (_, r) =>
    items.slice(r * 2, r * 2 + 2),
  );
  return (
    <GestureDetector gesture={gridScroll}>
      <ScrollView
        style={{ flex: 1 }}
        scrollEnabled={open}
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        overScrollMode="never"
        onScroll={(e) => {
          gridTop.value = e.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={16}
        contentContainerStyle={{
          paddingHorizontal: GRID_SIDE,
          paddingTop: SPACING[4],
          paddingBottom: bottom,
          gap: SPACING[3],
        }}
      >
        {items.length === 0 ? (
          <EmptyState
            kind="empty"
            riso="sets"
            title={tr.capsule.setsNoneTitle}
            body={tr.capsule.setsNone}
          />
        ) : null}
        {rows.map((row) => (
          <View key={row[0]?.key} style={{ flexDirection: 'row', gap: SPACING[3] }}>
            {row.map((item) => (
              <SetCard
                key={item.key}
                item={item}
                look={look}
                ringed={item.key === worn}
                onPick={onPick}
              />
            ))}
            {row.length < 2 ? <View style={{ flex: 1 }} /> : null}
          </View>
        ))}
        {items.length > 0 ? (
          <T v="fine" center>
            {tr.capsule.setNote}
          </T>
        ) : null}
      </ScrollView>
    </GestureDetector>
  );
}

function SetCard({
  item,
  look,
  ringed,
  onPick,
}: {
  item: SetItem;
  look: Look;
  ringed: boolean;
  onPick: (item: SetItem) => void;
}) {
  // The capsule as it is, with every accessory off and the set's pieces on.
  const dressed = code(item.pieces.reduce((l, id) => wearAccessory(l, id), bare(look)));
  return (
    <Tap
      testID={`capsule-set-${item.key}`}
      accessibilityRole="button"
      accessibilityLabel={item.name}
      accessibilityState={{ selected: ringed }}
      onPress={() => onPick(item)}
      style={{ flex: 1 }}
    >
      <Glass
        radius={E_SETS.cardRadius}
        style={{
          alignItems: 'center',
          gap: SPACING[2],
          paddingVertical: SPACING[4],
          paddingHorizontal: SPACING[3],
        }}
      >
        <LookAvatar look={dressed} size={E_SETS.avatar} />
        <TierGems tier="efsanevi" />
        <T v="rowTitle" ink center lines={2} fit>
          {item.name}
        </T>
        <T v="fine" center>
          {tr.capsule.allCount(item.pieces.length)}
        </T>
      </Glass>
      <FadeMark
        on={ringed}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          borderRadius: E_SETS.cardRadius,
          borderWidth: G.ring,
          borderColor: KIT.pink,
        }}
      />
    </Tap>
  );
}

// An option: its picture in a round (the pink ring on the one worn), its rarity's gems and its name.
const GridTile = memo(function GridTile({
  slot,
  option,
  color,
  tileNeed,
  ringed,
  onPick,
}: {
  slot: LookSlot;
  option: Option;
  color: string | undefined;
  tileNeed: ((xml: string, size: number) => ArtNeed) | undefined;
  ringed: boolean;
  onPick: (o: Option) => void;
}) {
  const { scheme } = useTheme();
  const E = CAPSULE_EDIT;
  // The ring on the round's own edge, as large as it (the owner's call, 26 Kasım: no gap round it).
  const out = 0;
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Tap
        testID={`capsule-option-${option.key}`}
        accessibilityRole="button"
        accessibilityLabel={option.name}
        accessibilityState={{ selected: ringed }}
        onPress={() => onPick(option)}
        style={{ width: G.thumb + 2 * SPACING[2], alignItems: 'center', gap: G.nameGap }}
      >
        <View style={{ width: G.thumb, height: G.thumb }}>
          <View
            style={{
              width: G.thumb,
              height: G.thumb,
              borderRadius: G.thumb / 2,
              overflow: 'hidden',
              backgroundColor: E[scheme].tile,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <OptionPicture slot={slot} option={option} color={color} tileNeed={tileNeed} />
          </View>
          <FadeMark
            on={ringed}
            style={{
              position: 'absolute',
              top: -out,
              left: -out,
              right: -out,
              bottom: -out,
              borderRadius: (G.thumb + 2 * out) / 2,
              borderWidth: G.ring,
              borderColor: KIT.pink,
            }}
          />
        </View>
        {/* Without a rarity ("boş") its room stays, so the names stand on one line (5 Aralık). */}
        {option.tier ? (
          <TierGems tier={option.tier} />
        ) : (
          <View style={{ height: TIER_GEMS_HEIGHT }} />
        )}
        <View style={{ height: G.name, alignSelf: 'stretch' }}>
          <T v="eyebrow" ink strong={ringed} lines={2} fit center>
            {option.name}
          </T>
        </View>
      </Tap>
    </View>
  );
});

// An option's art alone (tileArt.ts), "boş" a crossed circle; an accessory is the standard avatar
// wearing it.
function OptionPicture({
  slot,
  option,
  color,
  tileNeed,
}: {
  slot: LookSlot;
  option: Option | undefined;
  color: string | undefined;
  tileNeed: ((xml: string, size: number) => ArtNeed) | undefined;
}) {
  const { c } = useKit();
  const xml = option ? optionFigure(slot, option, color) : null;
  // The tile's picture once it is made; the SVG only when no picture can be made.
  const side = G.thumb;
  const need = useMemo(() => (xml && tileNeed ? tileNeed(xml, side) : null), [xml, tileNeed, side]);
  const art = useArt(need);
  // Until the new picture is made (another colour) the last one this option showed stays, also in
  // a strip opened again (another slot): no SVG, nothing empty (capsule/useArt.ts → lastTile).
  const made = art?.kind === 'uri' ? art.uri : null;
  const id = option ? `${slot}|${option.key}` : '';
  const last = lastTile(id);
  useLayoutEffect(() => {
    if (made) keepTile(id, made);
  }, [id, made]);
  // On the screen with no picture ever: made here, before the frame (as the stage's canvas does);
  // this commit is not on the screen. Off the screen (bound either side) it waits in the queue.
  const waiting = need !== null && art === undefined && last === null;
  const [, again] = useState(0);
  useLayoutEffect(() => {
    if (!waiting || !need) return undefined;
    const off = capsuleArt.watch([need.key], () => again((n) => n + 1));
    prepNow([need]);
    return off;
  }, [waiting, need]);
  if (!xml) return <CapIcon name="block" color={c.muted} />;
  const uri = tileShown(made, last);
  if (waiting && !uri) return <View style={{ width: side, height: side }} />;
  if (uri) {
    return (
      <Image
        source={{ uri }}
        fadeDuration={0}
        accessible={false}
        style={{ width: side, height: side }}
      />
    );
  }
  return (
    <View style={{ width: side, height: side }}>
      <CachedSvg xml={xml} width="100%" height="100%" />
    </View>
  );
}
