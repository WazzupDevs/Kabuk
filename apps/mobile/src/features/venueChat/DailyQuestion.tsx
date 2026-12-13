import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { create } from 'zustand';

import { DAILY_QUESTION_THEMES, dailyPick, trDayNumber } from '@shared/dailyQuestion.ts';

import { Banner } from '@/components/Banner';
import { Text } from '@/components/Text';
import { tr } from '@/i18n/tr';
import { useFeature } from '@/lib/features';
import { supabase } from '@/lib/supabase';
import { useNow } from '@/lib/useNow';
import { Tap } from '@/motion';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACING } from '@/theme/tokens';

// Günün sorusu (deneme özelliği `daily_question`; @shared/dailyQuestion.ts): over the venue chat's
// composer, one question a day from the Sohbet deck, the same for everyone; "Bugünlük kapat" hides
// it on this phone until the next day. Nothing is written anywhere: a person answers by writing.

// The day it was closed on, kept on the phone (a new key name, never renamed).
const CLOSED_KEY = 'skall.dailyQuestion.closed.v1';

const useClosed = create<{ day: number | null }>(() => ({ day: null }));
void AsyncStorage.getItem(CLOSED_KEY)
  .then((raw) => {
    const day = raw === null ? NaN : Number(raw);
    if (Number.isFinite(day)) useClosed.setState({ day });
  })
  .catch(() => undefined);

function closeToday(day: number) {
  useClosed.setState({ day });
  void AsyncStorage.setItem(CLOSED_KEY, String(day)).catch(() => undefined);
}

const HOUR_MS = 3_600_000;

function useDeck(enabled: boolean) {
  return useQuery({
    queryKey: ['dailyQuestion', 'deck'],
    enabled,
    staleTime: 6 * HOUR_MS,
    gcTime: 6 * HOUR_MS,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('cards')
        .select('source_key, prompt')
        .eq('deck', 'sohbet')
        .eq('is_active', true)
        .in('theme', [...DAILY_QUESTION_THEMES]);
      if (error) throw error;
      return data.flatMap((c) => (c.prompt ? [{ key: c.source_key, prompt: c.prompt }] : []));
    },
  });
}

// The card to show, or null (the flag off, closed today, the deck not read yet): the screen passes
// the composer an `above` only when there is one, so nothing changes where the flag is off.
export function useDailyQuestion(): ReactNode {
  const on = useFeature('daily_question');
  const closedDay = useClosed((s) => s.day);
  // The day turns while the chat is open: checked hourly, and only where the flag is on.
  const day = trDayNumber(useNow(HOUR_MS, on));
  const open = on && closedDay !== day;
  const deck = useDeck(open);
  const pick = open && deck.data ? dailyPick(deck.data, day) : null;
  return pick ? <QuestionCard prompt={pick.prompt} onClose={() => closeToday(day)} /> : null;
}

function QuestionCard({ prompt, onClose }: { prompt: string; onClose: () => void }) {
  const { colors } = useTheme();
  return (
    <Banner tone="info" title={tr.venueChat.daily.title} body={prompt} testID="venue-chat-daily">
      <View style={{ alignItems: 'flex-start', marginTop: SPACING[1] }}>
        <Tap testID="venue-chat-daily-close" hitSlop={SPACING[2]} onPress={onClose}>
          <Text variant="fine" color={colors.accent}>
            {tr.venueChat.daily.close}
          </Text>
        </Tap>
      </View>
    </Banner>
  );
}
