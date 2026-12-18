/** How the forms runtime calls web APIs: set once for the app, for example to add a token or a base URL. */
export interface KpFormRequestOptions {
  /** Put before relative URLs (`/api/rates` becomes `https://host/api/rates`). Default: none, the page's origin. */
  readonly baseUrl?: string;
  /** Headers for every request, such as `Authorization`. A function is called for each request. */
  readonly headers?: HeadersInit | (() => HeadersInit | Promise<HeadersInit>);
  /** The fetch to use. Default: the browser's. */
  readonly fetch?: typeof fetch;
}

let options: KpFormRequestOptions = {};

/** Sets how forms call web APIs; returns the options now in force. */
export function configureFormRequests(changes: KpFormRequestOptions): KpFormRequestOptions {
  options = { ...options, ...changes };
  return options;
}

/** A failed request: its status, and the server's answer when it sent one (an RFC 9457 problem, for example). */
export class KpRequestError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
    message: string,
  ) {
    super(message);
    this.name = 'KpRequestError';
  }

  /**
   * Field messages from the answer, by field name: `errors: { name: ['message'] }` (ASP.NET Core's validation
   * problem) or `errors: { name: 'message' }`.
   */
  get fieldErrors(): Record<string, string> {
    const errors = (this.body as { errors?: unknown } | null)?.errors;
    if (!errors || typeof errors !== 'object') return {};
    const result: Record<string, string> = {};
    for (const [name, value] of Object.entries(errors)) {
      const message = Array.isArray(value) ? value.join(' ') : String(value);
      // ASP.NET Core writes "Amount" or "$.amount"; a form's fields are usually camelCase.
      const key = name.replace(/^\$\./, '');
      result[key.charAt(0).toLowerCase() + key.slice(1)] = message;
    }
    return result;
  }
}

export interface KpFormRequest {
  readonly url: string;
  readonly method?: string;
  /** Sent as JSON; a body that holds a `File` is sent as `multipart/form-data` instead. */
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

const hasFile = (value: unknown): boolean =>
  value instanceof Blob || (Array.isArray(value) ? value.some(hasFile) : value !== null && typeof value === 'object' && Object.values(value).some(hasFile));

function toFormData(body: Record<string, unknown>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(body)) {
    for (const item of Array.isArray(value) ? value : [value]) {
      if (item === null || item === undefined) continue;
      data.append(name, item instanceof Blob ? item : typeof item === 'object' ? JSON.stringify(item) : String(item));
    }
  }
  return data;
}

/** Calls a web API and returns its JSON answer (or text, or `null` for an empty answer). Throws `KpRequestError` when it fails. */
export async function formRequest<T = unknown>(request: KpFormRequest): Promise<T> {
  const method = (request.method ?? 'GET').toUpperCase();
  const url = /^[a-z][a-z0-9+.-]*:/i.test(request.url) || !options.baseUrl ? request.url : options.baseUrl.replace(/\/$/, '') + (request.url.startsWith('/') ? '' : '/') + request.url;
  const headers = new Headers(typeof options.headers === 'function' ? await options.headers() : options.headers);
  if (!headers.has('Accept')) headers.set('Accept', 'application/json');
  let body: BodyInit | undefined;
  if (request.body !== undefined && method !== 'GET' && method !== 'HEAD') {
    if (request.body !== null && typeof request.body === 'object' && !Array.isArray(request.body) && hasFile(request.body)) body = toFormData(request.body as Record<string, unknown>);
    else {
      headers.set('Content-Type', 'application/json');
      body = JSON.stringify(request.body);
    }
  }
  const init: RequestInit = { method, headers };
  if (body !== undefined) init.body = body;
  if (request.signal) init.signal = request.signal;
  const response = await (options.fetch ?? fetch)(url, init);
  const text = await response.text();
  let answer: unknown = text || null;
  if (text && (response.headers.get('Content-Type') ?? '').includes('json')) {
    try {
      answer = JSON.parse(text);
    } catch {
      answer = text;
    }
  }
  if (!response.ok) {
    const problem = answer as { title?: string; detail?: string } | null;
    const message = (typeof problem === 'object' && (problem?.detail || problem?.title)) || (typeof answer === 'string' && answer.length < 200 ? answer : '') || `${response.status} ${response.statusText}`.trim();
    throw new KpRequestError(response.status, answer, message);
  }
  return answer as T;
}
