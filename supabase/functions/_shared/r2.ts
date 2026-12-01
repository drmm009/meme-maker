// The private backup bucket (Cloudflare R2, memelime-studio) through its S3 API, signed with the R2
// access key that only the Edge Functions hold (secrets R2_ACCOUNT_ID, R2_ACCESS_KEY_ID,
// R2_SECRET_ACCESS_KEY; set in the Supabase dashboard, never in the app).
import { AwsClient } from 'npm:aws4fetch@1.0.20';
import { keyPath, parseList } from './studio.ts';

export interface Bucket {
  client: AwsClient;
  base: string;
}

export function studioBucket(): Bucket | null {
  const account = Deno.env.get('R2_ACCOUNT_ID');
  const accessKeyId = Deno.env.get('R2_ACCESS_KEY_ID');
  const secretAccessKey = Deno.env.get('R2_SECRET_ACCESS_KEY');
  const name = Deno.env.get('R2_STUDIO_BUCKET') || 'memelime-studio';
  if (!account || !accessKeyId || !secretAccessKey) return null;
  return {
    client: new AwsClient({ accessKeyId, secretAccessKey, service: 's3', region: 'auto' }),
    base: `https://${account}.r2.cloudflarestorage.com/${name}`,
  };
}

export async function putObject(b: Bucket, key: string, body: ArrayBuffer): Promise<void> {
  const res = await b.client.fetch(`${b.base}/${keyPath(key)}`, {
    method: 'PUT',
    body,
    headers: { 'content-type': 'application/octet-stream' },
  });
  if (!res.ok) throw new Error(`R2 put ${res.status}`);
}

export async function deleteObject(b: Bucket, key: string): Promise<void> {
  const res = await b.client.fetch(`${b.base}/${keyPath(key)}`, { method: 'DELETE' });
  if (!res.ok && res.status !== 404) throw new Error(`R2 delete ${res.status}`);
}

// A link that downloads one file for the next `seconds`, without the key.
export async function signedGet(b: Bucket, key: string, seconds = 600): Promise<string> {
  const url = new URL(`${b.base}/${keyPath(key)}`);
  url.searchParams.set('X-Amz-Expires', String(seconds));
  const signed = await b.client.sign(url.toString(), { method: 'GET', aws: { signQuery: true } });
  return signed.url;
}

// Every key under a prefix (one person's folder).
export async function listKeys(b: Bucket, prefix: string): Promise<string[]> {
  const keys: string[] = [];
  let token: string | null = null;
  do {
    const url = new URL(b.base);
    url.searchParams.set('list-type', '2');
    url.searchParams.set('prefix', prefix);
    if (token) url.searchParams.set('continuation-token', token);
    const res = await b.client.fetch(url.toString());
    if (!res.ok) throw new Error(`R2 list ${res.status}`);
    const page = parseList(await res.text());
    keys.push(...page.keys);
    token = page.next;
  } while (token);
  return keys;
}
