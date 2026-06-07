import type { CookieOptions, Request } from "express";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

function isIpAddress(host: string) {
  // Basic IPv4 check and IPv6 presence detection.
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return true;
  return host.includes(":");
}

function isSecureRequest(req: Request) {
  if (req.protocol === "https") return true;

  const forwardedProto = req.headers["x-forwarded-proto"];
  if (!forwardedProto) return false;

  const protoList = Array.isArray(forwardedProto)
    ? forwardedProto
    : forwardedProto.split(",");

  return protoList.some(proto => proto.trim().toLowerCase() === "https");
}

function parseSameSite(
  raw: string | undefined
): CookieOptions["sameSite"] | undefined {
  const v = (raw ?? "").trim().toLowerCase();
  if (!v) return undefined;
  if (v === "lax") return "lax";
  if (v === "strict") return "strict";
  if (v === "none") return "none";
  if (v === "true") return true;
  if (v === "false") return false;
  return undefined;
}

export function getSessionCookieOptions(
  req: Request
): Pick<CookieOptions, "domain" | "httpOnly" | "path" | "sameSite" | "secure"> {
  // const hostname = req.hostname;
  // const shouldSetDomain =
  //   hostname &&
  //   !LOCAL_HOSTS.has(hostname) &&
  //   !isIpAddress(hostname) &&
  //   hostname !== "127.0.0.1" &&
  //   hostname !== "::1";

  // const domain =
  //   shouldSetDomain && !hostname.startsWith(".")
  //     ? `.${hostname}`
  //     : shouldSetDomain
  //       ? hostname
  //       : undefined;

  const isProd = process.env.NODE_ENV === "production";
  const secure = isSecureRequest(req);
  const sameSite =
    parseSameSite(process.env.COOKIE_SAMESITE) ??
    (isProd ? ("lax" as const) : ("lax" as const));

  return {
    httpOnly: true,
    path: "/",
    sameSite: secure ? sameSite : "lax",
    secure,
  };
}
