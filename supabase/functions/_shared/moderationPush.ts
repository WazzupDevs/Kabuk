// A new report's phone notification to the moderators (docs/SPEC_V4.md §4.AF, §4.AB). Called after
// every call that may have written a report (a report, a block or a friend removal with a report);
// push_moderation_targets answers nobody when that call wrote nothing (a repeated, swallowed or
// unknown report) and claims the report, so it tells once. Format 2 only, no setting (the phone's "Moderasyon" channel turns it off), one
// card replaced by the next. Rule 4: it carries only how many reports are open. Sent after the
// response.
import type { Db } from './auth.ts';
import { inBackground } from './background.ts';
import { dbError } from './db.ts';
import { newReportContent } from './pure/push.ts';
import { deliverNotice } from './push.ts';

export function notifyModerators(db: Db, reporterId: string): void {
  inBackground(tellModerators(db, reporterId));
}

async function tellModerators(db: Db, reporterId: string): Promise<void> {
  const { data, error } = await db.rpc('push_moderation_targets', {
    target_reporter: reporterId,
  });
  if (error) throw dbError('push_moderation_targets', error);
  await Promise.all(
    data.map((t) =>
      deliverNotice(db, t.recipient_id, {
        preference: null,
        legacy: null,
        replace: true,
        content: () =>
          Promise.resolve({ content: newReportContent({ openCount: t.open_count }), subject: {} }),
      }),
    ),
  );
}
