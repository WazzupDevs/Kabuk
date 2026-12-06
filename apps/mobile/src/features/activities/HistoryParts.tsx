import { Av } from '@/aura/kit';
import { LookAvatar } from '@/components/LookAvatar';
import { HistoryIcon } from '@/features/activities/HistoryIcon';
import type { HistoryConcept } from '@/i18n/tr';
import { KIT } from '@/theme/auraKit';
import { FLAT } from '@/theme/flatLists';

// The play history's pictures: a game's picture (the list's row, the game's page) and a person's
// face at the table (the game's page).

// A person at the table (GecmisMasa `.kav`), as they sat there (the owner's call, 6 Aralık; rule 4):
// an anonymous seat's capsule as drawn at the table, a profiled person's photo; without either
// (a record from before, a hidden photo), the name's first letter.
export function HistoryFace({
  name,
  look,
  photoUrl,
}: {
  name: string;
  look: string | null;
  photoUrl: string | null;
}) {
  if (look)
    return (
      <Av size="md" name={name}>
        <LookAvatar look={look} size={KIT.size.av.md} />
      </Av>
    );
  return <Av size="md" name={name} photoUrl={photoUrl} />;
}

// The game's icon (Gecmis `.th`: 52, 14 round; the page's 56): every game and the chat in one icon
// language (the owner's call, 6 Aralık; HistoryIcon).
export function Thumb({
  concept,
  side = FLAT.thumb.side,
  radius = FLAT.thumb.radius,
}: {
  concept: HistoryConcept;
  side?: number;
  radius?: number;
}) {
  return <HistoryIcon concept={concept} side={side} radius={radius} />;
}
