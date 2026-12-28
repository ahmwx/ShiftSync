const SENSITIVE_HEADERS = new Set(["authorization", "cookie", "set-cookie", "x-api-key"]);

export const PRIVACY_SAFE_DATA_COLLECTION = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [] as [],
  urlQueryParams: false,
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
};

/**
 * Strip user identifiers, request bodies, cookies, and auth headers
 * before error or transaction events leave the application.
 */
export function scrubSentryEvent<T extends object>(event: T): T {
  const record = event as Record<string, unknown>;
  delete record.user;

  const request = record.request;
  if (request && typeof request === "object" && !Array.isArray(request)) {
    const reqObj = request as Record<string, unknown>;
    delete reqObj.data;
    delete reqObj.cookies;

    const headers = reqObj.headers;
    if (headers && typeof headers === "object" && !Array.isArray(headers)) {
      const cleanedHeaders: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(headers as Record<string, unknown>)) {
        if (!SENSITIVE_HEADERS.has(key.toLowerCase())) {
          cleanedHeaders[key] = value;
        }
      }
      reqObj.headers = cleanedHeaders;
    }
  }

  return event;
}
