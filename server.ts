import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createMonnifyClient} from './src/server/monnifyService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  app.use(express.json({limit: '64kb'}));

  const monnifyClient = createMonnifyClient();

  app.get('/api/health', (_req, res) => {
    res.json({ok: true});
  });

  const resolveHostedApk = (): {
    available: boolean;
    mode: 'file' | 'url' | 'none';
    filePath?: string;
    downloadUrl?: string;
    sizeBytes?: number;
  } => {
    const candidates = [
      path.resolve(__dirname, 'public/opay.apk'),
      path.resolve(__dirname, 'public/downloads/opay.apk'),
      path.resolve(__dirname, 'dist/opay.apk'),
      path.resolve(__dirname, 'dist/downloads/opay.apk'),
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        const stat = fs.statSync(candidate);
        if (stat.isFile() && stat.size > 0) {
          return {
            available: true,
            mode: 'file',
            filePath: candidate,
            downloadUrl: '/api/android-apk/download',
            sizeBytes: stat.size,
          };
        }
      }
    }
    const envUrl = String(process.env.ANDROID_APK_URL || '').trim();
    if (envUrl && /^https?:\/\//i.test(envUrl)) {
      return {
        available: true,
        mode: 'url',
        downloadUrl: envUrl,
      };
    }
    return {available: false, mode: 'none'};
  };

  app.get('/api/android-apk/status', (_req, res) => {
    const info = resolveHostedApk();
    res.json({
      available: info.available,
      mode: info.mode,
      ...(info.downloadUrl ? {downloadUrl: info.downloadUrl} : {}),
      ...(info.sizeBytes ? {sizeBytes: info.sizeBytes} : {}),
    });
  });

  app.get('/api/android-apk/download', (_req, res) => {
    const info = resolveHostedApk();
    if (info.mode === 'file' && info.filePath) {
      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.setHeader('Content-Disposition', 'attachment; filename="OPay.apk"');
      res.sendFile(info.filePath);
      return;
    }
    if (info.mode === 'url' && info.downloadUrl) {
      res.redirect(302, info.downloadUrl);
      return;
    }
    res.status(404).json({
      ok: false,
      error: 'No standalone Android APK file is currently hosted.',
    });
  });

  const handleBanks = async (_req: express.Request, res: express.Response) => {
    const result = await monnifyClient.getBanks();
    res.setHeader('Cache-Control', 'no-store');
    res.status(result.status).json({
      ok: result.ok,
      ...(result.source ? {source: result.source} : {}),
      banks: result.data ?? [],
      ...(result.opayBankCode ? {opayBankCode: result.opayBankCode} : {}),
      ...(result.opayBankName ? {opayBankName: result.opayBankName} : {}),
      ...(result.code ? {code: result.code} : {}),
      ...(result.error ? {error: result.error} : {}),
    });
  };

  app.get('/api/banks', handleBanks);

  const logoImageCache = new Map<
    string,
    {buffer: Buffer; contentType: string; expiresAtMs: number}
  >();

  app.get('/api/bank-logo', async (req, res) => {
    const rawUrl = String(req.query?.url ?? '').trim();
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).end();
      return;
    }

    if (
      parsed.protocol !== 'https:' ||
      parsed.hostname !== 'nigerianbanks.xyz' ||
      !parsed.pathname.startsWith('/logo/')
    ) {
      res.status(403).end();
      return;
    }

    const cacheKey = parsed.toString();
    const cached = logoImageCache.get(cacheKey);
    if (cached && Date.now() < cached.expiresAtMs) {
      res.setHeader('Content-Type', cached.contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.status(200).send(cached.buffer);
      return;
    }

    try {
      const upstream = await fetch(cacheKey, {
        signal: AbortSignal.timeout(5000),
      });
      if (!upstream.ok) {
        res.status(upstream.status).end();
        return;
      }
      const contentType = upstream.headers.get('content-type') || 'image/png';
      if (!contentType.startsWith('image/')) {
        res.status(415).end();
        return;
      }
      const buffer = Buffer.from(await upstream.arrayBuffer());
      logoImageCache.set(cacheKey, {
        buffer,
        contentType,
        expiresAtMs: Date.now() + 24 * 60 * 60 * 1000,
      });
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.status(200).send(buffer);
    } catch {
      res.status(502).end();
    }
  });

  const handleValidate = async (
    req: express.Request,
    res: express.Response
  ) => {
    const accountNumber =
      req.method === 'POST'
        ? String(req.body?.accountNumber ?? '')
        : String(req.query?.accountNumber ?? '');
    const bankCode =
      req.method === 'POST'
        ? String(req.body?.bankCode ?? '')
        : String(req.query?.bankCode ?? '');
    const opayOnly =
      req.method === 'POST'
        ? req.body?.opay === true || req.body?.opayOnly === true
        : String(req.query?.opay ?? '').toLowerCase() === 'true' ||
          String(req.query?.opayOnly ?? '').toLowerCase() === 'true';

    const result = await monnifyClient.validateBankAccount(
      accountNumber,
      bankCode,
      {opayOnly: opayOnly || !bankCode.trim()}
    );

    const providerSource = result.provider ?? 'monnify';

    console.error('[/api/resolve-account]', {
      source: providerSource,
      ...(result.source ? {environment: result.source} : {}),
      ...(result.requestUrl ? {requestUrl: result.requestUrl} : {}),
      bankCode,
      accountNumber,
      monnifyHttpStatus: result.httpStatus ?? result.status,
      monnifyResponse: result.rawResponse ?? result,
    });

    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok || !result.data) {
      res.status(result.status).json({
        ok: false,
        source: providerSource,
        ...(result.source ? {environment: result.source} : {}),
        code: result.code ?? 'MONNIFY_API_ERROR',
        httpStatus: result.httpStatus ?? result.status,
        ...(result.responseMessage
          ? {responseMessage: result.responseMessage}
          : {}),
        ...(result.monnifyResponseCode
          ? {monnifyResponseCode: result.monnifyResponseCode}
          : {}),
        error: result.error ?? 'Account validation failed.',
      });
      return;
    }

    res.status(200).json({
      ok: true,
      source: providerSource,
      ...(result.source ? {environment: result.source} : {}),
      accountName: result.data.accountName,
      accountNumber: result.data.accountNumber,
      bankCode: result.data.bankCode,
      bankName: result.data.bankName,
      data: {
        accountName: result.data.accountName,
        accountNumber: result.data.accountNumber,
        bankCode: result.data.bankCode,
        bankName: result.data.bankName,
      },
    });
  };

  app.get('/api/resolve-account', handleValidate);
  app.post('/api/resolve-account', handleValidate);

  const httpServer = http.createServer(app);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    // Recover any browser still holding a stale dev-sw.js or sw.js registration
    // from earlier sessions so it never serves cached HTML/assets in dev preview.
    const cleanupSwScript = [
      "self.addEventListener('install', () => self.skipWaiting());",
      "self.addEventListener('activate', (event) => {",
      '  event.waitUntil((async () => {',
      '    try {',
      '      const keys = await caches.keys();',
      '      await Promise.all(keys.map((k) => caches.delete(k)));',
      '    } catch {}',
      '    try {',
      '      await self.registration.unregister();',
      '    } catch {}',
      '    try {',
      "      const clients = await self.clients.matchAll({type: 'window'});",
      '      for (const client of clients) {',
      '        try { client.navigate(client.url); } catch {}',
      '      }',
      '    } catch {}',
      '  })());',
      '});',
    ].join('\n');

    app.get(['/dev-sw.js', '/sw.js'], (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.status(200).send(cleanupSwScript);
    });

    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: {server: httpServer},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(
        express.static(distDir, {
          setHeaders: (res, filePath) => {
            if (
              filePath.endsWith('index.html') ||
              filePath.endsWith('sw.js') ||
              filePath.endsWith('manifest.webmanifest')
            ) {
              res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
            }
          },
        })
      );
      app.get(/^(?!\/api\/).*/, (req, res) => {
        // Never fall back missing static assets or internal auth endpoints to HTML
        if (
          req.path.startsWith('/assets/') ||
          req.path.startsWith('/__') ||
          req.path.startsWith('/_aistudio') ||
          /\.[a-zA-Z0-9]+$/.test(req.path)
        ) {
          res.status(404).end();
          return;
        }
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const port = Number(process.env.PORT || 3000);
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
