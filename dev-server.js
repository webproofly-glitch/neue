// Local dev server that works with Vercel API routes
import { createServer } from 'http';
import { readFile, stat } from 'fs/promises';
import { join, extname } from 'path';
import { parse } from 'url';

const PORT = 3000;
const DIST_DIR = process.cwd();

const MIME_TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

// Simple API route handler - maps URL to file
async function handleApi(req, res) {
  const url = parse(req.url).pathname;
  
  // Map /api/xxx to api/xxx.js
  let filePath = join(DIST_DIR, url + '.js');
  
  // Handle dynamic routes
  if (url.includes('/api/admin/license/')) {
    const keyMatch = url.match(/\/api\/admin\/license\/([^/]+)/);
    if (keyMatch) {
      if (url.endsWith('/toggle')) {
        filePath = join(DIST_DIR, 'api/admin/license/[key]/toggle.js');
      } else {
        filePath = join(DIST_DIR, 'api/admin/license/[key].js');
      }
    }
  }

  try {
    // Read and execute the API module
    const { default: handler } = await import(filePath + '?t=' + Date.now());
    await handler(req, res);
  } catch (e) {
    console.error('API Error:', e.message);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Server error: ' + e.message }));
  }
}

async function handleStatic(req, res) {
  const url = parse(req.url);
  let filePath = join(DIST_DIR, url.pathname === '/' ? 'index.html' : url.pathname);
  
  // Try adding .html extension if not found
  try {
    await stat(filePath);
  } catch {
    try {
      await stat(filePath + '.html');
      filePath += '.html';
    } catch {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }
  }

  try {
    const content = await readFile(filePath);
    const ext = extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'text/plain' });
    res.end(content);
  } catch (e) {
    res.writeHead(500);
    res.end('Error loading file');
  }
}

const server = createServer(async (req, res) => {
  const url = parse(req.url).pathname;
  
  if (url.startsWith('/api/')) {
    await handleApi(req, res);
  } else {
    await handleStatic(req, res);
  }
});

server.listen(PORT, () => {
  console.log(`\n✅ Local server running: http://localhost:${PORT}`);
  console.log(`   - Landing: http://localhost:${PORT}/`);
  console.log(`   - Admin:   http://localhost:${PORT}/admin.html`);
  console.log(`   - Dashboard: http://localhost:${PORT}/dashboard.html\n`);
  console.log(`⚠️  Make sure you have DATABASE_URL set in your .env file!\n`);
});