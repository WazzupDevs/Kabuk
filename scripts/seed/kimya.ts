// content/kimya-sorular.json (docs/SPEC_V4.md §4.AI.1) → public.kimya_questions. Each question has
// four answers on four different sides; a question taken out of the file stops being asked.
import {
  isQuestionId,
  isTrait,
  TRAITS,
  type Trait,
} from '../../supabase/functions/_shared/pure/kimyaName.ts';
import { sqlLiteral } from './sql.ts';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export type SeedKimyaQuestion = { id: string; body: string; options: string[]; traits: Trait[] };

export function parseKimyaQuestions(json: unknown): SeedKimyaQuestion[] {
  if (!isRecord(json) || !isRecord(json.traits) || !Array.isArray(json.questions)) {
    throw new Error('kimya-sorular.json must have traits and questions');
  }
  const named = Object.keys(json.traits);
  if (named.join() !== TRAITS.join()) {
    throw new Error('kimya-sorular.json traits must be the code’s ten sides, in order');
  }
  const seen = new Set<string>();
  return json.questions.map((q: unknown, i: number) => {
    if (!isRecord(q)) throw new Error(`questions[${i}] must be an object`);
    const { id, text, options } = q;
    if (!isQuestionId(id)) throw new Error(`questions[${i}].id must look like q001`);
    if (seen.has(id)) throw new Error(`questions: ${id} twice`);
    seen.add(id);
    if (typeof text !== 'string' || text.trim() === '' || text.length > 200) {
      throw new Error(`${id}: text must be a short non-empty string`);
    }
    if (!Array.isArray(options) || options.length !== 4) {
      throw new Error(`${id}: four options`);
    }
    const parsed = options.map((o: unknown, j: number) => {
      if (
        !isRecord(o) ||
        typeof o.text !== 'string' ||
        o.text.trim() === '' ||
        o.text.length > 120
      ) {
        throw new Error(`${id}: option ${j} needs a short text`);
      }
      if (!isTrait(o.trait)) throw new Error(`${id}: option ${j} has an unknown trait`);
      return { text: o.text.trim(), trait: o.trait };
    });
    const traits = parsed.map((o) => o.trait);
    if (new Set(traits).size !== 4) throw new Error(`${id}: four different traits`);
    return { id, body: text.trim(), options: parsed.map((o) => o.text), traits };
  });
}

export function kimyaQuestionsSql(questions: readonly SeedKimyaQuestion[]): string {
  const rows = questions.map((q) =>
    [
      sqlLiteral(q.id),
      sqlLiteral(q.body),
      sqlLiteral(q.options),
      sqlLiteral(q.traits),
      'true',
    ].join(', '),
  );
  return [
    '-- content/kimya-sorular.json: the kimya test',
    'insert into public.kimya_questions (id, body, options, traits, is_active) values',
    `  (${rows.join('),\n  (')})`,
    'on conflict (id) do update set',
    '  body = excluded.body, options = excluded.options, traits = excluded.traits, is_active = true;',
    `update public.kimya_questions set is_active = false where id <> all (${sqlLiteral(
      questions.map((q) => q.id),
    )});`,
    '',
  ].join('\n');
}
