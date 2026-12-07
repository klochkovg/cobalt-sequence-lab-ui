// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDemoServer } from '../demo.js';

const INDEX_HTML = '<!DOCTYPE html><title>demo</title>';

describe('demo server', () => {
  let tmp;
  let server;
  let origin;

  beforeAll(async () => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cobalt-demo-'));
    const dist = path.join(tmp, 'dist');
    fs.mkdirSync(path.join(dist, 'assets'), { recursive: true });
    fs.writeFileSync(path.join(dist, 'index.html'), INDEX_HTML);
    fs.writeFileSync(path.join(dist, 'assets', 'app-abc.js'), 'console.log(1);');
    fs.writeFileSync(path.join(dist, 'favicon.svg'), '<svg/>');
    fs.writeFileSync(path.join(tmp, 'secret.txt'), 'secret');
    server = createDemoServer({ distDir: dist });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    origin = `http://127.0.0.1:${server.address().port}`;
  });

  afterAll(() => {
    server.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('serves the mock API under /api', async () => {
    const health = await fetch(`${origin}/api/health`);
    expect(health.status).toBe(200);
    expect(await health.json()).toEqual({ status: 'ok' });

    const version = await fetch(`${origin}/api`);
    expect((await version.json()).version).toBeTruthy();

    expect((await fetch(`${origin}/api/nope`)).status).toBe(404);
  });

  it('serves index.html for / and for page routes', async () => {
    for (const p of ['/', '/runs/abc', '/pipelines/x/1']) {
      const res = await fetch(origin + p);
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toMatch(/text\/html/);
      expect(await res.text()).toBe(INDEX_HTML);
    }
  });

  it('serves built files with their content type', async () => {
    const js = await fetch(`${origin}/assets/app-abc.js`);
    expect(js.headers.get('content-type')).toMatch(/javascript/);
    expect(js.headers.get('cache-control')).toMatch(/immutable/);
    expect(await js.text()).toBe('console.log(1);');

    const svg = await fetch(`${origin}/favicon.svg`);
    expect(svg.headers.get('content-type')).toBe('image/svg+xml');
  });

  it('never serves files outside dist', async () => {
    for (const p of ['/../secret.txt', '/%2e%2e/secret.txt', '/assets/..%2f..%2fsecret.txt']) {
      const res = await fetch(origin + p);
      expect(await res.text()).toBe(INDEX_HTML);
    }
  });

  it('rejects non-GET requests outside /api', async () => {
    expect((await fetch(`${origin}/runs`, { method: 'POST' })).status).toBe(405);
  });
});
