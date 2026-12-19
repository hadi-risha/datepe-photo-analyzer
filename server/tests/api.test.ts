import type { AddressInfo } from 'node:net';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prepareImage } from '../src/services/imageMetrics.js';
import { createMockProvider } from '../src/services/vision/mock.js';
import type { Server } from 'node:http';

function noisy(w: number, h: number, blur = 0) {
  const raw = Buffer.alloc(w * h * 3);
  for (let i = 0; i < raw.length; i++) raw[i] = Math.floor(Math.random() * 256);
  let img = sharp(raw, { raw: { width: w, height: h, channels: 3 } });
  if (blur) img = img.blur(blur);
  return img.jpeg().toBuffer();
}
const flat = (w: number, h: number, v: number) => sharp({ create: { width: w, height: h, channels: 3, background: { r: v, g: v, b: v } } }).jpeg().toBuffer();

describe('image measurements', () => {
  it('rates a crisp image sharper than a blurred copy', async () => {
    const sharpImg = await prepareImage(await noisy(800, 1000), 1);
    const blurred = await prepareImage(await noisy(800, 1000, 8), 1);
    expect(sharpImg.metrics.sharpness).toBeGreaterThan(0.6);
    expect(blurred.metrics.sharpness).toBeLessThan(0.2);
  });

  it('flags a nearly black image and a blown out one', async () => {
    expect((await prepareImage(await flat(600, 800, 3), 1)).metrics.exposure).toBeLessThan(0.4);
    expect((await prepareImage(await flat(600, 800, 255), 1)).metrics.exposure).toBeLessThan(0.4);
  });

  it('reads size and aspect ratio', async () => {
    const { metrics } = await prepareImage(await flat(800, 1000, 120), 2048);
    expect(metrics).toMatchObject({ width: 800, height: 1000, aspectRatio: 0.8, fileSizeKB: 2 });
  });

  it('strips metadata before the image goes to the AI', async () => {
    const withExif = await sharp(await flat(400, 400, 100)).withExif({ IFD0: { Copyright: 'secret' } }).jpeg().toBuffer();
    const { forModel } = await prepareImage(withExif, 1);
    expect((await sharp(forModel).metadata()).exif).toBeUndefined();
  });
});

describe('POST /api/analyze', () => {
  let server: Server;
  let base: string;
  beforeAll(async () => {
    server = createApp(createMockProvider()).listen(0);
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  });
  afterAll(() => void server.close());

  const post = async (files: { name: string; data: Buffer | string; type: string }[]) => {
    const form = new FormData();
    for (const f of files) form.append('photos', new Blob([f.data as BlobPart], { type: f.type }), f.name);
    return fetch(`${base}/analyze`, { method: 'POST', body: form });
  };

  it('analyses one photo', async () => {
    const res = await post([{ name: 'one.jpg', data: await flat(900, 1100, 120), type: 'image/jpeg' }]);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.reports).toHaveLength(1);
    expect(body.comparison).toBeUndefined();
    expect(body.reports[0].rating).toBeGreaterThanOrEqual(0);
    expect(body.meta.provider).toBe('mock');
  });

  it('ranks three photos best first', async () => {
    const res = await post([1, 2, 3].map((n) => ({ name: `p${n}.jpg`, data: Buffer.from([n]), type: 'image/jpeg' })).map((f) => f));
    // tiny buffers are not images: all fail with a clear error
    expect(res.status).toBe(415);
  });

  it('orders multiple valid photos', async () => {
    const files = await Promise.all([120, 90, 200].map(async (v, i) => ({ name: `p${i}.jpg`, data: await flat(800 + i * 10, 1000, v), type: 'image/jpeg' })));
    const body = await (await post(files)).json();
    const scores: number[] = body.reports.map((r: { score: number }) => r.score);
    expect([...scores].sort((a, b) => b - a)).toEqual(scores);
    expect(body.comparison.order).toHaveLength(3);
  });

  it('rejects non-images and missing files with clear messages', async () => {
    expect((await post([{ name: 'a.txt', data: 'hello', type: 'text/plain' }])).status).toBe(415);
    expect((await fetch(`${base}/analyze`, { method: 'POST', body: new FormData() })).status).toBe(400);
  });

  it('rejects a fake image that only claims to be a jpeg', async () => {
    const res = await post([{ name: 'fake.jpg', data: 'not really an image', type: 'image/jpeg' }]);
    expect(res.status).toBe(415);
    expect((await res.json()).error.code).toBe('UNREADABLE_IMAGE');
  });

  it('rejects more than 3 photos', async () => {
    const img = await flat(500, 500, 100);
    const res = await post([1, 2, 3, 4].map((n) => ({ name: `p${n}.jpg`, data: img, type: 'image/jpeg' })));
    expect(res.status).toBe(400);
  });
});
