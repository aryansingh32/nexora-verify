import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      const url = new URL(request.url);

      if (url.pathname === "/sarang" || url.pathname.startsWith("/sarang/")) {
        const headers = new Headers(response.headers);
        headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
        headers.set("Cache-Control", "no-store, private");
        return new Response(response.body, {
          status: response.status,
          statusText: response.statusText,
          headers,
        });
      }
      
      if (response.status >= 500) {
          const contentType = response.headers.get("content-type") ?? "";
          if (contentType.includes("application/json")) {
              const body = await response.clone().text();
              if (isH3SwallowedErrorBody(body)) {
                  const err = consumeLastCapturedError();
                  const errorMsg = err instanceof Error ? err.stack || err.message : String(err || body);
                  console.error(err ?? new Error(`h3 swallowed SSR error: ${body}`));
                  return new Response(`<h1>SSR Error (H3 Swallowed)</h1><pre>${errorMsg}</pre>`, {
                      status: 500,
                      headers: { "content-type": "text/html; charset=utf-8" },
                  });
              }
          }
      }
      return response;
    } catch (error) {
      console.error(error);
      const errorMsg = error instanceof Error ? error.stack || error.message : String(error);
      return new Response(`<h1>SSR Error (Top Level Catch)</h1><pre>${errorMsg}</pre>`, {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
