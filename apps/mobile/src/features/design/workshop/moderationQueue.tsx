import { View } from 'react-native';

import { Btn, Glass, Li, RowList, T, Tag, type TagTone, useKit } from '@/aura/kit';
import { tr } from '@/i18n/tr';
import { KIT } from '@/theme/auraKit';

// Atölye draft `moderationQueue` (the owner's call, 10 Aralık; docs/SPEC_V4.md §4.AF): the
// moderator's report queue. A puts each report on a card of its own with its evidence and its
// actions under it; B lists the reports in short rows and opens one below them, its actions
// stacked, Ban apart. Sample reports from tr.ts, nothing reads the server. Rule 4: a report is
// named by its reason, kind and time; no account, profile, check-in, venue or reporter shows.

export type ModerationQueueLook = 'cards' | 'detail';

type Sample = {
  key: 'post' | 'chat' | 'profile';
  tone: TagTone;
  canHide: boolean;
  canRemovePhoto: boolean;
};

const SAMPLES: Sample[] = [
  { key: 'post', tone: 'pink', canHide: true, canRemovePhoto: false },
  { key: 'chat', tone: 'amber', canHide: true, canRemovePhoto: false },
  { key: 'profile', tone: 'purple', canHide: false, canRemovePhoto: true },
];

const noop = () => {};

export function ModerationQueueDraft({
  look,
  width,
}: {
  look: ModerationQueueLook;
  width: number;
}) {
  const { c } = useKit();
  const t = tr.design.workshop.moderationQueue;
  return (
    <View style={{ alignSelf: 'stretch', maxWidth: width, gap: KIT.size.rowGap }}>
      <T v="title">{t.screenTitle}</T>
      <T v="fine" color={c.muted}>
        {t.count(SAMPLES.length)}
      </T>
      {look === 'cards' ? <Cards /> : <ListAndDetail />}
      <T v="fine" color={c.muted}>
        {look === 'cards' ? t.noteA : t.noteB}
      </T>
    </View>
  );
}

function Head({ sample }: { sample: Sample }) {
  const { c } = useKit();
  const s = tr.design.workshop.moderationQueue.samples[sample.key];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: KIT.size.liGap }}>
      <Tag label={s.reason} tone={sample.tone} fit />
      <View style={{ flex: 1 }}>
        <T v="fine" color={c.muted}>
          {s.kind} · {s.time}
        </T>
      </View>
    </View>
  );
}

function Evidence({ sample }: { sample: Sample }) {
  const s = tr.design.workshop.moderationQueue.samples[sample.key];
  return <T v="body">{s.evidence}</T>;
}

// A: one card a report, the actions as small buttons in a row under the evidence.
function Cards() {
  const t = tr.design.workshop.moderationQueue;
  return (
    <View style={{ gap: KIT.size.rowGap }}>
      {SAMPLES.map((sample) => (
        <Glass key={sample.key} sm pad="pad">
          <View style={{ gap: KIT.size.liGap }}>
            <Head sample={sample} />
            <Evidence sample={sample} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: KIT.size.liGap }}>
              {sample.canHide ? <Btn sm label={t.hide} onPress={noop} /> : null}
              {sample.canRemovePhoto ? <Btn sm label={t.removePhoto} onPress={noop} /> : null}
              <Btn sm variant="danger" label={t.ban} onPress={noop} />
              <Btn sm variant="glassy" label={t.dismiss} onPress={noop} />
            </View>
          </View>
        </Glass>
      ))}
    </View>
  );
}

// B: short rows; the first is open under the list, its actions one under the other.
function ListAndDetail() {
  const { c } = useKit();
  const t = tr.design.workshop.moderationQueue;
  const open = SAMPLES[0];
  return (
    <View style={{ gap: KIT.size.rowGap }}>
      <RowList>
        {SAMPLES.map((sample) => {
          const s = t.samples[sample.key];
          return (
            <Li key={sample.key} onPress={noop}>
              <View style={{ flex: 1 }}>
                <T v="settingsRow" ink>
                  {s.reason}
                </T>
                <T v="fine" color={c.muted}>
                  {s.kind} · {s.time}
                </T>
              </View>
            </Li>
          );
        })}
      </RowList>
      {open ? (
        <Glass sm pad="pad">
          <View style={{ gap: KIT.size.liGap }}>
            <Head sample={open} />
            <Evidence sample={open} />
            {open.canHide ? <Btn block label={t.hide} onPress={noop} /> : null}
            {open.canRemovePhoto ? <Btn block label={t.removePhoto} onPress={noop} /> : null}
            <Btn block variant="glassy" label={t.dismiss} onPress={noop} />
            <Btn block variant="ghost" label={t.ban} onPress={noop} />
          </View>
        </Glass>
      ) : null}
    </View>
  );
}
