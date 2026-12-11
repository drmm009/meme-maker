// @vitest-environment node
// The AI Worker's caption rules: cleaning the app's request, the model's instructions, reading its answer.
import { describe, expect, it } from 'vitest';
import { answerText, buildMessages, dropSpeakers, linesFor, parseCaptions, readAsk } from './captions';
import { templateNote } from './templates';

describe('readAsk', () => {
  it('keeps a request short, single-line and within limits', () => {
    expect(readAsk({ prompt: '  Exams\ntomorrow  ', templateName: 'Drake', category: 'students', count: 4 })).toEqual({
      prompt: 'Exams tomorrow',
      templateName: 'Drake',
      vibe: 'students',
      about: '',
      count: 4,
      boxes: [],
    });
    const odd = readAsk({ prompt: 'x'.repeat(500), category: 'evil', count: 99 });
    expect(odd.prompt).toHaveLength(200);
    expect(odd.vibe).toBe('all');
    expect(odd.count).toBe(6);
    expect(readAsk(null)).toEqual({ prompt: '', templateName: '', vibe: 'all', count: 4, boxes: [], about: '' });
    // Text boxes: 2 to 9, each short single-line text; one alone, or too many, say nothing.
    expect(readAsk({ boxes: ['A\ntier', '', 'x'.repeat(199)] }).boxes).toEqual(['A tier', '', 'x'.repeat(120)]);
    expect(readAsk({ boxes: ['one'] }).boxes).toEqual([]);
    expect(readAsk({ boxes: Array(10).fill('a') }).boxes).toEqual([]);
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
    expect(user.content).toContain('Write 3 different captions');
    expect(buildMessages(readAsk({}))[1].content).toContain('Idea: surprise me');
  });
});

describe('the template', () => {
  it('tells the model a known meme\'s joke, and one line per text box with what each is for', () => {
    const [, user] = buildMessages(readAsk({ templateName: 'Distracted Boyfriend', boxes: ['', '', ''] }));
    expect(user.content).toContain('About this meme: A man walking with his girlfriend');
    expect(user.content).toContain('It has 3 text boxes. Every caption must be exactly 3 lines');
    expect(user.content).toContain('1. the tempting new thing (woman in red)');
    expect(user.content).toContain('3. what they should stay loyal to (the girlfriend)');
    expect(linesFor(readAsk({ boxes: ['', '', ''] }))).toBe(3);
  });

  it("uses a format's own sample text for its boxes, and says nothing of a meme it doesn't know", () => {
    const [, tier] = buildMessages(readAsk({ templateName: 'My Ranking', boxes: ['Sleeping in', 'Free food'] }));
    expect(tier.content).toContain('1. like "Sleeping in"');
    expect(tier.content).not.toContain('About this meme');
    const [, plain] = buildMessages(readAsk({ templateName: 'Some cat' }));
    expect(plain.content).not.toContain('text boxes');
    expect(templateNote("Gru's Plan")?.boxes).toHaveLength(4);
  });
});

describe("a template's own guide", () => {
  const guide = { templateName: 'Two Buttons', about: 'A man reads a note and is furious.', boxes: ['what the note says'] };

  it('is told to the model instead of our note for its name, box by box', () => {
    const [, user] = buildMessages(readAsk({ ...guide, boxes: ['what is on the note', 'what he does next'] }));
    expect(user.content).toContain('About this meme: A man reads a note and is furious.');
    expect(user.content).not.toContain('sweating');
    expect(user.content).toContain('1. what is on the note\n2. what he does next');
    expect(user.content).not.toContain('like "what is on the note"');
  });

  it('can have one box, for one line', () => {
    const ask = readAsk(guide);
    expect(linesFor(ask)).toBe(1);
    expect(buildMessages(ask)[1].content).toContain('a single line, with no "\\n", for this box: what the note says');
    expect(parseCaptions('["Your homework\\nis due today"]', 4, 1)).toEqual(['Your homework is due today']);
    expect(parseCaptions('[["Your homework", "is due today"]]', 4, 1)).toEqual(['Your homework is due today']);
    // One box with nothing said about the meme is as good as none.
    expect(readAsk({ boxes: ['x'] }).boxes).toEqual([]);
    expect(linesFor(readAsk({}))).toBe(2);
  });

  it('is kept short', () => {
    const ask = readAsk({ about: 'a'.repeat(999), boxes: ['b'.repeat(999)] });
    expect([ask.about.length, ask.boxes[0].length]).toEqual([320, 120]);
  });
});

describe('dropSpeakers', () => {
  const chopper = readAsk({
    about: 'A father and son shout at each other.',
    boxes: ["the father's first complaint", "the son's angry answer"],
  });

  it("takes off the names of who is speaking, as the meme's picture shows them", () => {
    expect(dropSpeakers('Father: Too cold\nSon: Turn it up', chopper)).toBe('Too cold\nTurn it up');
    // Wherever the model put the name, and "the" or not.
    expect(dropSpeakers('Too cold\nThe father: Not cold', chopper)).toBe('Too cold\nNot cold');
    const rock = readAsk({ about: 'The Rock asks his passenger something.', boxes: ["The Rock's question", "the passenger's answer"] });
    expect(dropSpeakers('The Rock: Where to?\nPassenger: Noida', rock)).toBe('Where to?\nNoida');
    expect(buildMessages(chopper)[1].content).toContain('Never start a line with the name of who is speaking');
  });

  it('keeps other colons', () => {
    expect(dropSpeakers('Plan: sleep early\nSon, set it to 24: now', chopper)).toBe('Plan: sleep early\nSon, set it to 24: now');
    expect(dropSpeakers('"Father: no"\nSon:', chopper)).toBe('"Father: no"\nSon:');
    // A box that asks for one, and a meme the app says nothing about.
    const receipt = readAsk({ about: 'A receipt with a total.', boxes: ['"TOTAL:" and the total'] });
    expect(dropSpeakers('TOTAL: 1 fake smile', receipt)).toBe('TOTAL: 1 fake smile');
    expect(dropSpeakers('Mom: dal again', readAsk({ templateName: 'Mom' }))).toBe('Mom: dal again');
    expect(buildMessages(readAsk({ templateName: 'Mom' }))[1].content).not.toContain('Never start a line');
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

  it('returns nothing for an answer with no captions, and cuts very long lines', () => {
    expect(parseCaptions('I cannot help with that.', 4)).toEqual([]);
    expect(parseCaptions(JSON.stringify(['x'.repeat(400)]), 1)[0]).toHaveLength(90);
  });

  it('keeps a line per box for a meme of several boxes, those that fill every box first', () => {
    const answer = JSON.stringify(['Just one line', 'Reels\nMe\nSleep', ['Chai', 'Me', 'Coffee', 'extra']]);
    expect(parseCaptions(answer, 4, 3)).toEqual(['Reels\nMe\nSleep', 'Chai\nMe\nCoffee', 'Just one line']);
  });
});
