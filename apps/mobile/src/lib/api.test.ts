import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError, callChangeSpot, callLeave, pingUpdateGate, probeConnection } from './api';

// Every Edge Function call of the app goes through `invoke` (lib/api.ts): the answer is mapped to
// ApiError, update_required switches the app to the update screen, a rejected token signs the phone
// out, and only the calls in IDEMPOTENT_CALLS are sent again after a 5xx. The native side
// (supabase client, build number, report, update gate) is replaced; the logic under test is real.
const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  getUser: vi.fn(),
  signOut: vi.fn(),
  markRequired: vi.fn(),
  report: vi.fn(),
}));

vi.mock('./supabase', () => ({
  supabase: {
    functions: { invoke: mocks.invoke },
    auth: { getUser: mocks.getUser, signOut: mocks.signOut },
  },
}));
vi.mock('./env', () => ({
  env: { supabaseUrl: 'http://127.0.0.1:54321', supabasePublishableKey: 'k' },
}));
vi.mock('./appBuild', () => ({ appBuildHeaders: { 'x-app-build': '1' } }));
vi.mock('./errorReporting', () => ({ reportFunctionFailure: mocks.report }));
vi.mock('@/lib/connection', () => ({
  isNetworkError: (e: unknown) => e instanceof Error && /failed to send a request/i.test(e.message),
}));
vi.mock('@/features/update/updateGate', () => ({
  useUpdateGate: { getState: () => ({ markRequired: mocks.markRequired }) },
}));

function httpError(status: number, body: unknown): FunctionsHttpError {
  const res = new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
  return new FunctionsHttpError(res);
}

const apiBody = (code: string, message = 'm') => ({ error: { code, message } });

beforeEach(() => {
  vi.useFakeTimers();
  mocks.getUser.mockResolvedValue({ error: null });
  mocks.signOut.mockResolvedValue({});
});
afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
  mocks.invoke.mockReset();
});

describe('invoke (through the exported calls)', () => {
  it('returns the data of a good answer and sends the build headers', async () => {
    mocks.invoke.mockResolvedValue({ data: { ok: true }, error: null });
    await expect(callLeave()).resolves.toEqual({ ok: true });
    const [fn, opts] = mocks.invoke.mock.calls[0] as [string, { body: unknown; headers: unknown }];
    expect(fn).toBe('checkin');
    expect(opts.body).toEqual({ action: 'leave' });
    expect(opts.headers).toEqual({ 'x-app-build': '1' });
  });

  it('turns an error body into an ApiError with its code and message', async () => {
    mocks.invoke.mockResolvedValue({
      data: null,
      error: httpError(409, apiBody('already_in_room', 'Zaten masadasın')),
    });
    const err: unknown = await callLeave().catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ code: 'already_in_room', message: 'Zaten masadasın' });
  });

  it('answers internal when the error body is not the API format', async () => {
    mocks.invoke.mockResolvedValue({ data: null, error: httpError(400, 'not json') });
    await expect(callLeave()).rejects.toMatchObject({ name: 'ApiError', code: 'internal' });
  });

  it('answers internal for an empty answer', async () => {
    mocks.invoke.mockResolvedValue({ data: null, error: null });
    await expect(callLeave()).rejects.toMatchObject({ code: 'internal' });
  });

  it('keeps a network failure as an ApiError(internal) and reports nothing', async () => {
    mocks.invoke.mockResolvedValue({ data: null, error: new FunctionsFetchError('offline') });
    await expect(callLeave()).rejects.toMatchObject({ code: 'internal' });
    expect(mocks.report).not.toHaveBeenCalled();
  });

  it('marks the update gate on update_required', async () => {
    mocks.invoke.mockResolvedValue({
      data: null,
      error: httpError(426, apiBody('update_required')),
    });
    await expect(callLeave()).rejects.toMatchObject({ code: 'update_required' });
    expect(mocks.markRequired).toHaveBeenCalledTimes(1);
  });
});

describe('a rejected token', () => {
  const unauthorized = () => ({ data: null, error: httpError(401, apiBody('unauthorized')) });

  it('signs the phone out locally only when the Auth server rejects the token too', async () => {
    const { AuthApiError } = await import('@supabase/supabase-js');
    mocks.invoke.mockResolvedValue(unauthorized());
    mocks.getUser.mockResolvedValue({
      error: new AuthApiError('invalid', 401, 'bad_jwt'),
    });
    await expect(callLeave()).rejects.toMatchObject({ code: 'unauthorized' });
    await vi.waitFor(() => expect(mocks.signOut).toHaveBeenCalledWith({ scope: 'local' }));
  });

  it('does not sign out when the Auth server still accepts the token', async () => {
    mocks.invoke.mockResolvedValue(unauthorized());
    await expect(callLeave()).rejects.toMatchObject({ code: 'unauthorized' });
    await vi.waitFor(() => expect(mocks.getUser).toHaveBeenCalled());
    expect(mocks.signOut).not.toHaveBeenCalled();
  });

  it('does not sign out on a network failure of the check', async () => {
    mocks.invoke.mockResolvedValue(unauthorized());
    mocks.getUser.mockRejectedValue(new Error('Network request failed'));
    await expect(callLeave()).rejects.toMatchObject({ code: 'unauthorized' });
    await vi.waitFor(() => expect(mocks.getUser).toHaveBeenCalled());
    expect(mocks.signOut).not.toHaveBeenCalled();
  });
});

describe('5xx and the retry', () => {
  it('reports a 5xx and shows it without a second send for a call that is not idempotent', async () => {
    mocks.invoke.mockResolvedValue({ data: null, error: httpError(500, apiBody('internal')) });
    const pending = callChangeSpot('s').catch((e: unknown) => e);
    await vi.runAllTimersAsync();
    expect(await pending).toMatchObject({ code: 'internal' });
    expect(mocks.invoke).toHaveBeenCalledTimes(1);
    expect(mocks.report).toHaveBeenCalledWith('checkin/change-spot', 500);
  });

  it('sends an idempotent call (ping) once more after 500 ms and returns the second answer', async () => {
    mocks.invoke
      .mockResolvedValueOnce({ data: null, error: httpError(503, apiBody('internal')) })
      .mockResolvedValueOnce({ data: { ok: true }, error: null });
    const pending = probeConnection();
    await vi.advanceTimersByTimeAsync(499);
    expect(mocks.invoke).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await expect(pending).resolves.toBe(true);
    expect(mocks.invoke).toHaveBeenCalledTimes(2);
  });

  it('retries only once: a second 5xx is shown', async () => {
    mocks.invoke.mockResolvedValue({ data: null, error: httpError(502, apiBody('internal')) });
    const pending = pingUpdateGate();
    await vi.runAllTimersAsync();
    await pending;
    expect(mocks.invoke).toHaveBeenCalledTimes(2);
  });

  it('does not retry a 4xx', async () => {
    mocks.invoke.mockResolvedValue({ data: null, error: httpError(404, apiBody('not_found')) });
    await pingUpdateGate();
    expect(mocks.invoke).toHaveBeenCalledTimes(1);
  });
});

describe('the launch checks', () => {
  it('pingUpdateGate never throws', async () => {
    mocks.invoke.mockResolvedValue({ data: null, error: new FunctionsFetchError('offline') });
    await expect(pingUpdateGate()).resolves.toBeUndefined();
  });

  it('probeConnection counts any server answer as a connection, a network failure as none', async () => {
    mocks.invoke.mockResolvedValueOnce({ data: null, error: httpError(404, apiBody('not_found')) });
    await expect(probeConnection()).resolves.toBe(true);
    mocks.invoke.mockResolvedValueOnce({ data: null, error: new FunctionsFetchError('x') });
    await expect(probeConnection()).resolves.toBe(false);
  });
});
