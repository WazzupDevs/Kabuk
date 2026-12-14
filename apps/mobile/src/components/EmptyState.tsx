import { useEffect, useState } from 'react';
import { type ImageSourcePropType, View } from 'react-native';

import { EmptyScene, type EmptySceneId } from '@/aura/EmptyScene';

import { LOADER_SHOW_AFTER_MS, type StateKind } from '@/theme/markMotion';
import { SPACING } from '@/theme/tokens';

import { type IconName } from './Button';
import { Loader } from './Loader';
import { AppIcon } from './AppIcon';
import { EmptyMark } from '@/aura/EmptyMark';
import { RisoPicture } from '@/aura/RisoPicture';
import { Btn, T, useKit } from '@/aura/kit';
import { shadowParts } from './NativeShadow';
import { useLabOff } from '@/lib/drawLab';
import { KIT } from '@/theme/auraKit';
import { isOfflineError } from '@/i18n/errors';
import { tr } from '@/i18n/tr';

export type { StateKind };

type Props = {
  // Aura v65 §6 (U36): `empty` the still sign (or a riso picture), `loading` the meeting capsules
  // (Buluş; 300 ms in, at least 600 ms with `useLoaderHold`), `error` and `offline` cloudOff in a
  // soft disc. Or an icon in the same disc.
  kind?: StateKind;
  icon?: IconName;
  title?: string;
  body: string;
  // `error`: the failure it stands for. Without a connection it is the offline state ("Bağlantı
  // yok", its own sentence and picture); otherwise its title "Bir sorun oldu" over `body`.
  error?: unknown;
  // `loading`: the action is running (a retry reloading); the button waits and takes no second
  // press.
  action?: { label: string; onPress: () => void; loading?: boolean };
  // The lobby's smaller empty state (docs/design/aura → Mekan: 18 / 14, 18 above).
  small?: boolean;
  // A picture in place of the still sign (Aura v65 §9.1).
  picture?: { source: ImageSourcePropType; width: number; height: number; radius: number };
  // Every empty state's drawn scene, by the state's name (BosHepsi, 30 Kasım; EMPTY_RISO).
  riso?: EmptyRiso;
  // In a card or a sheet: the smaller picture (120 across rather than the screen's 150; both
  // unframed, yeni arayüz tuvali `.emp img`).
  compact?: boolean;
  // Under a page's own heading and switch (Aura v75 AktivitelerHal): the loader at the page's top;
  // the error's icon 28.
  inPage?: boolean;
  // Inside its own card that keeps the room around it (tuval DmBos `.demp .emp`): no room of its
  // own, the title 10 under the picture.
  inCard?: boolean;
  // Ayarlar ailesi (EngellenenlerBos, SessizAlinanlarBos `.emp`): no room over the picture (the page
  // centres it) and the sentence at most 240 wide.
  settings?: boolean;
  // A whole screen's state: in the middle of the room it is given, one rule for every screen (the
  // owner's call, 19 Kasım, docs/decisions/temel.md: "ortada"); the screen gives no room of its
  // own. `testID` names that room.
  page?: boolean;
  testID?: string;
};

// Every empty state's drawn scene (the owner's approved board BosHepsi, 30 Kasım; the riso pictures'
// place): the state's name (its wrapper's testID `empty-riso-<ad>`, E2E K14) and its scene.
const EMPTY_RISO = {
  messages: 'mailbox',
  search: 'search',
  dm: 'dm',
  archive: 'archive',
  requests: 'door',
  notifications: 'bell',
  events: 'calendar',
  friends: 'bench',
  blocked: 'gate',
  muted: 'radio',
  catalogSearch: 'rack',
  sets: 'shelf',
  catalog: 'giftbox',
  openTables: 'table',
  venueChat: 'counter',
  alone: 'alone',
  // Mekan akışı: nothing posted yet, and the person's own posts none (venueFeed).
  feed: 'board',
  ownPosts: 'notebook',
  hidden: 'hidden',
  venueGone: 'sign',
  // The states that had no scene (14 Aralık): no friend to write to, a friend's history empty,
  // the venue chat closed (no table), a post gone, a post without replies.
  newMessage: 'pen',
  history: 'games',
  venueChatLocked: 'locked',
  postGone: 'postGone',
  replies: 'replies',
} as const satisfies Record<string, EmptySceneId>;
export type EmptyRiso = keyof typeof EMPTY_RISO;
// The scene's box: the riso pictures' boxes kept, so no state moves (the scene keeps its own shape
// in the middle of it). Small and unframed; the boards' cut-outs 120 × 98 at any size of the state.
type SceneBox = { width: number; height: number };
const SCENE_FULL: SceneBox = {
  width: KIT.size.emptyRiso,
  height: Math.round(KIT.size.emptyRiso * KIT.size.emptyRisoAspect),
};
const SCENE_SMALL: SceneBox = {
  width: KIT.size.emptyRisoSm,
  height: Math.round(KIT.size.emptyRisoSm * KIT.size.emptyRisoAspect),
};
const BOARD_BOX: SceneBox = { width: 120, height: 98 };
const SCENE_BOX: Partial<Record<EmptyRiso, SceneBox>> = {
  messages: BOARD_BOX,
  search: { width: 120, height: 80 },
  dm: BOARD_BOX,
  requests: BOARD_BOX,
  openTables: BOARD_BOX,
  archive: BOARD_BOX,
  blocked: BOARD_BOX,
  muted: BOARD_BOX,
  events: { width: 150, height: 100 },
  notifications: BOARD_BOX,
};

// GaleriKesfet, GaleriProfil `.disc`: 64 round, the soft fill and edge (`.btn.soft`), the icon 26
// muted.
function StateDisc({ icon, iconSize }: { icon: IconName; iconSize: number }) {
  const { c } = useKit();
  const side = KIT.size.stateDisc;
  const shadow = shadowParts(
    useLabOff('golge'),
    c.raisedShadow || undefined,
    undefined,
    side / 2,
    true,
    KIT.size.edge,
  );
  return (
    <View
      style={{
        width: side,
        height: side,
        borderRadius: side / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: c.raisedRound,
        borderWidth: KIT.size.edge,
        borderColor: c.raisedEdge,
        boxShadow: shadow.boxShadow,
      }}
    >
      {shadow.node}
      <AppIcon name={icon} size={iconSize} color={c.muted} />
    </View>
  );
}

// A screen's empty, error, offline or loading state (Aura v65 §6 "Türetme kuralları"), centred on
// the screen without a card: the disc (or the loader), the note under it and at most one action,
// "Tekrar dene" btn sm soft. Yeni arayüz tuvali (AktivitelerHata, AktivitelerBaglantiYok): the
// title 15/20 600 12 under the disc, the sentence 13/18 500 4 under it (at most 260 wide), the
// soft button 16 under it. The error and offline states draw their scenes (210 × 172; OrtHepsi);
// an icon state (no kind) keeps the soft disc.
export function EmptyState({ page, testID, ...rest }: Props) {
  if (!page) return <State {...rest} />;
  return (
    <View testID={testID} style={{ flex: 1, justifyContent: 'center' }}>
      <State {...rest} />
    </View>
  );
}

function State({
  kind,
  icon,
  title,
  body,
  error,
  action,
  small,
  picture,
  riso,
  compact,
  inPage,
  inCard,
  settings,
}: Omit<Props, 'page' | 'testID'>) {
  if (kind === 'empty')
    return (
      <Empty
        settings={settings}
        title={title}
        body={body}
        action={action}
        small={small || compact}
        inCard={inCard}
        risoId={riso}
        scene={
          riso
            ? {
                id: EMPTY_RISO[riso],
                ...(SCENE_BOX[riso] ?? (compact ? SCENE_SMALL : SCENE_FULL)),
              }
            : undefined
        }
        picture={picture}
      />
    );
  if (kind === 'loading') return <Loading body={body} inPage={inPage} />;

  const pictured = kind === 'error' || kind === 'offline';
  const offline =
    kind === 'offline' || (kind === 'error' && error !== undefined && isOfflineError(error));
  // Ortak kurallar C4: "Bağlantı yok" with its sentence; a failure "Bir sorun oldu" over the
  // screen's own words.
  const heading = offline
    ? tr.connection.offlineTitle
    : (title ?? (pictured ? tr.connection.errorTitle : undefined));
  const words = offline ? tr.connection.offlinePageBody : body;
  const glyph: IconName = icon ?? 'cloudOff';
  return (
    <View
      className="items-center"
      style={{
        justifyContent: 'center',
        paddingTop: inPage ? 0 : SPACING[2],
        paddingBottom: SPACING[1],
        paddingHorizontal: KIT.size.emptyPad,
      }}
    >
      {pictured ? (
        <View testID={offline ? 'error-riso-offline' : 'error-riso'} collapsable={false}>
          <EmptyScene
            scene={offline ? 'offline' : 'error'}
            width={KIT.size.stateRisoW}
            height={KIT.size.stateRisoH}
          />
        </View>
      ) : (
        <StateDisc icon={glyph} iconSize={inPage ? KIT.size.stateIconPage : KIT.size.stateIcon} />
      )}
      <StateWords title={heading} body={words} />
      {action ? (
        <Btn
          variant="glassy"
          sm
          label={action.label}
          onPress={action.onPress}
          loading={action.loading}
          // Under the centred words, not at the left edge (audit M15-21).
          style={{ alignSelf: 'center', marginTop: KIT.size.emptyActionTop }}
        />
      ) : null}
    </View>
  );
}

// `.et` and `.ed`: the title 12 under the picture, the sentence 4 under it, at most 260 wide; a
// sentence alone stands in the title's place, in the text colour.
function StateWords({
  title,
  body,
  titleTop = KIT.size.emptyTitleTop,
  noteMax = KIT.size.emptyNoteMax,
}: {
  title?: string;
  body: string;
  titleTop?: number;
  noteMax?: number;
}) {
  return (
    <>
      {title ? (
        <T v="stateTitle" center accessibilityRole="header" style={{ marginTop: titleTop }}>
          {title}
        </T>
      ) : null}
      <T
        v="fine"
        ink={!title}
        center
        style={{
          marginTop: title ? KIT.size.emptyNoteTop : KIT.size.emptyTitleTop,
          maxWidth: noteMax,
        }}
      >
        {body}
      </T>
    </>
  );
}

// YukleniyorListe, YukleniyorProfil, YukleniyorSohbet (OrtakKurallar C3): the meeting capsules
// alone in the content's middle, no words and no skeleton lines; screen readers say "Yükleniyor…".
// It fills what it stands in (a Screen's part, Screen → fills) and centres the mark there; where
// nothing gives it room it keeps `stateLoadTop` over and under. The whole state waits 300 ms, so a
// quick answer shows nothing.
function Loading({ body, inPage }: { body: string; inPage?: boolean }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setShown(true), LOADER_SHOW_AFTER_MS);
    return () => clearTimeout(id);
  }, []);
  return (
    <View
      className="items-center"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={body}
      style={{
        flexGrow: 1,
        justifyContent: 'center',
        paddingVertical: inPage ? 0 : KIT.size.stateLoadTop,
        opacity: shown ? 1 : 0,
      }}
    >
      <Loader kind="meet" size={KIT.size.stateLoader} label={null} delay={0} />
    </View>
  );
}

// The empty state (yeni arayüz tuvali AktivitelerBos `.emp`): the small unframed drawn scene (or
// the still sign), the title and the note centred, on the screen without a card; at most one
// action under them.
function Empty({
  title,
  body,
  action,
  small,
  picture,
  scene,
  risoId,
  inCard,
  settings,
}: Pick<Props, 'title' | 'body' | 'action' | 'small' | 'inCard' | 'settings'> & {
  // The state's name: its wrapper's testID (`empty-riso-<ad>`, E2E K14).
  risoId?: EmptyRiso;
  scene?: SceneBox & { id: EmptySceneId };
  picture?: {
    source: ImageSourcePropType;
    width: number;
    height: number;
    radius: number;
    shadow?: 'card' | 'raised' | 'none';
  };
}) {
  return (
    <View
      style={{
        alignItems: 'center',
        justifyContent: 'center',
        paddingTop: inCard || settings ? 0 : small ? KIT.size.emptyTopSm : KIT.size.emptyTop,
        paddingHorizontal: inCard ? 0 : KIT.size.emptyPad,
      }}
    >
      {scene ? (
        <View testID={risoId ? `empty-riso-${risoId}` : undefined} collapsable={false}>
          <EmptyScene scene={scene.id} width={scene.width} height={scene.height} />
        </View>
      ) : picture ? (
        <RisoPicture {...picture} />
      ) : (
        <EmptyMark />
      )}
      <StateWords
        title={title}
        body={body}
        titleTop={inCard ? KIT.size.emptyTitleTopCard : undefined}
        noteMax={settings ? KIT.size.emptyNoteMaxSm : undefined}
      />
      {action ? (
        <View style={{ marginTop: KIT.size.emptyActionTop }}>
          <Btn
            variant="glassy"
            label={action.label}
            onPress={action.onPress}
            loading={action.loading}
          />
        </View>
      ) : null}
    </View>
  );
}
