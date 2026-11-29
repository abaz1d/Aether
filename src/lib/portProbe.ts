/** Reads a localhost dev server's first response and guesses what is running there. Pure, so it is unit-tested. */

export interface PortHeaders {
  server?: string | null;
  poweredBy?: string | null;
  contentType?: string | null;
}

export interface PortInspection {
  title: string | null;
  framework: string | null;
}

const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&nbsp;": " ",
};

export function extractHtmlTitle(html: string): string | null {
  const m = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  if (!m) return null;
  const title = m[1]
    .replace(/&(?:amp|lt|gt|quot|nbsp|#39);/g, (e) => ENTITIES[e] ?? e)
    .replace(/\s+/g, " ")
    .trim();
  return title ? title.slice(0, 80) : null;
}

/** First match wins, so the more specific frameworks come before the generic bundlers. */
export function detectFramework(html: string, headers: PortHeaders = {}, title: string | null = null): string | null {
  const h = html.toLowerCase();

  if (h.includes("__sveltekit") || h.includes("data-sveltekit") || h.includes("/_app/immutable")) return "SvelteKit";
  if (h.includes("/_next/") || h.includes("__next_data__")) return "Next.js";
  if (h.includes("/_nuxt/") || h.includes("__nuxt")) return "Nuxt";
  if (h.includes("astro-island") || h.includes("data-astro")) return "Astro";
  if (h.includes("flutter_bootstrap.js") || h.includes("flutter.js") || h.includes("main.dart.js") || h.includes("flutter-view")) {
    return "Flutter Web";
  }
  if (h.includes("ng-version=") || h.includes("<app-root")) return "Angular";
  if (h.includes("/@vite/client")) return "Vite";
  if (h.includes("webpack-dev-server") || h.includes("/webpack-dev-server")) return "Webpack";
  if (title && /^fastapi\b/i.test(title)) return "FastAPI";
  if (/swagger ui/i.test(title ?? "") || h.includes("swagger-ui")) return "Swagger UI";

  const powered = (headers.poweredBy ?? "").toLowerCase();
  if (powered.startsWith("next")) return "Next.js";
  if (powered.startsWith("express")) return "Express";
  if (powered.startsWith("php")) return "PHP";
  if (powered.startsWith("asp.net")) return "ASP.NET";

  const server = (headers.server ?? "").toLowerCase();
  if (server.includes("uvicorn")) return "Uvicorn";
  if (server.includes("gunicorn")) return "Gunicorn";
  if (server.includes("werkzeug")) return "Flask";
  if (server.includes("kestrel")) return ".NET";
  if (server.includes("caddy")) return "Caddy";
  if (server.includes("nginx")) return "nginx";
  if (server.includes("apache")) return "Apache";
  if (server.startsWith("php")) return "PHP";

  const type = (headers.contentType ?? "").toLowerCase();
  if (type.includes("json")) return "API (JSON)";
  return null;
}

export function inspectPortResponse(html: string, headers: PortHeaders = {}): PortInspection {
  const title = extractHtmlTitle(html);
  return { title, framework: detectFramework(html, headers, title) };
}
