import { create } from 'zustand';

// The app's short notice over every screen ("Şikayetin alındı", a failed edit): one at a time, a
// new one replaces it. Drawn once by AppToast (components/AppToast.tsx) in the signed-in layout,
// the only part that reads this store (cizim-butcesi). In the place of Android's own alert
// (the owner's call, 5 Aralık).
type ToastState = { id: number; title: string; tone: 'ok' | 'error' } | null;

const useToastStore = create<{ toast: ToastState }>(() => ({ toast: null }));

let next = 0;

export function showToast(title: string, tone: 'ok' | 'error' = 'ok'): void {
  next += 1;
  useToastStore.setState({ toast: { id: next, title, tone } });
}

export function useAppToast(): ToastState {
  return useToastStore((s) => s.toast);
}
