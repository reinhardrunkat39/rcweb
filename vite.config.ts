import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

const UPLOAD_DIR = path.resolve(process.cwd(), '.qr-uploads');
const MIME_MAP: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.mp4': 'video/mp4',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.zip': 'application/zip',
};

function getLanOrigin(req: IncomingMessage): string {
  const hostHeader = req.headers.host || 'localhost:5173';
  const portMatch = hostHeader.match(/:(\d+)$/);
  const port = portMatch ? portMatch[1] : '5173';
  const nets = os.networkInterfaces();
  for (const entries of Object.values(nets)) {
    if (!entries) continue;
    for (const net of entries) {
      if (net.family === 'IPv4' && !net.internal) {
        return `http://${net.address}:${port}`;
      }
    }
  }
  return `http://${hostHeader}`;
}

function attachUploadMiddleware(middlewares: {
  use: (handler: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void;
}) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });

  middlewares.use((req, res, next) => {
    const reqUrl = req.url || '';
    const pathname = reqUrl.split('?')[0];

    if (pathname === '/api/server-info' && req.method === 'GET') {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ ok: true, lanOrigin: getLanOrigin(req) }));
      return;
    }

    if (pathname === '/api/local-upload' && req.method === 'POST') {
      const rawName = decodeURIComponent(String(req.headers['x-file-name'] || 'file'));
      const safeBase = path.basename(rawName).replace(/[^a-zA-Z0-9._-]/g, '_') || 'file';
      const id = crypto.randomBytes(6).toString('hex');
      const targetDir = path.join(UPLOAD_DIR, id);
      const targetFile = path.join(targetDir, safeBase);
      fs.mkdirSync(targetDir, { recursive: true });

      const chunks: Buffer[] = [];
      req.on('data', (chunk: Buffer) => chunks.push(chunk));
      req.on('end', () => {
        try {
          const buffer = Buffer.concat(chunks);
          fs.writeFileSync(targetFile, buffer);
          const meta = {
            name: rawName,
            type: String(req.headers['content-type'] || 'application/octet-stream'),
            size: buffer.length,
          };
          fs.writeFileSync(path.join(targetDir, '.meta.json'), JSON.stringify(meta));
          const relativePath = `/uploads/${id}/${encodeURIComponent(safeBase)}`;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              ok: true,
              relativePath,
              lanOrigin: getLanOrigin(req),
            }),
          );
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: false, error: String(err) }));
        }
      });
      req.on('error', () => {
        res.statusCode = 500;
        res.end(JSON.stringify({ ok: false }));
      });
      return;
    }

    if (pathname.startsWith('/uploads/') && req.method === 'GET') {
      const parts = pathname.replace(/^\/uploads\//, '').split('/');
      if (parts.length === 2) {
        const id = parts[0].replace(/[^a-zA-Z0-9_-]/g, '');
        const fileName = decodeURIComponent(parts[1]);
        const safeName = path.basename(fileName);
        const filePath = path.join(UPLOAD_DIR, id, safeName);
        if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
          const ext = path.extname(safeName).toLowerCase();
          let contentType = MIME_MAP[ext] || 'application/octet-stream';
          const metaPath = path.join(UPLOAD_DIR, id, '.meta.json');
          if (fs.existsSync(metaPath)) {
            try {
              const meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8')) as { type?: string };
              if (meta.type) contentType = meta.type;
            } catch {
              // ignore corrupt metadata
            }
          }
          res.setHeader('Content-Type', contentType);
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.setHeader('Content-Disposition', `inline; filename="${safeName}"`);
          fs.createReadStream(filePath).pipe(res);
          return;
        }
      }
      res.statusCode = 404;
      res.end('File not found');
      return;
    }

    next();
  });
}

function localQrUploadPlugin(): Plugin {
  return {
    name: 'local-qr-upload',
    configureServer(server) {
      attachUploadMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachUploadMiddleware(server.middlewares);
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), localQrUploadPlugin()],
  server: {
    host: true,
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
});
