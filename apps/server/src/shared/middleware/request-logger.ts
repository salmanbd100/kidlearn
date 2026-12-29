import { randomUUID } from "node:crypto";
import { pinoHttp } from "pino-http";
import { logger } from "../../config/logger.js";

type SerializedRequest = { url?: string; query?: unknown };

/** Logged by path alone. better-auth carries credentials in query strings (OAuth `code`/`state`, reset tokens); the admin
 * parents search carries a parent's email or a child's name. */
const REDACTED_PATHS = ["/api/auth", "/api/admin-auth", "/api/admin/parents"];

export function redactSensitiveQuery<T extends SerializedRequest>(req: T): T {
  const { url } = req;
  if (url === undefined) return req;
  if (!REDACTED_PATHS.some((path) => url.startsWith(path))) return req;

  const queryAt = url.indexOf("?");
  return {
    ...req,
    url: queryAt === -1 ? url : `${url.slice(0, queryAt)}?[redacted]`,
    query: undefined,
  };
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The header is client-controlled: anything but a UUID could forge log lines, collide with another request's id, or bloat every entry. */
export function requestIdFrom(inbound: string | string[] | undefined): string {
  return typeof inbound === "string" && UUID_PATTERN.test(inbound)
    ? inbound
    : randomUUID();
}

/** Reuses an inbound `x-request-id` when a proxy assigned a UUID, and echoes it on the response. */
export const requestLogger = pinoHttp({
  logger,
  serializers: { req: redactSensitiveQuery },
  genReqId: (req, res) => {
    const requestId = requestIdFrom(req.headers["x-request-id"]);
    res.setHeader("x-request-id", requestId);
    return requestId;
  },
});
