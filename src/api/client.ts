export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  // Bodyless actions must not opt in to JSON parsing on the server.
  if (
    typeof init.body === 'string' &&
    init.body.length > 0 &&
    !headers.has('Content-Type')
  )
    headers.set('Content-Type', 'application/json');
  const response = await fetch(`/api/v1${path}`, {
    credentials: 'same-origin',
    ...init,
    headers,
    signal: init.signal || AbortSignal.timeout(20000),
  });
  const body = (await response.json().catch(() => null)) as {
    message?: string;
  } | null;
  if (!response.ok)
    throw new ApiError(
      body?.message || `请求失败（HTTP ${response.status}）`,
      response.status,
    );
  return body as T;
}

export function formatDate(value?: string | null): string {
  return value
    ? new Intl.DateTimeFormat('zh-CN', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'Asia/Shanghai',
      }).format(new Date(value))
    : '尚未成功同步';
}

export function formatBytes(value: string | number): string {
  const n = Number(value);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '请求失败，请稍后重试。';
}
