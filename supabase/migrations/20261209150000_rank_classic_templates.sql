-- Ranks the classic meme templates (20261209120000) so Explore and Home show them. They started at
-- 50 and 70, under the formats and animal photos (86 to 93) and far under the built-in favourites, and
-- shelves show only their top ten, so almost none were seen. Now the best known lead their shelves
-- (120) and the rest sit among the formats and animals (91). Trending (140 and up) stays our own picks.
update public.templates set editorial_score = 91
  where id like 'classic-%';

update public.templates set editorial_score = 120
  where id in (
    'classic-success-kid', 'classic-hard-to-swallow-pills', 'classic-galaxy-brain-3-brains',
    'classic-gordon-ramsay-idiot-sandwich', 'classic-shut-up-and-take-my-money-fry',
    'classic-it-aint-much-but-its-honest-work', 'classic-they-had-us-in-the-first-half',
    'classic-giga-chad-template', 'classic-will-smith-slapping-chris-rock', 'classic-american-chopper-argument',
    'classic-first-world-problems', 'classic-blinking-guy', 'classic-surprised-joey',
    'classic-captain-picard-facepalm', 'classic-mind-blown-template', 'classic-sweating-bullets',
    'classic-el-ristas-laughing', 'classic-khaby-lame-meme', 'classic-marie-kondo-spark-joy',
    'classic-crying-cat', 'classic-grumpy-cat-table', 'classic-loading-cat', 'classic-doge-bonk',
    'classic-michael-scott-facepalm', 'classic-jim-halpert-explains', 'classic-the-office-handshake',
    'classic-big-book-small-book', 'classic-crying-wojak-vs-chad', 'classic-reverse-kalm-panik',
    'classic-red-pill-blue-pill', 'classic-couple-in-bed', 'classic-me-explaining-to-my-mom',
    'classic-naruto-handshake-meme-template', 'classic-anime-boy-running', 'classic-two-paths'
  );
