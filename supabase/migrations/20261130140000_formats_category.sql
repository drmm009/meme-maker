-- Meme Formats: MemeLime's own joke structures (tier list, alignment chart, iceberg…), drawn for the
-- app (src/data/memeFormats.ts). Listed right after Social Cards, as in Explore.
insert into public.categories (id, label, kind, sort, icon, color) values
  ('formats', 'Meme Formats', 'image', 15, 'Shapes', '#84cc16')
on conflict (id) do nothing;
