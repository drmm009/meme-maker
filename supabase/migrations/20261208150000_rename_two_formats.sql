-- Two mascot formats had the names of the famous templates they play on, which hid those in the app
-- (it keeps one template per name). Same as src/data/memeFormats.ts.
update public.templates set name = 'The Deal', tags = array['formats', 'classic', 'trade', 'trade offer', 'deal', 'offer']::text[]
  where id = 'format-trade-offer';
update public.templates set name = 'Genius Curve' where id = 'format-bell-curve';
