// Preconfigured storage helpers for Hermes WebDev templates
// Uses the Biz-provided storage proxy (Authorization: Bearer <token>)

import { ENV } from "./_core/env";
import { logger } from "./logger";

type StorageConfig = { baseUrl: string; apiKey: string };

function getStorageConfig(): StorageConfig {
  const baseUrl = ENV.forgeApiUrl;
  const apiKey = ENV.forgeApiKey;

  if (!baseUrl || !apiKey) {
    throw new Error(
      "Storage proxy credentials missing: set BUILT_IN_FORGE_API_URL and BUILT_IN_FORGE_API_KEY"
    );
  }

  validateForgeApiBaseUrl(baseUrl);
  return { baseUrl: baseUrl.replace(/\/+$/, ""), apiKey };
}

function buildUploadUrl(baseUrl: string, relKey: string): URL {
  const url = new URL("v1/storage/upload", ensureTrailingSlash(baseUrl));
  url.searchParams.set("path", normalizeKey(relKey));
  return url;
}

async function buildDownloadUrl(
  baseUrl: string,
  relKey: string,
  apiKey: string
): Promise<string> {
  const downloadApiUrl = new URL(
    "v1/storage/downloadUrl",
    ensureTrailingSlash(baseUrl)
  );
  downloadApiUrl.searchParams.set("path", normalizeKey(relKey));
  const response = await fetch(downloadApiUrl, {
    method: "GET",
    headers: buildAuthHeaders(apiKey),
  });
  const url = String((await response.json()).url ?? "");
  validateExternalUrl(url);
  return url;
}

function ensureTrailingSlash(value: string): string {
  return value.endsWith("/") ? value : `${value}/`;
}

function normalizeKey(relKey: string): string {
  const key = relKey.replace(/^\/+/, "");
  validateStorageKey(key);
  return key;
}

function toFormData(
  data: Buffer | Uint8Array | string,
  contentType: string,
  fileName: string
): FormData {
  const blob =
    typeof data === "string"
      ? new Blob([data], { type: contentType })
      : new Blob([data as any], { type: contentType });
  const form = new FormData();
  form.append("file", blob, fileName || "file");
  return form;
}

function buildAuthHeaders(apiKey: string): HeadersInit {
  return { Authorization: `Bearer ${apiKey}` };
}

export async function storagePut(
  relKey: string,
  data: Buffer | Uint8Array | string,
  contentType = "application/octet-stream"
): Promise<{ key: string; url: string }> {
  try {
    const { baseUrl, apiKey } = getStorageConfig();
    const key = normalizeKey(relKey);
    const uploadUrl = buildUploadUrl(baseUrl, key);
    const formData = toFormData(data, contentType, key.split("/").pop() ?? key);
    const response = await fetch(uploadUrl, {
      method: "POST",
      headers: buildAuthHeaders(apiKey),
      body: formData,
    });

    if (!response.ok) {
      const message = await response.text().catch(() => response.statusText);
      throw new Error(
        `Storage upload failed (${response.status} ${response.statusText}): ${message}`
      );
    }
    const url = String((await response.json()).url ?? "");
    validateExternalUrl(url);
    return { key, url };
  } catch (err: any) {
    logger.error("[storage] storagePut error:", err);
    throw err;
  }
}

export async function storageGet(
  relKey: string
): Promise<{ key: string; url: string }> {
  try {
    const { baseUrl, apiKey } = getStorageConfig();
    const key = normalizeKey(relKey);
    return {
      key,
      url: await buildDownloadUrl(baseUrl, key, apiKey),
    };
  } catch (err: any) {
    logger.error("[storage] storageGet error:", err);
    throw err;
  }
}

function validateForgeApiBaseUrl(baseUrl: string) {
  const url = new URL(baseUrl);
  if (process.env.NODE_ENV === "production" && url.protocol !== "https:") {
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

function validateStorageKey(key: string) {
  if (!key) throw new Error("Invalid storage key");
  if (key.length > 512) throw new Error("Invalid storage key");
  if (key.startsWith("/") || key.includes(".."))
    throw new Error("Invalid storage key");
  if (!/^[A-Za-z0-9][A-Za-z0-9/_\-.]*$/.test(key))
    throw new Error("Invalid storage key");
}

function validateExternalUrl(value: string) {
  const raw = value.trim();
  if (!raw) throw new Error("Invalid external URL");
  if (raw.length > 2048) throw new Error("Invalid external URL");
  const url = new URL(raw);
  const protocol = url.protocol.toLowerCase();
  if (protocol !== "http:" && protocol !== "https:")
    throw new Error("Invalid external URL");
  if (process.env.NODE_ENV === "production" && protocol !== "https:") {
    throw new Error("Invalid external URL");
  }
  const host = url.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local")
  ) {
    throw new Error("Invalid external URL");
  }
  if (isIpLiteral(host) && isPrivateOrLoopbackIp(host)) {
    throw new Error("Invalid external URL");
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
