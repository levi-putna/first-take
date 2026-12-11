import type { IncomingHttpHeaders } from "node:http";

/**
 * True when the Host header names this machine. Stops another site from
 * reaching the server through a domain it has pointed at 127.0.0.1.
 */
export function isLocalHost({ host }: { host: string | undefined }): boolean {
  if (!host) return false;
  const name = host.replace(/:\d+$/, "").toLowerCase();
  return (
    name === "localhost" ||
    name === "127.0.0.1" ||
    name === "[::1]" ||
    name.endsWith(".localhost")
  );
}

/**
 * Why a request that changes files must be refused, or null when it is allowed.
 * Only the studio itself (same origin, expected body type) may write.
 */
export function writeRefusal({
  headers,
  contentType = "application/json",
}: {
  headers: IncomingHttpHeaders;
  /** A type a plain cross-site form cannot send. */
  contentType?: "application/json" | "application/octet-stream";
}): string | null {
  if (!headers["content-type"]?.toLowerCase().startsWith(contentType)) {
    return contentType === "application/json"
      ? "Requests must be JSON"
      : "Requests must send the file's bytes";
  }
  const origin = headers.origin;
  if (origin) {
    let originHost: string;
    try {
      originHost = new URL(origin).host;
    } catch {
      return "Requests from other sites are not allowed";
    }
    if (originHost !== headers.host) {
      return "Requests from other sites are not allowed";
    }
  }
  return null;
}
