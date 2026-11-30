// Writes the SQL that puts MemeLime's own meme formats (src/data/memeFormats.ts) into the catalog as
// published templates, so the database and the app's built-in list say the same thing. Their
// pictures are paths on our own storage (public/ on memelime.com until the CDN takes over).
//
//   node scripts/catalog/formatsToSql.ts > supabase/migrations/<timestamp>_seed_formats.sql
//
// Running it again after the formats change and pushing the new file updates the rows in place.
import { MEME_FORMATS } from '../../src/data/memeFormats.ts';

const sql = (v: unknown): string => {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'number') return String(v);
  return `'${String(v).replace(/'/g, "''")}'`;
};
const json = (v: unknown): string => `${sql(JSON.stringify(v))}::jsonb`;
const textArray = (list: string[]): string => `array[${list.map(sql).join(', ')}]::text[]`;
// './images/formats/x.svg' -> 'images/formats/x.svg'
const path = (url: string | undefined): string | null => (url ? url.replace(/^\.\//, '') : null);

const rows = MEME_FORMATS.map((f) => {
  const options = { aspectRatio: f.aspectRatio, canvasBgColor: f.canvasBgColor, tag: f.tag };
  return `  (${[
    sql(f.id),
    `'image'`,
    sql(f.name),
    sql(f.category),
    textArray(f.tags),
    sql(path(f.imageUrl)),
    sql(path(f.imageUrl)),
    sql(path(f.previewUrl)),
    sql(f.width),
    sql(f.height),
    json(f.defaultCaptions),
    json(options),
    sql(f.source),
    sql(f.license),
    `'published'`,
    sql(f.trendingScore),
  ].join(', ')})`;
});

process.stdout.write(`-- MemeLime's own meme formats as published catalog templates. Generated from
-- src/data/memeFormats.ts by scripts/catalog/formatsToSql.ts; don't edit by hand.
insert into public.templates
  (id, kind, name, category_id, tags, media_path, thumb_path, preview_path, width, height,
   default_captions, options, source, license, status, editorial_score)
values
${rows.join(',\n')}
on conflict (id) do update set
  kind = excluded.kind, name = excluded.name, category_id = excluded.category_id, tags = excluded.tags,
  media_path = excluded.media_path, thumb_path = excluded.thumb_path, preview_path = excluded.preview_path,
  width = excluded.width, height = excluded.height, default_captions = excluded.default_captions,
  options = excluded.options, source = excluded.source, license = excluded.license,
  status = excluded.status, editorial_score = excluded.editorial_score;
`);
