import { create } from 'zustand';

// Gece Kartı (deneme özelliği `night_card`, docs/SPEC_V4.md §4.AH): the night just ended, offered
// once after the person leaves the venue. Kept out of the screens' state (CLAUDE.md → Çizim
// bütçesi): only the card's host reads it.
export type NightOffer = {
  // The check-in's start: the night's games are the ones finished since.
  startedAt: string;
  // Shown on the card only if the person turns it on.
  venueName: string | null;
};

type NightState = { offer: NightOffer | null };

export const useNightStore = create<NightState>(() => ({ offer: null }));

export function offerNightCard(offer: NightOffer): void {
  useNightStore.setState({ offer });
}

export function closeNightCard(): void {
  useNightStore.setState({ offer: null });
}
