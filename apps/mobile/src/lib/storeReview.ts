// Play's own rating sheet, opened inside the app (expo-store-review). Play decides whether it
// really shows (it has its own quota per person) and tells the app nothing either way, so no
// screen may wait for it or promise it. Asked only at a moment the owner chose; nothing calls
// this yet.
export async function askForReview(): Promise<void> {
  try {
    // Read here, not at the top: a build without the native side throws as the module loads.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const review = require('expo-store-review') as typeof import('expo-store-review');
    if (!(await review.isAvailableAsync()) || !(await review.hasAction())) return;
    await review.requestReview();
  } catch {
    // No Play on the phone, or the sheet failed: nothing to show.
  }
}
