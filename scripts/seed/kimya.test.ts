// content/kimya-sorular.json (docs/SPEC_V4.md §4.AI.1): the pool parses, and the seed keeps the
// sides on the server's table.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { kimyaQuestionsSql, parseKimyaQuestions } from './kimya.ts';

const pool = JSON.parse(
  readFileSync(join(__dirname, '../../content/kimya-sorular.json'), 'utf8'),
) as { traits: Record<string, string>; questions: unknown[] };

describe('content/kimya-sorular.json', () => {
  it('has over a hundred questions of four sides each', () => {
    const questions = parseKimyaQuestions(pool);
    expect(questions.length).toBeGreaterThan(100);
    for (const q of questions) expect(new Set(q.traits).size).toBe(4);
  });

  it('refuses a question with a side twice or an unknown side', () => {
    const one = (traits: string[]) => ({
      traits: pool.traits,
      questions: [
        { id: 'q001', text: 'Soru', options: traits.map((t, i) => ({ text: `C${i}`, trait: t })) },
      ],
    });
    expect(() => parseKimyaQuestions(one(['chaos', 'chaos', 'ease', 'night']))).toThrow(
      /different/,
    );
    expect(() => parseKimyaQuestions(one(['chaos', 'gender', 'ease', 'night']))).toThrow(/unknown/);
  });

  it('writes the pool and retires a question taken out', () => {
    const sql = kimyaQuestionsSql(parseKimyaQuestions(pool).slice(0, 2));
    expect(sql).toContain('insert into public.kimya_questions');
    expect(sql).toContain("set is_active = false where id <> all (array['q001', 'q002']::text[])");
  });
});
