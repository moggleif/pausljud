/**
 * Ersätter fetch i tester. Testerna registrerar svar per metod och adress,
 * och kan läsa alla anrop i efterhand. Används för Spotify Web API och tokenadressen.
 */

export interface FakeResponse {
  status?: number;
  json?: unknown;
  headers?: Record<string, string>;
}

export type FakeHandler = (request: RecordedRequest) => FakeResponse | 'network-error';

interface RecordedRequest {
  method: string;
  url: string;
  headers: Record<string, string>;
  body: string | null;
}

interface Route {
  method: string;
  match: (url: string) => boolean;
  handler: FakeHandler;
  once: boolean;
}

/** Appen skickar bara text och formulärfält, så andra kroppar är ett fel i testet. */
function bodyText(body: BodyInit): string {
  if (typeof body === 'string' || body instanceof URLSearchParams) return body.toString();
  throw new Error('fakeFetch: okänd typ av anropskropp');
}

interface RouteSpec {
  method: string;
  pattern: string | RegExp;
  response: FakeResponse | FakeHandler | 'network-error';
}

function recordedRequest(input: string | URL | Request, init: RequestInit): RecordedRequest {
  return {
    method: (init.method ?? 'GET').toUpperCase(),
    url: input instanceof Request ? input.url : String(input),
    headers: Object.fromEntries(new Headers(init.headers).entries()),
    body: init.body == null ? null : bodyText(init.body),
  };
}

const NO_CONTENT = 204;

function responseFor(result: FakeResponse): Response {
  const status = result.status ?? 200;
  const text = result.json === undefined ? '' : JSON.stringify(result.json);
  return new Response(status === NO_CONTENT ? null : text, { status, headers: result.headers });
}

export function fakeFetch() {
  const routes: Route[] = [];
  const calls: RecordedRequest[] = [];

  const add = (route: RouteSpec, once: boolean) => {
    const { method, pattern, response } = route;
    const match = (url: string) =>
      typeof pattern === 'string'
        ? url === pattern || url.startsWith(`${pattern}?`)
        : pattern.test(url);
    const handler: FakeHandler = typeof response === 'function' ? response : () => response;
    routes.push({ method, match, handler, once });
  };

  const fetch = async (
    input: string | URL | Request,
    init: RequestInit = {},
  ): Promise<Response> => {
    const request = recordedRequest(input, init);
    const { method, url } = request;
    calls.push(request);

    const index = routes.findIndex((r) => r.method === method && r.match(url));
    if (index === -1) throw new Error(`fakeFetch: inget svar registrerat för ${method} ${url}`);
    const route = routes[index]!;
    if (route.once) routes.splice(index, 1);

    const result = route.handler(request);
    if (result === 'network-error') throw new TypeError('Failed to fetch');
    return responseFor(result);
  };

  return {
    fetch,
    calls,
    /** Svarar likadant varje gång. */
    on: (
      method: string,
      pattern: string | RegExp,
      response: FakeResponse | FakeHandler | 'network-error',
    ) => {
      add({ method, pattern, response }, false);
    },
    /** Svarar en gång, sedan tas svaret bort. Registreras före `on` för samma adress. */
    once: (
      method: string,
      pattern: string | RegExp,
      response: FakeResponse | FakeHandler | 'network-error',
    ) => {
      add({ method, pattern, response }, true);
      const last = routes.pop()!;
      routes.unshift(last);
    },
  };
}
