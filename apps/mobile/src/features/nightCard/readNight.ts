import { type NightFriend, type NightSummary, nightSummary } from '@shared/nightCard.ts';

import { supabase } from '@/lib/supabase';

// The night from the person's own rows only (RLS): their game results since the check-in began,
// and the records of tonight whose pair became friends there (my_history_friends, joined with their
// own play history). Friends that cannot be read leave the count off the card.
export async function readNight(startedAt: string): Promise<NightSummary | null> {
  const results = await supabase
    .from('game_results')
    .select('concept, won, completed_at')
    .gte('completed_at', startedAt)
    .order('completed_at', { ascending: true })
    .limit(100);
  if (results.error) throw results.error;
  if (results.data.length === 0) return null;
  return nightSummary(startedAt, results.data, await readNewFriends(startedAt));
}

async function readNewFriends(startedAt: string): Promise<NightFriend[] | null> {
  const records = await supabase.rpc('my_history_friends');
  if (records.error) return null;
  if (records.data.length === 0) return [];
  const byRecord = new Map(records.data.map((r) => [r.history_id, r.public_id]));
  const history = await supabase
    .from('play_history')
    .select('id, played_at')
    .in('id', [...byRecord.keys()])
    .gte('played_at', startedAt);
  if (history.error) return null;
  return history.data.flatMap((h) => {
    const publicId = byRecord.get(h.id);
    return publicId ? [{ played_at: h.played_at, public_id: publicId }] : [];
  });
}
