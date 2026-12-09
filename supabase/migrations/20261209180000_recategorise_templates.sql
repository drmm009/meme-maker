-- Files each classic template (20261209120000) in the category src/data/templateCategories.ts gives it,
-- chosen by hand: the first filing put 100 in Classics and three under Anime, which no screen lists.

update public.templates set category_id = 'reaction' where id in (
  'classic-adorable-chinese-gymnast-olympics-medal', 'classic-am-i-the-only-one-around-here', 'classic-barney-stinson-win',
  'classic-because-race-car', 'classic-blank-cereal-guy', 'classic-bronze-medal',
  'classic-charlie-day', 'classic-community-fire-pizza-meme', 'classic-disappearing',
  'classic-evil-toddler', 'classic-fernanfloo-dresses-up', 'classic-finally-a-concept-that-goes-through-the-mind',
  'classic-finally-a-worthy-opponent', 'classic-frustrated-boromir', 'classic-gordon-ramsay-idiot-sandwich',
  'classic-here-it-comes', 'classic-here-we-go-again', 'classic-heres-johnny',
  'classic-homer-bush', 'classic-hoodie-on-stage', 'classic-i-fear-no-man',
  'classic-i-know-that-feel-bro', 'classic-im-about-to-end-this-mans-whole-career', 'classic-im-tired-of-pretending-its-not',
  'classic-jack-sparrow-you-have-heard-of-me', 'classic-jack-torrance-axe-shining', 'classic-joker-you-wouldnt-get-it-11',
  'classic-mr-bean-waiting', 'classic-no-no-hes-got-a-point', 'classic-paperino-dorme',
  'classic-perfection', 'classic-see-nobody-cares', 'classic-shut-up-and-take-my-money-fry',
  'classic-snape', 'classic-so-you-have-chosen-death', 'classic-sponge-finna-commit-muder',
  'classic-turn-up-the-volume', 'classic-whisper-and-goosebumps', 'classic-you-cant-defeat-me'
);

update public.templates set category_id = 'comparison' where id in (
  'classic-for-christmas-i-want-a-dragon', 'classic-geordi-drake', 'classic-jason-momoa-henry-cavill-meme',
  'classic-missing-piece-of-the-puzzle', 'classic-naruto-handshake-meme-template', 'classic-swerving-car',
  'classic-the-cooler-daniel'
);

update public.templates set category_id = 'work' where id in (
  'classic-it-aint-much-but-its-honest-work', 'classic-lisa-simpsons-presentation', 'classic-mr-bean-copying',
  'classic-note-passing', 'classic-wolf-of-wall-street'
);

update public.templates set category_id = 'relatable' where id in (
  'classic-drowning-kid-skeleton', 'classic-first-world-problems', 'classic-hard-to-swallow-pills',
  'classic-high-five-drown'
);

update public.templates set category_id = 'classic' where id in (
  'classic-anime-boy-running', 'classic-solo-leveling-statue-worship'
);
