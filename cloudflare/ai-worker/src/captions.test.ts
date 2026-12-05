// @vitest-environment node
// The AI Worker's caption rules: cleaning the app's request, the model's instructions, reading its answer.
import { describe, expect, it } from 'vitest';
import { answerText, buildMessages, parseCaptions, readAsk } from './captions';

describe('readAsk', () => {
  it('keeps a request short, single-line and within limits', () => {
    expect(readAsk({ prompt: '  Exams\ntomorrow  ', templateName: 'Drake', category: 'students', count: 4 })).toEqual({
      prompt: 'Exams tomorrow',
      templateName: 'Drake',
      vibe: 'students',
      count: 4,
    });
    const odd = readAsk({ prompt: 'x'.repeat(500), category: 'evil', count: 99 });
    expect(odd.prompt).toHaveLength(200);
    expect(odd.vibe).toBe('all');
    expect(odd.count).toBe(6);
    expect(readAsk(null)).toEqual({ prompt: '', templateName: '', vibe: 'all', count: 4 });
  });
});

describe('buildMessages', () => {
  it('asks for JSON captions with the template, vibe and idea, and sets the safety rules', () => {
    const [system, user] = buildMessages(readAsk({ prompt: 'Mondays', templateName: 'Two Buttons', category: 'work', count: 3 }));
    expect(system.content).toMatch(/JSON array/);
    expect(system.content).toMatch(/Never write hate/);
    expect(user.content).toContain('Meme template: Two Buttons');
    expect(user.content).toContain('Vibe: office life');
    expect(user.content).toContain('Idea: Mondays');
    expect(user.content).toContain('Write 3 different captions.');
    expect(buildMessages(readAsk({}))[1].content).toContain('Idea: surprise me');
  });
});

describe('answerText', () => {
  it('reads both answer shapes Workers AI returns', () => {
    expect(answerText({ response: '["a"]' })).toBe('["a"]');
    expect(answerText({ choices: [{ message: { content: '["b"]' } }] })).toBe('["b"]');
    expect(answerText({ response: ['c'] })).toBe('["c"]');
    expect(answerText(null)).toBe('');
  });
});

describe('parseCaptions', () => {
  it('reads a JSON array, even with talk around it, and splits a setup from its punchline', () => {
    const answer = 'Sure! Here you go:\n["Me at 9 AM: new week, new me\\nMe at 9:05: nap", "\\"Quick call\\" for 2 hours", "\\"Monday again??\\""]';
    expect(parseCaptions(answer, 4)).toEqual(['Me at 9 AM: new week, new me\nMe at 9:05: nap', '"Quick call" for 2 hours', 'Monday again??']);
  });

  it('reads pairs, as one array of pairs or several side by side, as two-line captions', () => {
    const sideBySide = '["Studying all night", "Procrastinating all night"], \n["Reading the textbook", "Reading the summary on Wikipedia"]';
    expect(parseCaptions(sideBySide, 4)).toEqual(['Studying all night\nProcrastinating all night', 'Reading the textbook\nReading the summary on Wikipedia']);
    expect(parseCaptions('[["Chai", "Coffee"], "Just one line"]', 4)).toEqual(['Chai\nCoffee', 'Just one line']);
    const noCommas = '["Studying whole year", "Cramming whole night"]\n["Planning to study daily", " Studying one day before exam"]';
    expect(parseCaptions(noCommas, 4)).toEqual(['Studying whole year\nCramming whole night', 'Planning to study daily\nStudying one day before exam']);
  });

  it('falls back to a numbered list, and drops blanks, repeats and the extras', () => {
    const answer = '1. Exam tomorrow, syllabus untouched\n2) exam tomorrow, syllabus untouched\n- \n• Chai number four\n3. One more\n4. Too many';
    expect(parseCaptions(answer, 3)).toEqual(['Exam tomorrow, syllabus untouched', 'Chai number four', 'One more']);
  });

  it('returns nothing for an answer with no captions, and cuts very long ones', () => {
    expect(parseCaptions('I cannot help with that.', 4)).toEqual([]);
    expect(parseCaptions(JSON.stringify(['x'.repeat(400)]), 1)[0]).toHaveLength(160);
  });
});
