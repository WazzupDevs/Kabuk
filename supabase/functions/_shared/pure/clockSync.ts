// A clock shared by phones that never talk to each other (deneme özelliği `phone_to_phone`,
// docs/decisions/deneme-ozellikleri.md): each one asks the server's time a few times and keeps how
// far its own clock is from it. A question that came back sooner says it better, because the answer
// was written somewhere between the sending and the return.

export type ClockSample = {
  // The phone's clock when the question left and when the answer came, and the server's in it (ms).
  sentAt: number;
  serverAt: number;
  receivedAt: number;
};

// `offset`: what is added to the phone's clock to get the server's. `margin`: the offset is at most
// this far from the truth, whichever way the trip was slower.
export type ClockFit = { offset: number; margin: number; at: number };

// A fit older than this gives way to a newer one even if that came slower: a phone's clock drifts.
export const FIT_LIFE_MS = 60_000;

export function sampleFit(s: ClockSample): ClockFit | null {
  const trip = s.receivedAt - s.sentAt;
  // The phone's clock was set back in between, or a value is missing: nothing to learn from it.
  if (!Number.isFinite(trip) || !Number.isFinite(s.serverAt) || trip < 0) return null;
  return {
    offset: s.serverAt - (s.sentAt + s.receivedAt) / 2,
    margin: trip / 2,
    at: s.receivedAt,
  };
}

export function betterFit(kept: ClockFit | null, next: ClockFit | null): ClockFit | null {
  if (!next) return kept;
  if (!kept || next.at - kept.at > FIT_LIFE_MS || next.at < kept.at) return next;
  // The phone's clock was set while the page was open: the two can no longer both be right.
  if (Math.abs(next.offset - kept.offset) > next.margin + kept.margin) return next;
  return next.margin <= kept.margin ? next : kept;
}

export function readServerTime(answer: unknown): number | null {
  if (typeof answer !== 'object' || answer === null || !('now' in answer)) return null;
  return typeof answer.now === 'number' && Number.isFinite(answer.now) ? answer.now : null;
}
