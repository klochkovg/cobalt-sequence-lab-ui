// Demo server: the built UI (dist/) and the mock API on one origin, for a hosted demo without the
// Python backend (e.g. a Render web service, see render.yaml).
//
//   npm run build-only && npm run demo        # http://localhost:8080
//   PORT=9000 npm run demo                    # another port (Render sets PORT)
//
// /api and /api/... go to the mock (configured by the same MOCK_* variables as `npm run mock`);
// any other GET serves a file from dist/, or dist/index.html for the app's own page routes.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { API_PREFIX, VERSION, createHandler, optionsFromEnv } from './server.js';

const DEFAULT_DIST_DIR = fileURLToPath(new URL('../dist', import.meta.url));

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.json': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
};

/** The file under distDir a URL path names, or null when it is outside distDir or not a file. */
function staticFile(distDir, urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  const file = path.resolve(distDir, '.' + path.posix.normalize('/' + decoded));
  if (file !== distDir && !file.startsWith(distDir + path.sep)) return null;
  try {
    return fs.statSync(file).isFile() ? file : null;
  } catch {
    return null;
  }
}

function sendFile(req, res, file, cacheControl) {
  res.writeHead(200, {
    'Content-Type': CONTENT_TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
    'Content-Length': fs.statSync(file).size,
    'Cache-Control': cacheControl,
  });
  if (req.method === 'HEAD') res.end();
  else fs.createReadStream(file).pipe(res);
}

/**
 * Create the demo server (not yet listening).
 * @param {{ distDir?: string, log?: boolean } & object} [options] `distDir`: the built UI
 *   (default ../dist); the rest goes to createHandler.
 */
export function createDemoServer({ distDir = DEFAULT_DIST_DIR, ...apiOptions } = {}) {
  const root = path.resolve(distDir);
  const indexHtml = path.join(root, 'index.html');
  const api = createHandler(apiOptions);

  return http.createServer((req, res) => {
    const urlPath = new URL(req.url ?? '/', 'http://localhost').pathname;
    if (urlPath === API_PREFIX || urlPath.startsWith(API_PREFIX + '/')) return api(req, res);

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      req.resume();
      res.writeHead(405, { Allow: 'GET, HEAD' });
      return res.end();
    }
    const file = staticFile(root, urlPath);
    if (file && file !== indexHtml) {
      // Vite puts content hashes in the names of everything under /assets.
      const immutable = urlPath.startsWith('/assets/');
      return sendFile(req, res, file, immutable ? 'public, max-age=31536000, immutable' : 'no-cache');
    }
    // A page route of the app (createWebHistory): the app itself decides what to show.
    sendFile(req, res, indexHtml, 'no-cache');
  });
}

function main() {
  if (!fs.existsSync(path.join(DEFAULT_DIST_DIR, 'index.html'))) {
    console.error(`No built UI in ${DEFAULT_DIST_DIR}: run \`npm run build-only\` first.`);
    process.exit(1);
  }
  const port = Number(process.env.PORT ?? 8080);
  const host = process.env.HOST ?? '0.0.0.0';
  const server = createDemoServer({ ...optionsFromEnv(), log: true });
  server.listen(port, host, () => {
    console.log(`Cobalt demo (UI + mock API ${VERSION}) listening on http://${host}:${port}`);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
