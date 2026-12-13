import { tr } from '@/i18n/tr';

// A report's reason and kind in the queue's words; an unknown one as itself or "Diğer".
export function reasonLabel(reason: string): string {
  const reasons: Record<string, string> = tr.safety.reasons;
  return reasons[reason] ?? reason;
}

export function targetLabel(targetType: string): string {
  return tr.moderation.targets[targetType] ?? tr.moderation.targetOther;
}

export const QUEUE_KEY = ['moderation', 'queue'] as const;
