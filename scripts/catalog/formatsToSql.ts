// Writes the SQL that puts MemeLime's own meme formats (src/data/memeFormats.ts), or with `animals` the
// CC0 animal photos (src/data/animalTemplates.ts), into the catalog as published templates, so the database and the app's built-in list say the same thing. Their
// pictures are paths on our own storage (public/ on memelime.com until the CDN takes over).
//
//   node scripts/catalog/formatsToSql.ts > supabase/migrations/<timestamp>_seed_formats.sql
//   node scripts/catalog/formatsToSql.ts animals > supabase/migrations/<timestamp>_seed_animals.sql
//
// Running it again after the formats change and pushing the new file updates the rows in place.
import { ANIMAL_TEMPLATES, type AnimalTemplate } from '../../src/data/animalTemplates.ts';
import { MEME_FORMATS, type MemeFormat } from '../../src/data/memeFormats.ts';

const animals = process.argv[2] === 'animals';
const templates: (MemeFormat | AnimalTemplate)[] = animals ? ANIMAL_TEMPLATES : MEME_FORMATS;

const sql = (v: unknown): string => {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'number') return String(v);
  return `'${String(v).replace(/'/g, "''")}'`;
};
const json = (v: unknown): string => `${sql(JSON.stringify(v))}::jsonb`;
const textArray = (list: string[]): string => `array[${list.map(sql).join(', ')}]::text[]`;
// './images/formats/x.svg' -> 'images/formats/x.svg'
const path = (url: string | undefined): string | null => (url ? url.replace(/^\.\//, '') : null);

const rows = templates.map((f) => {
  const options = 'aspectRatio' in f ? { aspectRatio: f.aspectRatio, canvasBgColor: f.canvasBgColor, tag: f.tag } : { tag: f.tag };
  return `  (${[
    sql(f.id),
    `'image'`,
    sql(f.name),
    sql(f.category),
    textArray(f.tags),
    sql(path(f.imageUrl)),
    sql(path(f.imageUrl)),
    sql(path('previewUrl' in f ? f.previewUrl : undefined)),
    sql(f.width),
    sql(f.height),
    json(f.defaultCaptions),
    json(options),
    sql(f.source),
    sql(f.license),
    sql('attribution' in f ? f.attribution : null),
    sql('sourceUrl' in f ? f.sourceUrl : null),
    `'published'`,
    sql(f.trendingScore),
  ].join(', ')})`;
});

process.stdout.write(`-- ${animals ? 'CC0 animal photos' : "MemeLime's own meme formats"} as published catalog templates. Generated from
-- src/data/${animals ? 'animalTemplates' : 'memeFormats'}.ts by scripts/catalog/formatsToSql.ts; don't edit by hand.
insert into public.templates
  (id, kind, name, category_id, tags, media_path, thumb_path, preview_path, width, height,
   default_captions, options, source, license, attribution, source_url, status, editorial_score)
values
${rows.join(',\n')}
on conflict (id) do update set
  kind = excluded.kind, name = excluded.name, category_id = excluded.category_id, tags = excluded.tags,
  media_path = excluded.media_path, thumb_path = excluded.thumb_path, preview_path = excluded.preview_path,
  width = excluded.width, height = excluded.height, default_captions = excluded.default_captions,
  options = excluded.options, source = excluded.source, license = excluded.license,
  attribution = excluded.attribution, source_url = excluded.source_url,
  status = excluded.status, editorial_score = excluded.editorial_score;
`);
