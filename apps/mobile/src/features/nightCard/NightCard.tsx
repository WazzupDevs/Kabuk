import type { NightSummary } from '@shared/nightCard.ts';
import { upperTr } from '@shared/trText.ts';
import type { Ref } from 'react';
import { View } from 'react-native';

import { T } from '@/aura/kit';
import { LookAvatar } from '@/components/LookAvatar';
import { Wordmark } from '@/components/Wordmark';
import { tr } from '@/i18n/tr';
import { gradientStyle } from '@/theme/gradient';
import { NIGHT_CARD as N } from '@/theme/nightCard';

// The story-sized card (9:16): the person's own capsule, tonight's games and wins, the count of new
// kankis, the venue's name only if the person turned it on, and skall.world. Nobody else's name or
// face is ever on it. Drawn still (the snapshot takes the view as it stands).
export function NightCard({
  night,
  look,
  venueName,
  width,
  ref,
}: {
  night: NightSummary;
  look: string | null;
  venueName: string | null;
  width: number;
  ref?: Ref<View>;
}) {
  const face = Math.round(width * N.faceShare);
  return (
    <View
      ref={ref}
      collapsable={false}
      accessible
      accessibilityLabel={tr.nightCard.cardLabel}
      testID="night-card"
      style={{
        width,
        height: width / N.ratio,
        borderRadius: N.radius,
        overflow: 'hidden',
        padding: N.pad,
        justifyContent: 'space-between',
        ...gradientStyle(N.ground),
      }}
    >
      <View style={{ gap: N.gap, alignItems: 'center' }}>
        <T v="eyebrow" color={N.accent} center>
          {upperTr(tr.nightCard.eyebrow)}
        </T>
        {look ? <LookAvatar look={look} size={face} still /> : null}
        {venueName ? (
          <T v="h3" color={N.ink} center fit>
            {venueName}
          </T>
        ) : null}
      </View>

      <View style={{ gap: N.rowGap }}>
        <T v="fine" color={N.quiet}>
          {tr.nightCard.gamesTitle}
        </T>
        {night.games.map((g) => (
          <View
            key={g.concept}
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: N.rowGap,
              borderBottomWidth: 1,
              borderBottomColor: N.line,
              paddingVertical: N.rowGap,
            }}
          >
            <T v="body" color={N.ink} strong fit style={{ flexShrink: 1 }}>
              {tr.nightCard.game(g.concept, g.played)}
            </T>
            {g.won > 0 ? (
              <T v="fine" color={N.won}>
                {tr.nightCard.won(g.won)}
              </T>
            ) : null}
          </View>
        ))}
        <T v="h3" color={N.ink}>
          {tr.nightCard.wins(night.wins)}
        </T>
        {night.newKanki ? (
          <T v="h3" color={N.accent}>
            {tr.nightCard.newKanki(night.newKanki)}
          </T>
        ) : null}
      </View>

      <View style={{ alignItems: 'center', gap: N.rowGap }}>
        <Wordmark height={N.wordmark} onInk />
        <T v="fine" color={N.quiet} center>
          {tr.nightCard.site}
        </T>
      </View>
    </View>
  );
}
