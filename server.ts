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

  app.get('/api/monnify/banks', async (_req, res) => {
    const result = await monnifyClient.getBanks();
    res.status(result.status).json({
      ok: result.ok,
      source: result.source ?? 'catalog',
      banks: result.data ?? [],
    });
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

    const result = await monnifyClient.validateBankAccount(
      accountNumber,
      bankCode
    );

    if (!result.ok || !result.data) {
      res.status(result.status).json({
        ok: false,
        code: result.code ?? 'VALIDATION_FAILED',
        error: result.error ?? 'Account validation failed.',
      });
      return;
    }

    res.status(200).json({
      ok: true,
      data: {
        accountName: result.data.accountName,
        accountNumber: result.data.accountNumber,
        bankCode: result.data.bankCode,
        bankName: result.data.bankName,
      },
    });
  };

  app.get('/api/monnify/account/validate', handleValidate);
  app.post('/api/monnify/account/validate', handleValidate);

  const httpServer = http.createServer(app);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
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
      app.use(express.static(distDir));
      app.get(/^(?!\/api\/).*/, (_req, res) => {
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
