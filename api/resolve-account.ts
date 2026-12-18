import type {IncomingMessage, ServerResponse} from 'node:http';
import {createMonnifyClient} from '../src/server/monnifyService.ts';

type ServerlessRequest = IncomingMessage & {
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
};

type ServerlessResponse = ServerResponse & {
  status?: (code: number) => ServerlessResponse;
  json?: (body: unknown) => void;
};

const monnifyClient = createMonnifyClient();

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

function getQueryValue(req: ServerlessRequest, key: string): string {
  const qVal = req.query?.[key];
  if (typeof qVal === 'string') return qVal;
  if (Array.isArray(qVal) && typeof qVal[0] === 'string') return qVal[0];
  if (req.url) {
    try {
      const parsed = new URL(req.url, 'http://localhost');
      return parsed.searchParams.get(key) ?? '';
    } catch {
      return '';
    }
  }
  return '';
}

async function readJsonBody(
  req: ServerlessRequest
): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    try {
      const parsed = JSON.parse(req.body) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return {};
    }
  }

  // Fallback for raw stream if body parser was not applied
  if (req.readableEnded) return {};
  try {
    const chunks: Buffer[] = [];
    for await (const chunk of req) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      if (Buffer.concat(chunks).length > 64 * 1024) break;
    }
    const text = Buffer.concat(chunks).toString('utf8').trim();
    if (!text) return {};
    const parsed = JSON.parse(text) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export default async function handler(
  req: ServerlessRequest,
  res: ServerlessResponse
) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    sendJson(res, 405, {
      ok: false,
      code: 'METHOD_NOT_ALLOWED',
      error: `Method ${req.method ?? 'UNKNOWN'} not allowed. Use GET or POST.`,
    });
    return;
  }

  try {
    let accountNumber = getQueryValue(req, 'accountNumber');
    let bankCode = getQueryValue(req, 'bankCode');
    let opayOnly =
      getQueryValue(req, 'opay').toLowerCase() === 'true' ||
      getQueryValue(req, 'opayOnly').toLowerCase() === 'true';

    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      if (typeof body.accountNumber === 'string' || typeof body.accountNumber === 'number') {
        accountNumber = String(body.accountNumber);
      }
      if (typeof body.bankCode === 'string' || typeof body.bankCode === 'number') {
        bankCode = String(body.bankCode);
      }
      if (body.opay === true || body.opayOnly === true) {
        opayOnly = true;
      }
    }

    console.log('[/api/resolve-account request]', {
      bankCode,
      accountNumber,
      opayOnly,
    });

    const result = await monnifyClient.validateBankAccount(
      accountNumber,
      bankCode,
      {opayOnly: opayOnly || !bankCode.trim()}
    );

    const providerSource = result.provider ?? 'monnify';

    console.error('[/api/resolve-account response]', {
      source: providerSource,
      ...(result.source ? {environment: result.source} : {}),
      ...(result.requestUrl ? {requestUrl: result.requestUrl} : {}),
      bankCode,
      accountNumber,
      monnifyHttpStatus: result.httpStatus ?? result.status,
      monnifyResponse: result.rawResponse ?? result,
    });

    if (!result.ok || !result.data) {
      sendJson(res, result.status, {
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

    sendJson(res, 200, {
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
  } catch (err) {
    console.error('[Vercel /api/resolve-account unexpected error]', err);
    sendJson(res, 500, {
      ok: false,
      code: 'INTERNAL_SERVER_ERROR',
      error:
        err instanceof Error
          ? err.message
          : 'Unexpected server error resolving bank account.',
    });
  }
}
