import type {IncomingMessage, ServerResponse} from 'node:http';
import {createPaystackClient} from '../src/server/paystackService.ts';

type ServerlessRequest = IncomingMessage & {
  query?: Record<string, string | string[] | undefined>;
};

type ServerlessResponse = ServerResponse & {
  status?: (code: number) => ServerlessResponse;
  json?: (body: unknown) => void;
};

const paystackClient = createPaystackClient();

function sendJson(res: ServerlessResponse, statusCode: number, payload: unknown) {
  res.setHeader('Cache-Control', 'no-store');
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    const statusRes = res.status(statusCode);
    if (typeof statusRes.json === 'function') {
      statusRes.json(payload);
      return;
    }
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

export default async function handler(
  req: ServerlessRequest,
  res: ServerlessResponse
) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    sendJson(res, 405, {
      ok: false,
      code: 'METHOD_NOT_ALLOWED',
      error: `Method ${req.method ?? 'UNKNOWN'} not allowed. Use GET.`,
    });
    return;
  }

  try {
    const result = await paystackClient.getBanks();
    sendJson(res, result.status, {
      ok: result.ok,
      ...(result.source ? {source: result.source} : {}),
      banks: result.data ?? [],
      ...(result.opayBankCode ? {opayBankCode: result.opayBankCode} : {}),
      ...(result.opayBankName ? {opayBankName: result.opayBankName} : {}),
      ...(result.code ? {code: result.code} : {}),
      ...(result.error ? {error: result.error} : {}),
    });
  } catch (err) {
    console.error('[Vercel /api/banks unexpected error]', err);
    sendJson(res, 500, {
      ok: false,
      code: 'INTERNAL_SERVER_ERROR',
      error: err instanceof Error ? err.message : 'Unexpected server error loading banks.',
      banks: [],
    });
  }
}
