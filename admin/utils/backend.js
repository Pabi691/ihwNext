// Server-side only (API routes): how this Next app reaches the Laravel backend.
// Shared by the proxy in pages/api/[...path].js and utils/requireStaff.js.
import { request as httpsRequest } from "node:https";
import { request as httpRequest } from "node:http";

export const BACKEND_ORIGIN = (process.env.API_BACKEND_URL || "https://server.indianhairworld.com").replace(/\/+$/, "");

// API_BACKEND_RESOLVE: an IP to connect to instead of looking the backend up in
// DNS — 127.0.0.1 when this CRM runs on the same Hostinger server as Laravel.
// TLS SNI, the Host header and certificate checks still use the real hostname
// (the `curl --resolve host:443:IP` trick), so the call never touches the CDN
// edge, which refuses requests coming from Hostinger's own servers. Same as the
// storefront's pages/api/[...path].ts. Setting it also makes the browser use
// this proxy instead of calling Laravel cross-origin (see next.config.js).
export const BACKEND_RESOLVE = (process.env.API_BACKEND_RESOLVE || "").trim();
export const BACKEND_HOSTNAME = new URL(BACKEND_ORIGIN).hostname;

// Some edge/WAF layers 403 requests that look like bots (no UA, or "node").
export const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

// Connects the socket to `connectHost` but keeps the URL's hostname for SNI,
// the Host header and certificate validation.
export function requestViaLoopback(targetUrl, connectHost, method, headers, body) {
  const u = new URL(targetUrl);
  const isHttps = u.protocol === "https:";
  const reqFn = isHttps ? httpsRequest : httpRequest;
  const port = Number(u.port) || (isHttps ? 443 : 80);

  return new Promise((resolve, reject) => {
    const r = reqFn(
      {
        host: connectHost,
        port,
        method,
        path: u.pathname + u.search,
        headers: {
          ...headers,
          host: u.hostname,
          // node http() does not decompress; ask for identity so the body we
          // relay matches the (stripped) content-encoding header.
          "accept-encoding": "identity",
          ...(body ? { "content-length": String(body.length) } : {}),
        },
        servername: isHttps ? u.hostname : undefined,
        timeout: 60000,
      },
      (resp) => {
        const chunks = [];
        resp.on("data", (c) => chunks.push(c));
        resp.on("end", () =>
          resolve({ status: resp.statusCode || 502, headers: resp.headers, body: Buffer.concat(chunks) })
        );
      }
    );
    r.on("error", reject);
    r.on("timeout", () => r.destroy(new Error("upstream timeout")));
    if (body && body.length) r.write(body);
    r.end();
  });
}

/**
 * A small buffered call to the Laravel API, e.g. callBackend("POST", "/validate_token", { authorization }).
 * Uses the loopback when API_BACKEND_RESOLVE is set, plain fetch otherwise.
 * Resolves to { status, body: Buffer }.
 */
export async function callBackend(method, apiPath, headers = {}, body) {
  const url = `${BACKEND_ORIGIN}/api${apiPath}`;
  const all = { "user-agent": BROWSER_UA, accept: "application/json", ...headers };
  const buf = body === undefined ? undefined : Buffer.from(typeof body === "string" ? body : JSON.stringify(body));
  if (buf && !all["content-type"]) all["content-type"] = "application/json";

  if (BACKEND_RESOLVE) {
    const r = await requestViaLoopback(url, BACKEND_RESOLVE, method, all, buf);
    return { status: r.status, body: r.body };
  }
  const r = await fetch(url, { method, headers: all, body: buf, signal: AbortSignal.timeout(20000) });
  return { status: r.status, body: Buffer.from(await r.arrayBuffer()) };
}
