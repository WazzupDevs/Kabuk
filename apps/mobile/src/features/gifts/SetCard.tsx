import {
  GIFT_TIERS,
  regionOf,
  SET_REGION_ORDER,
  setBalloonOf,
  type SetRegion,
  wornSetPieces,
} from '@shared/gifts.ts';
import { GIFT_CATALOG } from '@shared/giftCatalog.ts';
import { View } from 'react-native';

import { CapIcon } from '@/aura/CapIcon';
import { T, useKit } from '@/aura/kit';
import { AppIcon } from '@/components/AppIcon';
import { CachedSvg } from '@/components/CachedSvg';
import { LookAvatar } from '@/components/LookAvatar';
import { ProgressPill } from '@/components/ProgressPill';
import { Sheet } from '@/components/Sheet';
import { errorMessage } from '@/i18n/errors';
import { tr } from '@/i18n/tr';
import { useNarrow } from '@/lib/useNarrow';
import { Tap } from '@/motion';
import { SET_BALLOONS } from '@/theme/setBalloons';
import { OWN_PROFILE, SET_CARD } from '@/theme/ownProfile';
import { KIT } from '@/theme/auraKit';
import { useTheme } from '@/theme/ThemeProvider';
import { ICON, SPACING } from '@/theme/tokens';
import { useState } from 'react';

import { TierGems } from './parts';
import { useEquip, useGiftState } from './queries';

// Set balonu (docs/SPEC_V4.md Â§4.U; the owner's call, 8 KasÄ±m; the preview he approved): on the
// profile under ArkadaÅŸlar, three slots for the capsule's three regions (BaÅŸ; YÃ¼z: the eyes, the
// face, the mouth; GÃ¶vde: the neck, the colour). A piece of one skin set in each gives that set's
// balloon wherever the person writes anonymously. A slot shows the set piece worn there; a tap
// opens the region's set pieces, by set, the ones not owned faded under a lock; choosing one wears
// it (gifts/equip). A new set's pieces join the sheet by themselves (content/gift-packs.json).
// yeni arayÃ¼z tuvali, ProfilBen `.prt`: the three parts' pictures 84, plain (no ring); in the narrow
// state two to a row (DarProfilim).
const DISC = 84;
const EMPTY = 62;
const OPTION = 64;
const RING = 3;

// The worn piece's ring, RING outside its round: a border of its own, not an outset shadow (on
// Android a shadow ring lost its round corners and showed as a square, 22 Kasım).
function WornRing({ size, color }: { size: number; color: string }) {
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: -RING,
        top: -RING,
        width: size + 2 * RING,
        height: size + 2 * RING,
        borderRadius: (size + 2 * RING) / 2,
        borderWidth: RING,
        borderColor: color,
      }}
    />
  );
}
const LOCK = 24;
const CAPSULE = 'c:krem e:klasik';
const pieceLook = (id: string) => `${CAPSULE} x:${id}`;

export function SetCard() {
  const { scheme } = useKit();
  const { colors } = useTheme();
  const narrow = useNarrow();
  const gifts = useGiftState();
  const [open, setOpen] = useState<SetRegion | null>(null);
  if (!gifts.data) return null;
  const worn = gifts.data.worn;
  const look = worn.map((id) => `x:${id}`).join(' ');
  const pieces = wornSetPieces(look);
  const balloon = setBalloonOf(look);
  // The set with the most regions worn, and how many.
  const counts = GIFT_CATALOG.sets.map((s) => ({
    set: s,
    n: SET_REGION_ORDER.filter((r) => pieces[r]?.set === s.id).length,
  }));
  const lead = counts.reduce((a, b) => (b.n > a.n ? b : a), counts[0] ?? { set: null, n: 0 });
  const filled = SET_REGION_ORDER.filter((r) => pieces[r]).length;
  const mixed = filled === SET_REGION_ORDER.length && !balloon;

  const k = SET_CARD[scheme];
  // yeni tuval ProfilBen (`.sh`, `.stag`, `.sd`, `.parts`): the small title and the balloon's tag on one
  // line, the note under them, the three parts' pictures under it; no card.
  return (
    <View style={{ marginTop: OWN_PROFILE.gap, gap: SET_CARD.gap }}>
      {/* The title on its own line, the balloon's tag under it (the owner's call, 5 Aralık: side
          by side the title broke in two and the tag touched the edge). */}
      <View style={{ alignItems: 'flex-start', gap: SPACING[2] }}>
        <T v="sectionHead" accessibilityRole="header">
          {tr.gifts.setTitle}
        </T>
        <ProgressPill
          value={balloon ? SET_REGION_ORDER.length : mixed ? SET_REGION_ORDER.length : lead.n}
          total={SET_REGION_ORDER.length}
          tone={mixed ? 'warn' : undefined}
          label={
            balloon && lead.set
              ? tr.gifts.setChipOn(lead.set.name)
              : mixed
                ? tr.gifts.setChipMixed
                : lead.set && lead.n > 0
                  ? tr.gifts.setChipCount(lead.set.name, lead.n, SET_REGION_ORDER.length)
                  : tr.gifts.setChipNone(SET_REGION_ORDER.length)
          }
        />
      </View>
      <T v="setNote" color={k.note}>
        {balloon && lead.set
          ? tr.gifts.setOn(lead.set.name)
          : mixed
            ? tr.gifts.setMixed
            : filled > 0 && lead.set
              ? tr.gifts.setMore(lead.set.name)
              : tr.gifts.setHint}
      </T>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          rowGap: SET_CARD.slotsTop,
          marginTop: SET_CARD.slotsTop - SET_CARD.gap,
        }}
      >
        {SET_REGION_ORDER.map((region) => {
          const piece = pieces[region];
          // The piece giving the balloon the person has on (owner, 21 Nov): a ring and a tick,
          // following the worn set as it changes.
          const active = !!balloon && piece?.set === balloon;
          return (
            <View key={region} style={{ width: narrow ? '50%' : '33.33%' }}>
              <Tap
                accessibilityState={{ selected: active }}
                accessibilityLabel={tr.gifts.setSlotLabel(
                  tr.gifts.setRegion[region],
                  piece?.name ?? tr.gifts.setEmpty,
                )}
                onPress={() => setOpen(region)}
                style={{ alignItems: 'center', gap: SET_CARD.slotGap }}
              >
                {/* An empty slot 62 in the worn one's place (iskelet.md â†’ 5.7). */}
                <View
                  style={{
                    width: DISC,
                    height: DISC,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <View
                    style={{
                      width: piece ? DISC : EMPTY,
                      height: piece ? DISC : EMPTY,
                      borderRadius: (piece ? DISC : EMPTY) / 2,
                      alignItems: 'center',
                      justifyContent: 'center',
                      ...(piece
                        ? null
                        : {
                            borderWidth: 2,
                            borderStyle: 'dashed',
                            borderColor: k.emptyEdge,
                            backgroundColor: k.emptyFill,
                          }),
                    }}
                  >
                    {active ? <WornRing size={DISC} color={colors.accent} /> : null}
                    {piece ? (
                      <LookAvatar look={pieceLook(piece.id)} size={DISC} />
                    ) : (
                      <CapIcon name="plus" color={k.plus} soft={1} size={SET_CARD.plus} />
                    )}
                  </View>
                  {active ? <ChosenTick /> : null}
                </View>
                <T v="setSlot" ink center>
                  {tr.gifts.setRegion[region]}
                </T>
                <T v="fine" center>
                  {piece?.name ?? tr.gifts.setEmpty}
                </T>
              </Tap>
            </View>
          );
        })}
      </View>
      <RegionSheet
        region={open}
        owned={new Set(gifts.data.owned.map((o) => o.id))}
        worn={new Set(worn)}
        onClose={() => setOpen(null)}
      />
    </View>
  );
}

// A region's set pieces, by set (Elf, Ninja, then whatever sets come); the ones not owned faded
// with a small lock on the capsule. Choosing an owned one wears it in its slot.
function RegionSheet({
  region,
  owned,
  worn,
  onClose,
}: {
  region: SetRegion | null;
  owned: ReadonlySet<string>;
  worn: ReadonlySet<string>;
  onClose: () => void;
}) {
  const { c } = useKit();
  const { colors } = useTheme();
  const equip = useEquip();
  const groups = region
    ? GIFT_CATALOG.sets
        .map((set) => ({
          set,
          items: GIFT_CATALOG.accessories.filter(
            (a) =>
              a.set === set.id &&
              // No pack gives a retired one: only whoever has it sees it.
              (!a.retired || owned.has(a.id)) &&
              a.slots.some((s) => regionOf(s) === region),
          ),
        }))
        .filter((g) => g.items.length > 0)
    : [];
  return (
    <Sheet
      visible={region !== null}
      onClose={onClose}
      title={region ? tr.gifts.setRegion[region] : undefined}
      subtitle={tr.gifts.setSheetNote}
    >
      <View style={{ gap: SPACING[4] }}>
        {groups.map(({ set, items }) => (
          <View key={set.id} style={{ gap: SPACING[2] }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: SPACING[1.5] }}>
              {set.id in SET_BALLOONS ? (
                <View style={{ width: 12, height: 12 }}>
                  <CachedSvg
                    xml={SET_BALLOONS[set.id as keyof typeof SET_BALLOONS].name.mark}
                    width={12}
                    height={12}
                  />
                </View>
              ) : null}
              <T v="fine" strong ink>
                {set.name}
              </T>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SPACING[3] }}>
              {items.map((a) => {
                const mine = owned.has(a.id);
                const on = worn.has(a.id);
                return (
                  <Tap
                    key={a.id}
                    accessibilityState={{ disabled: !mine, selected: on }}
                    accessibilityLabel={mine ? a.name : tr.gifts.setLocked(a.name)}
                    disabled={!mine || equip.isPending}
                    onPress={() => equip.mutate(a.id, { onSuccess: onClose })}
                    style={{ width: OPTION + SPACING[5], alignItems: 'center', gap: SPACING[1] }}
                  >
                    <View
                      style={{
                        width: OPTION,
                        height: OPTION,
                        borderRadius: OPTION / 2,
                      }}
                    >
                      {on ? <WornRing size={OPTION} color={colors.accent} /> : null}
                      <View style={{ opacity: mine ? 1 : LOCKED_FADE }}>
                        <LookAvatar look={pieceLook(a.id)} size={OPTION} />
                      </View>
                      {on ? <ChosenTick /> : null}
                      {!mine ? (
                        <View
                          style={{
                            position: 'absolute',
                            right: -2,
                            bottom: -2,
                            width: LOCK,
                            height: LOCK,
                            borderRadius: LOCK / 2,
                            backgroundColor: c.ink,
                            alignItems: 'center',
                            justifyContent: 'center',
                            boxShadow: `0 0 0 2px ${c.sheetBase}`,
                          }}
                        >
                          <CapIcon name="lock" color={c.sheetBase} size={ICON.sm} />
                        </View>
                      ) : null}
                    </View>
                    {/* The gems right under the capsule, the name under them: every piece's
                        gems on one line, however many lines its name takes. */}
                    <TierGems tier={GIFT_TIERS[3]} />
                    <T v="fine" center>
                      {a.name}
                    </T>
                  </Tap>
                );
              })}
            </View>
          </View>
        ))}
        {equip.isError ? (
          <T v="fine" color={c.warn}>
            {errorMessage(equip.error)}
          </T>
        ) : null}
      </View>
    </Sheet>
  );
}
const LOCKED_FADE = 0.4;

// The chosen one's small tick at the picture's top right, on the ring's colour (the checkbox's
// tick: KIT.size.checkTick in a KIT.size.checkBox disc).
function ChosenTick() {
  const { c } = useKit();
  const { colors } = useTheme();
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 0,
        right: 0,
        width: KIT.size.checkBox,
        height: KIT.size.checkBox,
        borderRadius: KIT.size.checkBox / 2,
        backgroundColor: colors.accent,
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: `0 0 0 2px ${c.sheetBase}`,
      }}
    >
      <AppIcon name="checkmark" size={KIT.size.checkTick} color={c.onMarkOn} />
    </View>
  );
}
