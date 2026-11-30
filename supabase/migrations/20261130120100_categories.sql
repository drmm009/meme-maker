-- The catalog's starting categories, from Explore's chips (src/data/exploreCategories.js) plus the
-- kinds of clips the video library groups by. Explore's All, Trending, Popular, Video Memes and My
-- Favorites are views the app works out itself, not categories a template belongs to.
insert into public.categories (id, label, kind, sort, icon, color) values
  ('social', 'Social Cards', 'social', 10, 'Share2', '#38bdf8'),
  ('reaction', 'Reactions', null, 20, 'Smile', '#a855f7'),
  ('work', 'Work & Office', null, 30, 'Briefcase', '#f59e0b'),
  ('relatable', 'Relationships', null, 40, 'Heart', '#ec4899'),
  ('classic', 'Classics', null, 50, 'Drama', '#eab308'),
  ('comparison', 'Comparison & VS', 'image', 60, 'LayoutGrid', '#6366f1'),
  ('desi', 'Bollywood Culture', null, 70, 'Sparkles', '#10b981'),
  ('animals', 'Animals', null, 80, 'PawPrint', '#84cc16'),
  ('funny', 'Funny', null, 90, 'Laugh', '#f97316'),
  ('anime', 'Anime', null, 100, 'Sparkles', '#f43f5e'),
  ('green-screen', 'Green Screen', 'video', 110, 'Clapperboard', '#22c55e')
on conflict (id) do nothing;
