import { create } from 'zustand';

// The reply being answered on a post's replies' page (docs/SPEC_V4.md §4.Y, "Yanıtla"): set by a
// reply's button, read by the field at the foot only, so the page does not draw again.
export type AnswerTarget = { id: string; name: string; text: string };

export const useAnswerTarget = create<{
  target: AnswerTarget | null;
  set: (target: AnswerTarget | null) => void;
}>((set) => ({
  target: null,
  set: (target) => set({ target }),
}));
