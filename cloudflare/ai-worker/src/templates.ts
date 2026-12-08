// What the AI is told about well-known meme templates: the joke each one makes and, in order, what
// each of its text boxes is for. Matched by the template's name (Imgflip's and MemeLime's names).
// The box order matches where the app puts the lines (src/components/editor/aiMeme.ts: its PANELS
// for the pictures it knows, else the template's own boxes from top to bottom).

export interface TemplateNote {
  about: string;
  boxes?: string[];
}

const note = (about: string, ...boxes: string[]): TemplateNote => (boxes.length ? { about, boxes } : { about });

// Keys are names in lower case with only letters and digits (see `key`).
const NOTES: Record<string, TemplateNote> = {
  drakehotlinebling: note('Drake turns away from one thing in disgust, then points happily at another.', 'the thing rejected', 'the thing preferred'),
  drakeblank: note('Drake turns away from one thing in disgust, then points happily at another.', 'the thing rejected', 'the thing preferred'),
  drakeposting: note('Drake turns away from one thing in disgust, then points happily at another.', 'the thing rejected', 'the thing preferred'),
  drake: note('Drake turns away from one thing in disgust, then points happily at another.', 'the thing rejected', 'the thing preferred'),
  twobuttons: note('A sweating man cannot choose between two buttons that both tempt him.', 'button one, a choice', 'button two, a conflicting choice', 'the person stuck choosing (often "me")'),
  distractedboyfriend: note('A man walking with his girlfriend turns to stare at another woman; the girlfriend glares.', 'the tempting new thing (woman in red)', 'the person tempted (the boyfriend, often "me")', 'what they should stay loyal to (the girlfriend)'),
  expandingbrain: note('Four ideas, each "smarter" than the last, as a brain glows brighter; the joke is the last one is the most absurd.', 'a normal idea', 'a cleverer idea', 'a galaxy-brain idea', 'the most absurd idea, presented as genius'),
  grusplan: note('Gru presents a plan on four boards; on the fourth he realises the plan has a flaw, and the third and fourth boards say the same thing.', 'step one of the plan', 'step two', 'the step that backfires', 'the same backfiring step again, Gru realising'),
  leftexit12offramp: note('A car swerves off the highway at the last second to take the exit.', 'the sensible straight-ahead option', 'the tempting exit', 'who swerves (often "me")'),
  epichandshake: note('Two very different people clasp hands over something they agree on.', 'the first group', 'the second, different group', 'the one thing they have in common'),
  isthisapigeon: note('A man points at a butterfly and confidently misnames it.', 'the confused person', 'the thing they misidentify', 'the wrong question, as "Is this a ...?"'),
  isthisbutterfly: note('A man points at a butterfly and confidently misnames it.', 'the confused person', 'the thing they misidentify', 'the wrong question, as "Is this a ...?"'),
  berniesandersonceagainasking: note('Bernie Sanders: "I am once again asking for..." something, pleading.', 'who is asking', 'what they keep asking for'),
  bernieiamonceagainaskingforyoursupport: note('Bernie Sanders: "I am once again asking for..." something, pleading.', 'who is asking', 'what they keep asking for'),
  unodraw25cards: note('Someone would rather draw 25 cards than do one simple thing.', 'the simple thing to do, as "Do X or draw 25"', 'the person holding a huge hand of cards'),
  alwayshasbeen: note('An astronaut realises something; another, holding a gun behind him, says it always has been.', 'the realisation, as "Wait, it\'s all X?"', '"Always has been"'),
  anakinpadme4panel: note('Anakin says a plan, Padme hopefully asks "for the right reasons, right?", Anakin stays silent.', 'Anakin\'s plan', 'Padme hopefully checking it is for good reasons', 'Padme realising it isn\'t'),
  disastergirl: note('A girl smiles knowingly at the camera while a house burns behind her.', 'the disaster', 'the person who caused it, looking pleased'),
  runningawayballoon: note('A man reaching for a balloon is held back by someone else.', 'the person', 'the thing they want (the balloon)', 'what pulls them back', 'the person again', 'the thing they want'),
  sadpabloescobar: note('Pablo Escobar waiting alone and bored in three panels.', 'what you\'re waiting for', 'still waiting', 'giving up'),
  waitingskeleton: note('A skeleton on a bench, waited so long it died.', 'the thing being waited for', 'still waiting'),
  tradeoffer: note('A man proposes a lopsided trade; "Trade offer", "i receive:" and "you receive:" are already in the picture.', 'what I receive (something great)', 'what you receive (something worthless or funny)'),
  womanyellingatcat: note('A woman yells and points; a confused cat at a dinner table looks back.', 'the angry accusation', 'the cat\'s unbothered reply'),
  changemymind: note('A man at a table with a sign stating an opinion and daring people to change his mind.', 'the hot take on the sign', 'Change my mind'),
  yallgotanymoreofthat: note('A desperate man asks for more of something he craves.', 'Y\'all got any more of', 'the thing craved'),
  batmanslappingrobin: note('Robin starts saying something and Batman slaps him mid-sentence.', 'what Robin starts saying', 'Batman\'s correction'),
  onedoesnotsimply: note('Boromir: "One does not simply..." do something hard.', 'One does not simply', 'the hard thing'),
  mockingspongebob: note('Repeating something back in a mocking, alternating-case voice.', 'what someone said, plainly', 'the same words in mOcKiNg CaSe'),
  squidwardwindow: note('Squidward watches others having fun outside his window.', 'what others are enjoying', 'me watching from inside'),
  ancientaliens: note('The ancient aliens guy explains everything with aliens.', 'a mystery', 'Aliens (or a silly explanation)'),
  motherignoringkiddrowninginapool: note('A mother happily pays attention to one kid while ignoring another drowning; a skeleton sits at the bottom.', 'the mother (who ignores)', 'the new favourite', 'the one being ignored', 'the long-forgotten one (skeleton)'),
  buffdogevscheems: note('A muscular past version (Buff Doge) next to a weak present one (Cheems).', 'a short name for the strong past version (like "Students in 2005")', 'the impressive thing it did', 'a short name for the weak present version (like "Students now")', 'the pathetic thing it does'),
  theyrethesamepicture: note('Pam from The Office says two pictures that look different are the same.', 'picture one', 'picture two', 'They\'re the same picture'),
  tuxedowinniethepooh: note('Plain Pooh, then fancy Pooh in a tuxedo saying the same thing posher.', 'the plain way', 'the posh way of saying the same'),
  thisisfine: note('A dog sits calmly in a burning room: "This is fine".', 'the situation going wrong', 'This is fine'),
  hidethepainharold: note('An older man smiles through visible pain.', 'the painful situation', 'smiling anyway'),
  rollsafethinkaboutit: note('A man taps his head with a "clever" but terrible idea.', 'the problem', 'the bad clever solution'),
  monkeypuppet: note('A puppet monkey glances away awkwardly.', 'the awkward moment', 'looking away'),
  spidermanpointingatspiderman: note('Two identical Spider-Men point at each other.', 'one thing', 'the same thing pointing back'),
  evilkermit: note('Kermit talks to a hooded dark-side Kermit tempting him.', 'me', 'my bad side, tempting me'),
  clownapplyingmakeup: note('A man puts on clown make-up step by step, getting more foolish.', 'the first foolish step', 'the next', 'the next', 'full clown'),
  boardroommeetingsuggestion: note('In a meeting, the one sensible suggestion gets the person thrown out of the window.', 'the boss\'s question', 'a bad idea', 'another bad idea', 'the sensible idea (thrown out)'),
  panikkalmpanik: note('Panic, then calm, then panic again as things turn.', 'the scary thing (Panik)', 'the relief (Kalm)', 'the twist (Panik)'),
  scoobydoomaskreveal: note('Fred pulls the mask off a villain to reveal who it really was.', 'the villain', 'Let\'s see who you really are', 'pulling the mask', 'who it really was'),
  surprisedpikachu: note('Pikachu acts shocked at an obvious result.', 'doing something obviously risky', 'the obvious result', 'being shocked'),
  futuramafry: note('Fry squints suspiciously: "Not sure if... or...".', 'Not sure if', 'or'),
  thescrolloftruth: note('Someone reads a scroll with an uncomfortable truth and throws it away.', 'the unwelcome truth', 'throwing it away'),
  twopaths: note('A fork in the road between two choices.', 'choice one', 'choice two', 'the one choosing'),
  gusfringwearenotthesame: note('Gus Fring calmly says how he differs: "We are not the same."', 'what you do', 'what I do', 'We are not the same'),
  bellcurve: note('Low-IQ and high-IQ people agree; the average person overthinks.', 'the simple view (low IQ)', 'the overthinking view (average)', 'the simple view again (genius)'),
  spidermantriple: note('Three Spider-Men point at each other.', 'one', 'two', 'three'),
  threeheadeddragon: note('A dragon with two fierce heads and one silly head.', 'fierce head one', 'fierce head two', 'the silly head', 'what they are all part of'),
  inhalingseagull: note('A seagull winds up and finally screams.', 'starting to say it', 'building up', 'building more', 'the scream'),
  badluckbrian: note('An unlucky teenager: something normal, then the bad-luck twist.', 'something normal', 'the bad-luck twist'),
  successkid: note('A toddler fists a handful of sand in triumph.', 'the setup', 'the small win'),
  thisiswhereidputmytrophyifihadone: note('A man points at an empty shelf.', 'what I didn\'t win', 'This is where I\'d put my trophy'),
  pawnstarsbesticando: note('The pawn shop man offers a lowball price.', 'what someone offers', 'Best I can do'),
  leonardodicapriocheers: note('Leonardo DiCaprio raises a glass.', 'cheers to', 'the thing worth toasting'),
  starwarsyoda: note('Yoda speaks in inverted order.', 'the setup', 'Yoda\'s backwards wisdom'),
  therockdriving: note('The Rock hears something alarming from the passenger seat.', 'what the passenger says', 'The Rock\'s alarmed reaction'),
  // MemeLime's own formats.
  expectationvsreality: note('What you planned versus what actually happened.', 'the expectation', 'the reality'),
  toughchoice: note('Someone sweats between two options.', 'option one', 'option two', 'who is choosing'),
  nobodyme: note('"Nobody:" then "Me:" doing something odd unprompted.', 'Nobody:', 'Absolutely no one:', 'Me at a time:', 'the odd thing I do'),
  tierlist: note('A tier list ranking things from S (best) at the top to the worst at the bottom.', 'S tier, the best', 'A tier', 'B tier', 'C tier', 'D tier, the worst'),
  starterpack: note('A title and the items everyone of a type has.', 'the starter pack title', 'item', 'item', 'item', 'item', 'one more item'),
  // The animal photos (src/data/animalTemplates.ts).
  judgingcat: note('A grey cat with orange eyes silently judges you.', 'what I am doing or claiming', 'who is judging, or their silent verdict'),
  laughinglion: note('A lion throws its head back as if roaring with laughter.', 'the claim or promise nobody believes', 'the truth that makes it laughable'),
  shockedcat: note('A cat stares wide-eyed, frozen in shock.', 'the normal thing I did or checked', 'the shocking thing I found'),
  gossipcows: note('Two cows lean in like neighbours sharing gossip.', 'what the first cow whispers', 'the second cow\'s reply, or who already knows'),
  donewithtodaydog: note('A dog lies flat on the floor, completely worn out.', 'how tired or done I am', 'the reason, which is far too early or too small'),
  angryowl: note('An owl glares with a furious, disappointed stare.', 'who is glaring (a parent, teacher, boss)', 'the small thing that made them angry'),
  whomesquirrel: note('A squirrel holds its paws to its chest, pretending to be innocent.', 'the question or accusation', 'the innocent act of someone clearly guilty'),
  peekingkitten: note('A kitten peeks over a blanket, hiding and checking if it is safe.', 'what I am nervously checking', 'the thing I am hiding from'),
  blanketpug: note('A pug sits wrapped in a blanket with a gloomy face, refusing to face the world.', 'the small inconvenience (cold, Monday, an outing)', 'me, overreacting in a blanket'),
  happiestdog: note('A golden dog beams with pure joy.', 'the situation', 'the small good news that makes me this happy'),
  studynightdog: note('A dog in glasses has fallen asleep.', 'the ambitious plan to study or work', 'how soon I fell asleep'),
  suspiciousmonkey: note('A monkey looks at you sideways, not believing a word.', 'the claim that sounds too good', 'the catch, or the doubt'),
  snootycamel: note('A camel holds its nose high, feeling superior.', 'me acting superior', 'the tiny achievement behind it'),
  unimpressedgorilla: note('A gorilla looks on, stern and not impressed at all.', 'the achievement I am proud of', 'the unimpressed reply'),
  fivemoreminutescat: note('A cat sleeps with a paw by its face, refusing to get up.', 'what should wake me up', 'my excuse to keep sleeping'),
  sorrypuppy: note('A puppy looks up with big guilty eyes.', 'the apology', 'how bad the thing actually was'),
  nottalkingtoyoucat: note('A cat has turned its face away, sulking.', 'what they say ("I\'m fine")', 'how they really behave'),
  excusemegoat: note('A goat stops and stares, as if it cannot believe what it heard.', 'the outrageous thing someone said or charged', 'the offended reply'),
  sadpug: note('A pug stares into the dark, heartbroken.', 'the hopeful moment', 'the small heartbreak that followed'),
  halfasleepowl: note('An owl sits with its eyes barely open, awake only in theory.', 'where I am supposed to be paying attention', 'the state I am really in'),
};

const key = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

// What the AI knows about a template by its name, or nothing for one it isn't told about.
export function templateNote(name: string): TemplateNote | null {
  return NOTES[key(name)] ?? null;
}
