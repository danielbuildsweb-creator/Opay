import type {IncomingMessage, ServerResponse} from 'node:http';

type ServerlessRequest = IncomingMessage & {
  query?: Record<string, string | string[] | undefined>;
};

type ServerlessResponse = ServerResponse & {
  status?: (code: number) => ServerlessResponse;
  send?: (body: Buffer | string) => void;
};

const logoImageCache = new Map<
  string,
  {buffer: Buffer; contentType: string; expiresAtMs: number}
>();

function getQueryParam(req: ServerlessRequest, key: string): string {
  const val = req.query?.[key];
  if (typeof val === 'string') return val;
  if (Array.isArray(val) && typeof val[0] === 'string') return val[0];
  if (req.url) {
    try {
      return new URL(req.url, 'http://localhost').searchParams.get(key) ?? '';
    } catch {
      return '';
    }
  }
  return '';
}

function endStatus(res: ServerlessResponse, code: number) {
  if (typeof res.status === 'function') {
    res.status(code).end();
    return;
  }
  res.statusCode = code;
  res.end();
}

export default async function handler(
  req: ServerlessRequest,
  res: ServerlessResponse
) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    endStatus(res, 405);
    return;
  }

  const rawUrl = getQueryParam(req, 'url').trim();
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    endStatus(res, 400);
    return;
  }

  if (
    parsed.protocol !== 'https:' ||
    parsed.hostname !== 'nigerianbanks.xyz' ||
    !parsed.pathname.startsWith('/logo/')
  ) {
    endStatus(res, 403);
    return;
  }

  const sendBuffer = (buf: Buffer) => {
    if (typeof res.status === 'function') {
      const statusRes = res.status(200);
      if (typeof statusRes.send === 'function') {
        statusRes.send(buf);
        return;
      }
    }
    res.statusCode = 200;
    res.end(buf);
  };

  const cacheKey = parsed.toString();
  const cached = logoImageCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAtMs) {
    res.setHeader('Content-Type', cached.contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    sendBuffer(cached.buffer);
    return;
  }

  try {
    const upstream = await fetch(cacheKey, {
      signal: AbortSignal.timeout(5000),
    });
    if (!upstream.ok) {
      endStatus(res, upstream.status);
      return;
    }
    const contentType = upstream.headers.get('content-type') || 'image/png';
    if (!contentType.startsWith('image/')) {
      endStatus(res, 415);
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
    sendBuffer(buffer);
  } catch {
    endStatus(res, 502);
  }
}
