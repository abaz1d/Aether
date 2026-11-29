/**
 * Optional host access for a self-hosted GitLab. gitlab.com is already in host_permissions; any other
 * host is requested at runtime (the manifest declares optional_host_permissions) so the API calls
 * are not at the mercy of the server's CORS configuration.
 */

function originPattern(rawUrl: string): string | null {
  const trimmed = (rawUrl || "").trim();
  if (!trimmed) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return `${url.protocol}//${url.hostname}/*`;
  } catch {
    return null;
  }
}

/** Resolves true when access is available (already granted, granted now, or not an extension at all). */
export async function requestHostAccess(rawUrl: string): Promise<boolean> {
  const api = typeof chrome !== "undefined" ? chrome?.permissions : undefined;
  if (!api) return true;
  const pattern = originPattern(rawUrl);
  if (!pattern) return false;
  if (pattern === "https://gitlab.com/*") return true;
  try {
    return await api.request({ origins: [pattern] });
  } catch {
    return false;
  }
}
