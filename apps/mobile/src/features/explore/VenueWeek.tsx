import { GAME_NAMES } from '@shared/brand.ts';
import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';

import { T, Tag } from '@/aura/kit';
import { tr } from '@/i18n/tr';
import { useFeature } from '@/lib/features';
import { supabase } from '@/lib/supabase';
import { SPACING } from '@/theme/tokens';
import { VENUE_DETAIL } from '@/theme/venueDetail';

// Mekanın haftası (deneme özelliği `venue_week`; migration venue_week.sql): under the week's events
// on a venue's page, its most played games of the last 7 days as counts. Nothing while the flag is
// off, while it loads, on an error or when no game was played twice there: it never takes room
// from the page for an empty answer.
type GameKey = keyof typeof GAME_NAMES;

function isGame(concept: string): concept is GameKey {
  return concept in GAME_NAMES;
}

const TEN_MINUTES = 600_000;

export function VenueWeek({ venueId }: { venueId: string }) {
  const on = useFeature('venue_week');
  const week = useQuery({
    queryKey: ['venueWeek', venueId],
    enabled: on,
    staleTime: TEN_MINUTES,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('venue_week_games', {
        target_venue_id: venueId,
      });
      if (error) throw error;
      return data.flatMap((row) =>
        isGame(row.concept) ? [{ game: row.concept, plays: row.plays }] : [],
      );
    },
  });
  const games = week.data ?? [];
  if (!on || games.length === 0) return null;
  return (
    <View testID="venue-week" style={{ marginTop: VENUE_DETAIL.eventsTop, gap: SPACING[3] }}>
      <T v="venueSection" accessibilityRole="header">
        {tr.explore.weekGames}
      </T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SPACING[2] }}>
        {games.map(({ game, plays }, i) => (
          <Tag
            key={game}
            tone={i === 0 ? 'purple' : 'glassy'}
            label={tr.explore.weekGame(GAME_NAMES[game], plays)}
          />
        ))}
      </View>
    </View>
  );
}
