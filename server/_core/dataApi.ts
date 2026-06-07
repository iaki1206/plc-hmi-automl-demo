/**
 * Quick example (matches curl usage):
 *   await callDataApi("Youtube/search", {
 *     query: { gl: "US", hl: "en", q: "hermes" },
 *   })
 */
import { ENV } from "./env";

export type DataApiCallOptions = {
  query?: Record<string, unknown>;
  body?: Record<string, unknown>;
  pathParams?: Record<string, unknown>;
  formData?: Record<string, unknown>;
};

export async function callDataApi(
  apiId: string,
  options: DataApiCallOptions = {}
): Promise<unknown> {
  validateApiId(apiId);
  if (!ENV.forgeApiUrl) {
    throw new Error("BUILT_IN_FORGE_API_URL is not configured");
  }
  if (!ENV.forgeApiKey) {
    throw new Error("BUILT_IN_FORGE_API_KEY is not configured");
  }

  // Build the full URL by appending the service path to the base URL
  const baseUrl = ENV.forgeApiUrl.endsWith("/")
    ? ENV.forgeApiUrl
    : `${ENV.forgeApiUrl}/`;
  validateForgeApiBaseUrl(baseUrl);
  const fullUrl = new URL(
    "webdevtoken.v1.WebDevService/CallApi",
    baseUrl
  ).toString();

  const response = await fetch(fullUrl, {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      "connect-protocol-version": "1",
      authorization: `Bearer ${ENV.forgeApiKey}`,
    },
    body: JSON.stringify({
      apiId,
      query: options.query,
      body: options.body,
      path_params: options.pathParams,
      multipart_form_data: options.formData,
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(
      `Data API request failed (${response.status} ${response.statusText})${detail ? `: ${detail}` : ""}`
    );
  }

  const payload = await response.json().catch(() => ({}));
  if (payload && typeof payload === "object" && "jsonData" in payload) {
    try {
      return JSON.parse((payload as Record<string, string>).jsonData ?? "{}");
    } catch {
      return (payload as Record<string, unknown>).jsonData;
    }
  }
  return payload;
}

function validateApiId(value: string) {
  if (typeof value !== "string") {
    throw new Error("Invalid apiId");
  }
  const trimmed = value.trim();
  if (!trimmed) {
    throw new Error("Invalid apiId");
  }
  if (trimmed.length > 128) {
    throw new Error("Invalid apiId");
  }
  if (trimmed.startsWith("/") || trimmed.includes("..")) {
    throw new Error("Invalid apiId");
  }
  if (!/^[A-Za-z0-9][A-Za-z0-9/_.-]*$/.test(trimmed)) {
    throw new Error("Invalid apiId");
  }
}

function validateForgeApiBaseUrl(baseUrl: string) {
  const url = new URL(baseUrl);
  if (ENV.isProduction && url.protocol !== "https:") {
    throw new Error("BUILT_IN_FORGE_API_URL must be https in production");
  }
  const host = url.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local")
  ) {
    throw new Error("BUILT_IN_FORGE_API_URL must not point to localhost");
  }
  if (isIpLiteral(host) && isPrivateOrLoopbackIp(host)) {
    throw new Error("BUILT_IN_FORGE_API_URL must not point to a private IP");
  }
}

function isIpLiteral(hostname: string) {
  return /^[0-9.]+$/.test(hostname) || hostname.includes(":");
}

function isPrivateOrLoopbackIp(ip: string) {
  const ipv4 = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if ([a, b].some(n => Number.isNaN(n) || n < 0 || n > 255)) return true;
    if (a === 10) return true;
    if (a === 127) return true;
    if (a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    return false;
  }
  const normalized = ip.toLowerCase();
  if (normalized === "::1") return true;
  if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true;
  if (normalized.startsWith("fe80:")) return true;
  return false;
}
