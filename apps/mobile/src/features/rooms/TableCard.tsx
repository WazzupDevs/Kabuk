import { isIntent } from '@shared/rooms.ts';
import { MAX_TABLE_PHONES } from '@shared/tables.ts';
import { gameTag, type TableState } from '@shared/tableCard.ts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Image, type ImageSourcePropType, View } from 'react-native';

import { Buddy } from '@/aura/Buddy';
import { CapIcon } from '@/aura/CapIcon';
import { Btn, type BtnLook, Round, T, Tag, useKit } from '@/aura/kit';
import { PICTURE_FILL } from '@/aura/RisoPicture';
import { useRoomMemberProfiles } from '@/features/profile/queries';
import { errorMessage } from '@/i18n/errors';
import { tr } from '@/i18n/tr';
import { roomsApi } from '@/lib/api';
import { FEEL_ERROR } from '@/lib/hapticMoments';
import { CollapsingCard, Fly, Tap } from '@/motion';
import { AURA } from '@/theme/aura';
import { KIT } from '@/theme/auraKit';
import { gradientStyle } from '@/theme/gradient';
import { sceneCss } from '@/theme/sceneGradient';
import { VENUE } from '@/theme/venue';

import { roomKeys, type TableRoomRow, useTablePeople } from './queries';
import { PersonFace } from './RoomPeople';
import { TABLE_ICON_IMAGES } from './tableIconImages';

type CheckIn = {
  id: string;
  venue_id: string;
};

type Props = {
  checkIn: CheckIn;
  room: TableRoomRow | null;
  state: TableState;
  // "Masa kur" and "Lobiye aç": the venue screen's sheets.
  onCreate: () => void;
  onOpenLobby: () => void;
  // "Açık masalar" on the card without a table: the screen goes down to its lobby.
  // Kept for the callers; the card no longer folds in the page.
  band?: number;
};

const fold = AURA.venueCollapse;
const V = VENUE;

// The person's table at the top of Mekan (yeni arayüz tuvali: MekanMasaYok, MekanMasa,
// MekanMasaDolu, MekanKaydir; docs/design/iskelet.md → 5.11; theme/venue.ts), one glass card that
// pins under the bar and folds into a 72 strip as the screen scrolls (CollapsingCard). Without a
// table: the riso picture on the card's width, under it the words, "Masa kur" and "Açık masalar".
// With one: the table's picture inside the card with the state at its corner and a panel at its
// foot: the name and the count out of 12, the people in one row (a profiled one's photo, an
// anonymous one's capsule; an empty chair while there is room), the thin fill and its sentence. The
// picture opens the table. Under it the owner gets "Lobiye aç" (or "Lobiden çek") and "Davet et",
// both passive while the table is full (the server answers table_full, 6.2). docs/SPEC_V4.md §4.E.
export function TableCard({ checkIn, room, state, onCreate, onOpenLobby, band }: Props) {
  const { scheme } = useKit();
  const look = V[scheme];
  const queryClient = useQueryClient();
  // Masana davet et is its own page (yeni arayüz tuvali, MasaDavet).
  const openInvite = () => {
    if (room) router.push({ pathname: '/room-invite/[id]', params: { id: room.id } });
  };

  const settle = () => {
    void queryClient.invalidateQueries({ queryKey: roomKeys.current });
    void queryClient.invalidateQueries({ queryKey: roomKeys.venueTables(checkIn.venue_id) });
    if (room) void queryClient.invalidateQueries({ queryKey: roomKeys.room(room.id) });
  };
  // "Lobiden çek": the table stays, only out of the lobby.
  const withdraw = useMutation({
    meta: FEEL_ERROR,
    mutationFn: () => roomsApi.setVisibility(room?.id ?? '', false),
    onSettled: settle,
  });

  if (state === 'none' || !room) {
    return (
      <CollapsingCard
        testID="table-card"
        strip={fold.tableStrip}
        radius={V.card.radius}
        stripRadius={V.card.stripRadius}
        face={look.card}
        band={band}
        folded={
          <Strip
            picture={undefined}
            art={<NoTableThumb />}
            name={tr.venue.noTable}
            status={tr.venue.noTableStrip}
            dot={null}
            action={
              <Fly id="create">
                <Btn
                  sm
                  testID="table-create-open"
                  label={tr.venue.createTable}
                  onPress={onCreate}
                  style={{ width: V.strip.action }}
                />
              </Fly>
            }
          />
        }
      >
        <NoTable onCreate={onCreate} />
      </CollapsingCard>
    );
  }

  const intent = isIntent(room.intent) ? room.intent : null;
  const tag = gameTag(room.game_tag);
  const owner = state === 'private' || state === 'open';
  const live = state === 'open';
  // A full table invites no one and opens to no lobby (6.2).
  const full = room.phones >= MAX_TABLE_PHONES;
  const square = room.icon ? TABLE_ICON_IMAGES[room.icon] : undefined;
  const status = full
    ? live
      ? tr.venue.statusLobbyFull
      : tr.venue.statusFull
    : live
      ? tr.venue.lobbyOpen
      : tr.venue.lobbyOff;
  const dot = full ? look.dot.full : live ? look.dot.open : look.dot.off;
  const count = tr.venue.seatsCount(room.phones, MAX_TABLE_PHONES);
  const openTable = () => router.push({ pathname: '/room/[id]', params: { id: room.id } });
  const B = V.table.buttons;
  const strip = V.strip;
  const TH = V.table.hero;
  const NH = V.none.hero;
  const hero = NH[scheme];
  const ground = gradientStyle(sceneCss(hero));
  return (
    <CollapsingCard
      testID="table-card"
      strip={fold.tableStrip}
      radius={V.card.radius}
      stripRadius={V.card.stripRadius}
      face={look.card}
      band={band}
      folded={
        <Tap
          sink={false}
          accessibilityLabel={tr.venue.tableHead(room.name ?? '', room.phones, status)}
          onPress={openTable}
        >
          <Strip
            picture={square}
            name={room.name ?? ''}
            status={tr.table.status(count, status)}
            dot={dot}
            action={
              owner ? (
                <View style={{ flexDirection: 'row', gap: V.table.rowGap }}>
                  <Fly id="lobby">
                    {state === 'private' ? (
                      <Round
                        icon="list"
                        side={strip.round}
                        iconSize={strip.roundIcon}
                        color={look.accent}
                        label={tr.venue.openLobby}
                        disabled={full}
                        onPress={onOpenLobby}
                      />
                    ) : (
                      <Round
                        icon="close"
                        side={strip.round}
                        iconSize={strip.roundIcon}
                        color={look.accent}
                        label={tr.venue.withdraw}
                        loading={withdraw.isPending}
                        onPress={() => withdraw.mutate()}
                      />
                    )}
                  </Fly>
                  <Fly id="invite">
                    <Round
                      icon="invite"
                      side={strip.round}
                      iconSize={strip.roundIcon}
                      color={look.accent}
                      label={tr.venue.invite}
                      disabled={full}
                      onPress={openInvite}
                    />
                  </Fly>
                </View>
              ) : null
            }
          />
        </Tap>
      }
    >
      <View>
        <Fly fill style={PICTURE_FILL}>
          <View style={[PICTURE_FILL, ground]} />
        </Fly>
        <View style={{ padding: TH.pad }}>
          <Tap
            testID="go-to-table"
            sink={false}
            accessibilityLabel={tr.venue.tableHead(room.name ?? '', room.phones, status)}
            onPress={openTable}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: V.table.rowGap }}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Fly mode="start">
                  <T v="fine" color={hero.note}>
                    {tr.venue.yourTable}
                  </T>
                </Fly>
                <Fly mode="start" style={{ marginTop: TH.nameTop }}>
                  <T v="venueCardTitle" color={hero.title} testID="table-name" fit lines={2}>
                    {room.name ?? ''}
                  </T>
                </Fly>
                <Fly style={{ marginTop: TH.pillsTop }}>
                  <View
                    testID="table-state"
                    style={{ flexDirection: 'row', alignItems: 'center', gap: V.table.rowGap }}
                  >
                    <Pills phones={room.phones} />
                    <View style={{ flexShrink: 0 }}>
                      <T v="venueCount" color={hero.note} tabular>
                        {count}
                      </T>
                    </View>
                  </View>
                </Fly>
                <Fly style={{ marginTop: TH.stateTop }}>
                  <View
                    style={{ flexDirection: 'row', alignItems: 'center', gap: V.strip.faceGap }}
                  >
                    <Dot color={dot} size={V.table.status.dot} />
                    <View style={{ flexShrink: 1, minWidth: 0 }}>
                      <T
                        v="fine"
                        color={hero.note}
                        lines={1}
                        fit
                        testID={full ? 'table-full' : undefined}
                      >
                        {full ? tr.venue.seatsFull : status}
                      </T>
                    </View>
                  </View>
                </Fly>
              </View>
              <Fly>
                <View
                  style={{
                    width: TH.round,
                    height: TH.round,
                    borderRadius: TH.round / 2,
                    borderWidth: TH.ring,
                    borderColor: TH.ring_color[scheme],
                    boxShadow: TH.roundShadow,
                    overflow: 'hidden',
                  }}
                >
                  <PictureGround picture={square} />
                </View>
              </Fly>
            </View>
            <Fly style={{ marginTop: TH.facesTop }}>
              <Seats roomId={room.id} phones={room.phones} me={checkIn.id} />
            </Fly>
            {live && (intent || tag) ? (
              <Fly>
                <View
                  style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    gap: KIT.size.chipGap,
                    marginTop: TH.stateTop,
                  }}
                >
                  {intent ? (
                    <Tag tone={intent === 'game' ? 'purple' : 'pink'} label={tr.intents[intent]} />
                  ) : null}
                  {tag ? <Tag label={tr.concepts[tag]} /> : null}
                </View>
              </Fly>
            ) : null}
          </Tap>

          {owner ? (
            // A full table: both off, faded but in their colours with their icons (the owner's call,
            // 27 Kasım; an exception to the kit's "a disabled button never fades" for this card).
            <View
              style={{ marginTop: TH.buttonsTop, flexDirection: 'row', gap: B.gap }}
              accessibilityState={{ disabled: full }}
            >
              {/* The two share the row equally; the white one raised off the ground with an edge
                  and a shadow, so that it reads as a button (the owner's report, 27 Kasım). */}
              <Fly id="lobby" style={EQUAL}>
                {state === 'private' ? (
                  <View
                    pointerEvents={full ? 'none' : 'auto'}
                    style={{
                      borderRadius: KIT.size.btn / 2,
                      boxShadow: full ? undefined : NH.button.glow,
                      opacity: full ? TH.offOpacity : 1,
                    }}
                  >
                    <Btn
                      icon="list"
                      testID="lobby-open"
                      label={tr.venue.openLobby}
                      block
                      onPress={full ? undefined : onOpenLobby}
                      fill={NH.button.fill}
                      tint={NH.button.ink}
                    />
                  </View>
                ) : (
                  <View style={[RAISED_ROUND, TH.raised[scheme]]}>
                    <Btn
                      variant="glassy"
                      icon="close"
                      testID="withdraw-table"
                      label={tr.venue.withdraw}
                      block
                      onPress={() => withdraw.mutate()}
                      loading={withdraw.isPending}
                      fill={TH.invite[scheme]}
                    />
                  </View>
                )}
              </Fly>
              <Fly id="invite" style={EQUAL}>
                <View
                  pointerEvents={full ? 'none' : 'auto'}
                  style={[RAISED_ROUND, TH.raised[scheme], { opacity: full ? TH.offOpacity : 1 }]}
                >
                  <Btn
                    variant="glassy"
                    icon="invite"
                    testID="invite-open"
                    label={tr.venue.invite}
                    block
                    onPress={full ? undefined : openInvite}
                    fill={TH.invite[scheme]}
                  />
                </View>
              </Fly>
            </View>
          ) : null}
        </View>
      </View>

      {withdraw.error ? (
        <View style={{ paddingHorizontal: B.pad, paddingBottom: B.pad }}>
          <T v="fine" color={KIT.danger}>
            {errorMessage(withdraw.error)}
          </T>
        </View>
      ) : null}
    </CollapsingCard>
  );
}

// "Lobiye aç" (or "Lobiden çek") and "Davet et" share the row equally (27 Kasım).
const EQUAL = { flex: 1 };
const RAISED_ROUND = { borderRadius: KIT.size.btn / 2 };

function PictureGround({ picture }: { picture: ImageSourcePropType | undefined }) {
  const { c } = useKit();
  return (
    <View style={[PICTURE_FILL, { backgroundColor: c.placeholder }]}>
      {picture ? (
        <Image
          source={picture}
          fadeDuration={0}
          accessible={false}
          resizeMode="cover"
          style={PICTURE_FILL}
        />
      ) : null}
    </View>
  );
}

// A table's square picture in its edge (the strip's and the lobby's rows, MekanKaydir `.mth`,
// `.oth`).
export function TableThumb({
  picture,
  size,
  radius,
  edge,
}: {
  picture: ImageSourcePropType | undefined;
  size: number;
  radius: number;
  edge: number;
}) {
  const { scheme } = useKit();
  return (
    <View style={{ width: size, height: size, borderRadius: radius, overflow: 'hidden' }}>
      <PictureGround picture={picture} />
      <View
        pointerEvents="none"
        style={[
          PICTURE_FILL,
          { borderRadius: radius, borderWidth: edge, borderColor: V[scheme].frame },
        ]}
      />
    </View>
  );
}

// A state's dot (7) before its words.
function Dot({ color, size }: { color: string; size: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />
  );
}

// A pill for each phone at the table, in the logo's colours in turn; the empty ones faint, up to
// the table's room (the owner's design, 27 Kasım).
function Pills({ phones }: { phones: number }) {
  const { scheme } = useKit();
  const TH = V.table.hero;
  const p = TH.pill;
  return (
    // As wide as the room beside the count allows: the pills narrow rather than run off the card.
    <View
      accessible={false}
      style={{ flexDirection: 'row', gap: p.gap, flexShrink: 1, minWidth: 0 }}
    >
      {Array.from({ length: Math.min(phones, MAX_TABLE_PHONES) }, (_, i) => (
        <View
          key={i}
          style={{
            flexShrink: 1,
            width: p.width,
            height: p.height,
            borderRadius: p.width / 2,
            backgroundColor: TH.pills[i] ?? TH.pillOff[scheme],
          }}
        />
      ))}
    </View>
  );
}

// The people at the table in one row, in the order they sat: a profiled person's photo, an
// anonymous one's capsule, each apart on the card's ground (2.4); an empty chair at the end while
// there is room. The people's faces go to everyone at the table while it runs (rule 4); the list is
// read again when the count changes.
function Seats({ roomId, phones, me }: { roomId: string; phones: number; me: string }) {
  const { scheme } = useKit();
  const look = V[scheme];
  const people = useTablePeople(roomId);
  const ids = (people.data ?? []).map((p) => p.sessionId).join(',');
  const profiles = useRoomMemberProfiles(roomId, ids).data;
  const refetch = people.refetch;
  const seen = useRef(phones);
  useEffect(() => {
    if (seen.current === phones) return;
    seen.current = phones;
    void refetch();
  }, [phones, refetch]);
  const [width, setWidth] = useState(0);
  const f = V.table.face;
  // The face and its ring of the card's ground around it.
  // No ring round a face (the owner's call, 27 Kasım: no outer ring on a small face).
  const ring = 0;
  const side = f.side;
  const sorted = [...(people.data ?? [])].sort((a, b) => a.joinedAt.localeCompare(b.joinedAt));
  const room = phones < MAX_TABLE_PHONES;
  // One row whatever their number: they overlap more when they must.
  const n = sorted.length + (room ? 1 : 0);
  const least = side - f.pitch;
  const overlap = width > 0 && n > 1 ? Math.max(least, (n * side - width) / (n - 1)) : least;
  // The empty chair (no ring) 28 after the last face's start.
  const seatAfter = -(side - ring - f.seatPitch + (overlap - least));
  return (
    <View
      style={{ flexDirection: 'row', alignItems: 'center', minHeight: side }}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      {sorted.map((p, i) => (
        <View
          key={p.sessionId}
          style={{
            marginLeft: i === 0 ? -ring : -overlap,
            borderRadius: side / 2,
          }}
        >
          <PersonFace
            person={p}
            publicId={profiles?.get(p.sessionId)}
            size="sm"
            self={p.sessionId === me}
          />
        </View>
      ))}
      {room ? (
        <View
          style={{
            marginLeft: sorted.length === 0 ? 0 : seatAfter,
            width: f.side,
            height: f.side,
            borderRadius: f.side / 2,
            borderWidth: f.dash,
            borderStyle: 'dashed',
            borderColor: look.seat.edge,
            backgroundColor: look.seat.fill,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <CapIcon name="plus" color={look.seat.plus} size={f.plus} />
        </View>
      ) : null}
    </View>
  );
}

// The strip the card folds into (72, MekanKaydir `.mc`): its square picture in its edge, the name,
// the count with the state, and the owner's rounds (or the small "Masa kur").
function Strip({
  picture,
  art,
  name,
  status,
  dot,
  action,
}: {
  picture: ImageSourcePropType | undefined;
  // Drawn in the picture's square instead (the no-table scene, vector).
  art?: ReactNode;
  name: string;
  status: string | null;
  dot: string | null;
  action: ReactNode;
}) {
  const { scheme } = useKit();
  const S = V.strip;
  return (
    <View
      style={{
        height: fold.tableStrip,
        flexDirection: 'row',
        alignItems: 'center',
        gap: S.gap,
        paddingLeft: S.padLeft,
        paddingRight: S.padRight,
      }}
    >
      <Fly>
        {art ?? (
          <TableThumb picture={picture} size={fold.stripPicture} radius={S.radius} edge={S.edge} />
        )}
      </Fly>
      <View style={{ flex: 1, minWidth: 0, gap: S.lineGap }}>
        <Fly mode="start">
          <T v="mapName" ink lines={1} fit>
            {name}
          </T>
        </Fly>
        {status ? (
          <Fly mode="start" style={{ flexDirection: 'row', alignItems: 'center', gap: S.faceGap }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: S.faceGap,
                flexShrink: 1,
                minWidth: 0,
              }}
            >
              {dot ? <Dot color={dot} size={V.table.status.dot} /> : null}
              {/* One line beside the button: shrinks rather than wrap (27 Kasım). */}
              <View style={{ flexShrink: 1, minWidth: 0 }}>
                <T v="fine" color={V[scheme].stripSub} lines={1} fit>
                  {status}
                </T>
              </View>
            </View>
          </Fly>
        ) : null}
      </View>
      {/* Centred on the strip's height (a small button kept to the row's top). */}
      <View style={{ alignSelf: 'stretch', justifyContent: 'center' }}>{action}</View>
    </View>
  );
}

// No table yet (the owner's design, 27 Kasım): a vector scene, not a picture. The violet-to-pink
// ground with its glows, "Henüz masan yok", its sentence and "Masa kur" in the logo's purple at its
// left, the hero crew (AURA.crew: the antenna, the headphones, the mask) standing at its right, each
// buddy floating on its own shadow. As the card folds, the scene flies into the strip's square.
function NoTable({ onCreate }: { onCreate: () => void }) {
  const H = V.none.hero;
  const { scheme } = useKit();
  const tone = H[scheme];
  const ground = useMemo(() => gradientStyle(sceneCss(tone)), [tone]);
  const look: BtnLook = {
    type: 'holdRow',
    padLeft: V.none.buttonPadX,
    padRight: V.none.buttonPadX,
  };
  return (
    <View testID="no-table" style={{ minHeight: H.height }}>
      <Fly fill style={PICTURE_FILL}>
        <View style={[PICTURE_FILL, ground]} />
        <View pointerEvents="none" style={PICTURE_FILL}>
          {AURA.crew.map((c, i) => (
            <View key={c.look} style={{ position: 'absolute', right: c.right, bottom: c.bottom }}>
              <Buddy look={c.look} height={c.height} delay={i * 80} phase={c.phase} />
            </View>
          ))}
        </View>
      </Fly>
      <View style={{ width: H.words, padding: H.pad }}>
        <Fly mode="start">
          <T v="venueCardTitle" color={tone.title}>
            {tr.venue.noTable}
          </T>
        </Fly>
        <Fly style={{ marginTop: H.noteTop }}>
          <T v="note" color={tone.note}>
            {tr.venue.noTableHint}
          </T>
        </Fly>
        <Fly id="create" style={{ marginTop: H.buttonTop, alignSelf: 'flex-start' }}>
          <View style={{ borderRadius: KIT.size.btn / 2, boxShadow: H.button.glow }}>
            <Btn
              icon="plus"
              testID="table-create-open"
              label={tr.venue.createTable}
              onPress={onCreate}
              look={look}
              fill={H.button.fill}
              tint={H.button.ink}
            />
          </View>
        </Fly>
      </View>
    </View>
  );
}

// The strip's square while the card is folded: the same ground with the headphones buddy.
function NoTableThumb() {
  const H = V.none.hero;
  const S = V.strip;
  const { scheme } = useKit();
  const ground = useMemo(() => gradientStyle(sceneCss(H[scheme])), [H, scheme]);
  const side = fold.stripPicture;
  const lead = AURA.crew[1];
  return (
    <View
      style={[{ width: side, height: side, borderRadius: S.radius, overflow: 'hidden' }, ground]}
    >
      {lead ? (
        <View style={{ position: 'absolute', alignSelf: 'center', bottom: -side * 0.12 }}>
          <Buddy look={lead.look} height={side} phase={lead.phase} />
        </View>
      ) : null}
    </View>
  );
}
