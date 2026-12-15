import type { NightSummary } from '@shared/nightCard.ts';
import { ImageFormat, makeImageFromView } from '@shopify/react-native-skia';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { Btn, Switch, T } from '@/aura/kit';
import { Sheet } from '@/components/Sheet';
import { useOwnLook } from '@/features/profile/useOwnLook';
import { tr } from '@/i18n/tr';
import { useFeature } from '@/lib/features';
import { FEEL_ERROR } from '@/lib/hapticMoments';
import { Tap } from '@/motion/Tap';
import { KIT } from '@/theme/auraKit';
import { NIGHT_CARD } from '@/theme/nightCard';

import { NightCard } from './NightCard';
import { readNight } from './readNight';
import { canShareNight, shareNightPng } from './share';
import { closeNightCard, type NightOffer, useNightStore } from './store';

type Shown = { offer: NightOffer; night: NightSummary };

// Gece Kartı's sheet (deneme özelliği `night_card`, docs/SPEC_V4.md §4.AJ), under the tabs: after
// "Mekandan ayrıl" the night is read from the person's own rows; a night with no finished game
// offers nothing. The venue's name is off until the person turns it on. "Paylaş" only where the
// build has the share module (share.ts).
export function NightCardHost() {
  const on = useFeature('night_card');
  const offer = useNightStore((s) => s.offer);
  const night = useQuery({
    queryKey: ['nightCard', offer?.startedAt] as const,
    enabled: on && offer !== null,
    staleTime: Infinity,
    gcTime: 0,
    retry: 1,
    queryFn: () => (offer ? readNight(offer.startedAt) : null),
  });
  // What the sheet shows, kept while it slides away after closing.
  const [shown, setShown] = useState<Shown | null>(null);
  if (offer && night.data && shown?.offer !== offer) setShown({ offer, night: night.data });
  // Nothing played tonight, or not readable: no card.
  const nothing = offer !== null && (night.data === null || night.isError);
  useEffect(() => {
    if (nothing) closeNightCard();
  }, [nothing]);
  if (!on || !shown) return null;
  return <NightSheet shown={shown} visible={offer === shown.offer} />;
}

function NightSheet({ shown, visible }: { shown: Shown; visible: boolean }) {
  const { width } = useWindowDimensions();
  const look = useOwnLook();
  const [withVenue, setWithVenue] = useState(false);
  const card = useRef<View>(null);
  const cardWidth = Math.round(width * NIGHT_CARD.widthShare);
  const venueName = withVenue ? shown.offer.venueName : null;

  const share = useMutation({
    meta: FEEL_ERROR,
    mutationFn: async () => {
      const image = await makeImageFromView(card);
      if (!image) throw new Error('snapshot_failed');
      await shareNightPng(image.encodeToBytes(ImageFormat.PNG), tr.nightCard.title);
    },
  });

  return (
    <Sheet
      visible={visible}
      onClose={closeNightCard}
      title={tr.nightCard.title}
      footer={
        <View style={{ gap: KIT.size.rowGap }}>
          {share.isError ? (
            <T v="fine" color={KIT.danger} accessibilityLiveRegion="polite">
              {tr.nightCard.shareFailed}
            </T>
          ) : null}
          {canShareNight ? (
            <Btn
              block
              icon="forward"
              testID="night-card-share"
              label={tr.nightCard.share}
              onPress={() => share.mutate()}
              loading={share.isPending}
            />
          ) : (
            <T v="fine" center>
              {tr.nightCard.noShare}
            </T>
          )}
          <Btn
            block
            variant="ghost"
            testID="night-card-close"
            label={tr.nightCard.close}
            onPress={closeNightCard}
          />
        </View>
      }
    >
      <View style={{ gap: KIT.size.sheetGap, alignItems: 'center' }}>
        <T v="fine" center>
          {tr.nightCard.note}
        </T>
        <NightCard
          ref={card}
          night={shown.night}
          look={look}
          venueName={venueName}
          width={cardWidth}
        />
        {shown.offer.venueName ? (
          <Tap
            testID="night-card-venue"
            accessibilityRole="switch"
            accessibilityLabel={tr.nightCard.venueToggle}
            accessibilityState={{ checked: withVenue }}
            feel="selection"
            sink={false}
            onPress={() => setWithVenue((v) => !v)}
            style={{
              alignSelf: 'stretch',
              flexDirection: 'row',
              alignItems: 'center',
              gap: KIT.size.rowGap,
            }}
          >
            <View style={{ flex: 1 }}>
              <T v="settingsRow">{tr.nightCard.venueToggle}</T>
              <T v="fine">{tr.nightCard.venueHint}</T>
            </View>
            <Switch on={withVenue} />
          </Tap>
        ) : null}
      </View>
    </Sheet>
  );
}
