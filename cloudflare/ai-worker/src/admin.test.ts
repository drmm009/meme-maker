// @vitest-environment node
import { describe, it, expect, vi, afterEach } from 'vitest';
import worker from './index';
import { uploadTarget } from './admin';

type Env = Parameters<typeof worker.fetch>[1];

afterEach(() => vi.unstubAllGlobals());

function setup({ admin = true }: { admin?: boolean } = {}) {
  const put = vi.fn(async () => ({}));
  const env = {
    MEDIA: { put },
    SUPABASE_URL: 'https://db.example',
    SUPABASE_KEY: 'public-key',
  } as unknown as Env;
  const dbFetch = vi.fn(async (url: string, init: RequestInit) => {
    expect(url).toBe('https://db.example/rest/v1/rpc/is_admin');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer good-token');
    return new Response(JSON.stringify(admin));
  });
  vi.stubGlobal('fetch', dbFetch);
  // A plain object where a header matters: Request drops Origin in some runtimes.
  const upload = (path: string, { type = 'image/webp', size = 1000, token = 'good-token', origin = 'https://memelime.com', method = 'PUT' } = {}) => {
    const headers = new Headers({ 'content-type': type, 'content-length': String(size), ...(token && { authorization: `Bearer ${token}` }), ...(origin && { origin }) });
    return worker.fetch({ url: `https://api.memelime.com/admin/upload?path=${encodeURIComponent(path)}`, method, headers, body: null } as unknown as Request, env);
  };
  return { env, put, dbFetch, upload };
}

describe('admin upload', () => {
  it('stores an admin’s picture in the media bucket with its type', async () => {
    const { put, upload } = setup();
    const res = await upload('uploads/pic-my-meme-ab12/media.webp');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ path: 'uploads/pic-my-meme-ab12/media.webp' });
    expect(put).toHaveBeenCalledWith('uploads/pic-my-meme-ab12/media.webp', null, { httpMetadata: { contentType: 'image/webp', cacheControl: 'public, max-age=86400' } });
    expect(res.headers.get('access-control-allow-origin')).toBe('https://memelime.com');
  });

  it('refuses anyone the database says is not an admin', async () => {
    const { put, upload } = setup({ admin: false });
    expect((await upload('uploads/clip-x-ab12/media.mp4', { type: 'video/mp4' })).status).toBe(403);
    expect(put).not.toHaveBeenCalled();
  });

  it('refuses without a sign-in, without asking the database', async () => {
    const { put, dbFetch, upload } = setup();
    expect((await upload('uploads/pic-x-ab12/media.webp', { token: '' })).status).toBe(403);
    expect(dbFetch).not.toHaveBeenCalled();
    expect(put).not.toHaveBeenCalled();
  });

  it('takes only the catalog’s own files, of the right type and size, from MemeLime', async () => {
    const { put, upload } = setup();
    expect((await upload('images/classics/success-kid.webp')).status).toBe(400);
    expect((await upload('uploads/pic-x-ab12/media.exe')).status).toBe(400);
    expect((await upload('uploads/pic-x-ab12/media.webp', { type: 'video/mp4' })).status).toBe(415);
    expect((await upload('uploads/pic-x-ab12/media.webp', { size: 0 })).status).toBe(411);
    expect((await upload('uploads/clip-x-ab12/media.mp4', { type: 'video/mp4', size: 200 * 1024 * 1024 })).status).toBe(413);
    expect((await upload('uploads/pic-x-ab12/thumb.webp', { size: 3 * 1024 * 1024 })).status).toBe(413);
    expect((await upload('uploads/pic-x-ab12/media.webp', { origin: 'https://evil.example' })).status).toBe(403);
    expect((await upload('uploads/pic-x-ab12/media.webp', { method: 'POST' })).status).toBe(405);
    expect(put).not.toHaveBeenCalled();
  });

  it('answers the browser’s preflight for an upload', async () => {
    const { upload } = setup();
    const res = await upload('uploads/pic-x-ab12/media.webp', { method: 'OPTIONS' });
    expect(res.status).toBe(204);
    expect(res.headers.get('access-control-allow-methods')).toBe('PUT, OPTIONS');
    expect(res.headers.get('access-control-allow-headers')).toBe('authorization, content-type');
  });
});

describe('uploadTarget', () => {
  it('knows a template’s picture, clip and thumbnail, and nothing else', () => {
    expect(uploadTarget('uploads/clip-apun-ab12/media.mov')).toEqual({ path: 'uploads/clip-apun-ab12/media.mov', type: 'video/quicktime', maxBytes: 95 * 1024 * 1024 });
    expect(uploadTarget('uploads/clip-apun-ab12/thumb.jpg')?.maxBytes).toBe(2 * 1024 * 1024);
    expect(uploadTarget('uploads/clip-apun-ab12/thumb.mp4')).toBeNull();
    expect(uploadTarget('uploads/../media.webp')).toBeNull();
    expect(uploadTarget('uploads/Clip/media.webp')).toBeNull();
    expect(uploadTarget(null)).toBeNull();
  });
});
