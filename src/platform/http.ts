import { Capacitor, CapacitorHttp } from '@capacitor/core';

export interface PlatformHttpRequest {
  url: string;
  method?: 'GET' | 'POST';
  headers?: Record<string, string>;
  body?: unknown;
  timeoutMs?: number;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}

export interface PlatformHttpResponse {
  ok: boolean;
  status: number;
  data: unknown;
  rawText: string;
}

/**
 * 跨端 JSON HTTP 请求：
 * - 安卓/iOS 原生客户端自动走 CapacitorHttp（原生 HttpURLConnection，彻底绕开 WebView 跨域 CORS 拦截，
 *   可直连智谱 BigModel / 硅基流动 / Gemini / OpenRouter / Open Food Facts）；
 * - 普通浏览器或单测环境自动走标准 fetch。
 */
export async function platformHttpJson(
  req: PlatformHttpRequest,
): Promise<PlatformHttpResponse> {
  const method = req.method ?? 'GET';
  const timeoutMs = req.timeoutMs ?? 30_000;
  const headers: Record<string, string> = { ...(req.headers ?? {}) };

  // 仅在真正运行于原生客户端且未注入测试 mock fetch 时走 CapacitorHttp
  if (!req.fetchImpl && Capacitor.isNativePlatform()) {
    if (!headers.Accept && !headers.accept) headers.Accept = 'application/json';
    if (!headers['User-Agent'] && !headers['user-agent']) {
      headers['User-Agent'] = 'wahaw/2.0 (Android)';
    }
    // 预序列化为标准 JSON 字符串，避免 Android 原生 JSONObject 把 data:image/jpeg;base64 中的 "/" 转义成 "\/"
    const serializedData =
      req.body === undefined
        ? undefined
        : typeof req.body === 'string'
          ? req.body
          : JSON.stringify(req.body);

    const res = await CapacitorHttp.request({
      url: req.url,
      method,
      headers,
      data: serializedData,
      connectTimeout: timeoutMs,
      readTimeout: timeoutMs,
      responseType: 'json',
    });

    const rawText =
      typeof res.data === 'string'
        ? res.data
        : res.data === undefined || res.data === null
          ? ''
          : JSON.stringify(res.data);

    let data: unknown = res.data;
    if (typeof res.data === 'string' && res.data.trim()) {
      try {
        data = JSON.parse(res.data);
      } catch {
        data = res.data;
      }
    }

    return {
      ok: res.status >= 200 && res.status < 300,
      status: res.status,
      data,
      rawText,
    };
  }

  const fetchFn = req.fetchImpl ?? globalThis.fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  req.signal?.addEventListener('abort', onAbort);

  try {
    const resp = await fetchFn(req.url, {
      method,
      headers,
      signal: controller.signal,
      body: req.body !== undefined ? JSON.stringify(req.body) : undefined,
    });

    const rawText =
      typeof resp.text === 'function'
        ? await resp.text().catch(() => '')
        : '';

    let data: unknown = null;
    if (rawText.trim()) {
      try {
        data = JSON.parse(rawText);
      } catch {
        data = rawText;
      }
    } else if (typeof resp.json === 'function') {
      data = await resp.json().catch(() => null);
    }

    return {
      ok: resp.ok,
      status: resp.status,
      data,
      rawText: rawText || (data ? JSON.stringify(data) : ''),
    };
  } finally {
    clearTimeout(timer);
    req.signal?.removeEventListener('abort', onAbort);
  }
}

export async function platformHttpText(
  url: string,
  timeoutMs = 15_000,
  fetchImpl?: typeof fetch,
): Promise<{ ok: boolean; status: number; text: string }> {
  if (!fetchImpl && Capacitor.isNativePlatform()) {
    const res = await CapacitorHttp.request({
      url,
      method: 'GET',
      headers: {
        Accept: 'text/plain, text/markdown, text/html, */*',
        'User-Agent': 'wahaw/2.0 (Android)',
      },
      connectTimeout: timeoutMs,
      readTimeout: timeoutMs,
      responseType: 'text',
    });
    const text =
      typeof res.data === 'string'
        ? res.data
        : res.data == null
          ? ''
          : String(res.data);
    return {
      ok: res.status >= 200 && res.status < 300,
      status: res.status,
      text,
    };
  }

  const fetchFn = fetchImpl ?? globalThis.fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetchFn(url, {
      method: 'GET',
      signal: controller.signal,
    });
    const text = await resp.text().catch(() => '');
    return { ok: resp.ok, status: resp.status, text };
  } finally {
    clearTimeout(timer);
  }
}

export function extractApiErrorMessage(res: PlatformHttpResponse): string {
  if (res.data && typeof res.data === 'object') {
    const d = res.data as {
      error?: { message?: string; code?: string | number } | string;
      message?: string;
      msg?: string;
    };
    if (typeof d.error === 'string' && d.error) return `HTTP ${res.status}：${d.error}`;
    if (d.error && typeof d.error === 'object' && d.error.message) {
      const code = d.error.code ? `[${d.error.code}] ` : '';
      return `HTTP ${res.status}：${code}${d.error.message}`;
    }
    if (typeof d.message === 'string' && d.message) return `HTTP ${res.status}：${d.message}`;
    if (typeof d.msg === 'string' && d.msg) return `HTTP ${res.status}：${d.msg}`;
  }
  const snippet = res.rawText.trim().slice(0, 120);
  return snippet ? `HTTP ${res.status}：${snippet}` : `HTTP ${res.status}`;
}
