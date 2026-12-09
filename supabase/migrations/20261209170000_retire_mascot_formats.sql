-- The 23 mascot formats (the lime, orange, lemon and grape cartoons, 20261207120000_seed_mascot_formats.sql)
-- are taken off the app, 2026-12-09. Retired rather than deleted: they stop listing (only published
-- templates are readable), their pictures stay on the CDN for memes already made from them, and
-- setting status back to 'published' would bring them back. Same as src/data/memeFormats.ts.
update public.templates set status = 'retired'
  where id in (
    'format-nah-yeah', 'format-looking-back', 'format-galaxy-brain', 'format-exit-ramp',
    'format-we-agree', 'format-is-this-a', 'format-trade-offer', 'format-smiling-through-it',
    'format-side-eye', 'format-facepalm', 'format-shocked', 'format-thinking',
    'format-disappointed', 'format-strong-weak', 'format-bell-curve', 'format-panic-calm',
    'format-the-plan', 'format-right-right', 'format-gussa-stare', 'format-rona-aa-gaya',
    'format-ye-kya', 'format-kya', 'format-sharmaana'
  );
