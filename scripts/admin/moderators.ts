import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '../../supabase/functions/_shared/pure/database.ts';

// `pnpm admin:moderator` (docs/SPEC_V4.md §4.AF): who moderates in the app. Only this command writes
// public.moderators; the app never does.
//   list               the moderators
//   add <userId>       makes an account a moderator
//   remove <userId>    takes it back (its earlier actions stay in moderation_actions)

export type ModeratorCommand =
  { kind: 'list' } | { kind: 'add'; userId: string } | { kind: 'remove'; userId: string };

export const MODERATOR_USAGE = [
  'pnpm admin:moderator list',
  'pnpm admin:moderator add <userId>',
  'pnpm admin:moderator remove <userId>',
].join('\n');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseModeratorCommand(args: readonly string[]): ModeratorCommand | null {
  const [verb, arg, ...rest] = args;
  if (rest.length > 0) return null;
  if (verb === 'list' && arg === undefined) return { kind: 'list' };
  if ((verb === 'add' || verb === 'remove') && arg !== undefined && UUID.test(arg)) {
    return { kind: verb, userId: arg.toLowerCase() };
  }
  return null;
}

export async function runModeratorCommand(
  admin: SupabaseClient<Database>,
  command: ModeratorCommand,
): Promise<string> {
  if (command.kind === 'add') {
    const { error } = await admin
      .from('moderators')
      .upsert({ user_id: command.userId }, { onConflict: 'user_id', ignoreDuplicates: true });
    if (error) throw error;
    return `Moderator: ${command.userId}`;
  }
  if (command.kind === 'remove') {
    const { data, error } = await admin
      .from('moderators')
      .delete()
      .eq('user_id', command.userId)
      .select('user_id');
    if (error) throw error;
    return data.length === 0
      ? `Not a moderator: ${command.userId}`
      : `No longer a moderator: ${command.userId}`;
  }
  const { data, error } = await admin
    .from('moderators')
    .select('user_id, created_at')
    .order('created_at', { ascending: true });
  if (error) throw error;
  if (data.length === 0) return 'No moderators';
  return data.map((m) => `${m.user_id}  since ${m.created_at.slice(0, 10)}`).join('\n');
}
