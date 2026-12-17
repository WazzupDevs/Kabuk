import { describe, expect, it } from 'vitest';

import { sql } from './local.ts';

// Every single-column foreign key in public has a full index that starts with its column
// (20261211090000_canli_oncesi_indeksler.sql): a delete on the referenced side never scans the
// whole referencing table.
describe('foreign key indexes', () => {
  it('leaves no foreign key without an index', async () => {
    const rows = await sql<{ fk: string }[]>`
      select t.relname || '.' || a.attname as fk
      from pg_constraint c
      join pg_class t on t.oid = c.conrelid
      join pg_namespace n on n.oid = t.relnamespace
      join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
      where c.contype = 'f' and n.nspname = 'public' and array_length(c.conkey, 1) = 1
        and not exists (
          select 1 from pg_index i
          where i.indrelid = c.conrelid and i.indkey[0] = c.conkey[1] and i.indpred is null
        )
      order by 1`;
    expect(rows.map((r) => r.fk)).toEqual([]);
  });
});

// No two indexes in public cover the same columns the same way (Supabase advisor "Duplicate
// Index"; 20270118090000_security_advisor.sql dropped the one friend_presses had).
describe('duplicate indexes', () => {
  it('leaves no index that repeats another', async () => {
    const rows = await sql<{ dup: string }[]>`
      select string_agg(i.indexrelid::regclass::text, ', ' order by i.indexrelid::regclass::text) as dup
      from pg_index i
      join pg_class t on t.oid = i.indrelid
      join pg_namespace n on n.oid = t.relnamespace
      where n.nspname = 'public'
      group by i.indrelid, i.indkey::text, i.indclass::text, i.indcollation::text,
        coalesce(pg_get_expr(i.indexprs, i.indrelid), ''),
        coalesce(pg_get_expr(i.indpred, i.indrelid), '')
      having count(*) > 1
      order by 1`;
    expect(rows.map((r) => r.dup)).toEqual([]);
  });
});

// Every view in public runs as the caller (Supabase advisor "Security Definer View"; a read the
// caller may not make directly goes through a private security definer function).
describe('views', () => {
  it('runs every public view as the caller', async () => {
    const rows = await sql<{ name: string }[]>`
      select c.relname as name
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'v'
        and not coalesce('security_invoker=true' = any (c.reloptions), false)
      order by 1`;
    expect(rows.map((r) => r.name)).toEqual([]);
  });
});
