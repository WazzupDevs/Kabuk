import { describe, expect, it } from 'vitest';

import { sql } from './local.ts';

// G-01 (20270102090000_function_default_privileges.sql): a new function in public, created as the
// migrations' role with no grant of its own, cannot be called by the client's roles; service_role
// still can. The function is made and dropped inside one transaction that is rolled back.
describe('function default privileges', () => {
  it('leaves a new public function closed to anon and authenticated', async () => {
    const rolledBack = new Error('rollback');
    let seen: Record<string, boolean> = {};
    await sql
      .begin(async (tx) => {
        await tx`set local role postgres`;
        await tx`create function public.g01_probe() returns int language sql as 'select 1'`;
        const [row] = await tx<{ anon: boolean; authed: boolean; service: boolean }[]>`
          select
            has_function_privilege('anon', 'public.g01_probe()', 'execute') as anon,
            has_function_privilege('authenticated', 'public.g01_probe()', 'execute') as authed,
            has_function_privilege('service_role', 'public.g01_probe()', 'execute') as service`;
        seen = { ...row };
        throw rolledBack;
      })
      .catch((e: unknown) => {
        if (e !== rolledBack) throw e;
      });
    expect(seen).toEqual({ anon: false, authed: false, service: true });
  });
});
