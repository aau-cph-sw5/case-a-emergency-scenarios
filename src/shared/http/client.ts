// No react-native imports here, so the unit tests can import this file.
// How the clients talk to the API: one timeout and one set of error types,
// so callers can tell "no answer" from "the server answered with an error".
import { REQUEST_TIMEOUT_MS } from "./request-timeout";

// The server answered with an error status, e.g. 401 for an expired token.
export class HttpError extends Error {
  readonly status: number;

  constructor(request: string, status: number) {
    super(`${request} failed with ${status}`);
    this.name = "HttpError";
    this.status = status;
  }
}

// The server answered, but not in the shape the contract describes.
export class FormatError extends Error {
  constructor(what: string) {
    super(`the server sent ${what} in an unexpected format`);
    this.name = "FormatError";
  }
}

// A "." or ".." path segment, also percent-encoded. encodeURIComponent leaves
// both unchanged, so an id from a server answer could otherwise climb out of
// the endpoint it was put into.
const DOT_SEGMENT = /(?:^|\/)(?:\.|%2e){1,2}(?:[/?#]|$)/i;

const RELATIVE_BASE = "https://relative.invalid";

// The request URL for an API path. Throws for a path that would leave the API
// origin or contains a dot segment, so the token only goes to the API.
export function apiUrl(apiBaseUrl: string, path: string): string {
  if (
    !path.startsWith("/") ||
    path.startsWith("//") ||
    DOT_SEGMENT.test(path)
  ) {
    throw new Error(`refusing to request the unsafe path ${path}`);
  }
  // Without a base URL the request stays relative, on the page's own origin.
  // A placeholder origin lets the same check run on it.
  const base = apiBaseUrl || RELATIVE_BASE;
  const url = new URL(`${base}${path}`);
  if (url.origin !== new URL(base).origin) {
    throw new Error(`refusing to request ${path} outside ${apiBaseUrl}`);
  }
  return apiBaseUrl ? url.href : `${url.pathname}${url.search}`;
}

// GET an endpoint with the bearer token and check the answer against the
// contract. A failed or timed-out request rejects with fetch's own error.
export async function getJson<T>(
  apiBaseUrl: string,
  path: string,
  token: string,
  isValid: (data: unknown) => data is T,
  fetchImpl: typeof fetch = fetch,
): Promise<T> {
  const response = await fetchImpl(apiUrl(apiBaseUrl, path), {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new HttpError(`GET ${path}`, response.status);
  }
  const data: unknown = await response.json();
  if (!isValid(data)) {
    throw new FormatError(path);
  }
  return data;
}
