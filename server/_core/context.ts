import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import type { User } from "../../drizzle/schema";
import * as db from "../db";
import { sdk } from "./sdk";
import { COOKIE_NAME } from "@shared/const";
import { parse as parseCookieHeader } from "cookie";

export type TrpcContext = {
  req: CreateExpressContextOptions["req"];
  res: CreateExpressContextOptions["res"];
  user: User | null;
};

export async function createContext(
  opts: CreateExpressContextOptions
): Promise<TrpcContext> {
  let user: User | null = null;

  try {
    const cookies = opts.req.headers.cookie
      ? parseCookieHeader(opts.req.headers.cookie)
      : {};
    const sessionCookie = cookies[COOKIE_NAME];

    if (sessionCookie) {
      const session = await sdk.verifySession(sessionCookie);
      if (session && session.openId) {
        const dbUser = await db.getUserByOpenId(session.openId);
        if (dbUser) {
          user = dbUser;
        } else {
          const dbAvailable = (await db.getDb()) !== null;
          if (!dbAvailable) {
            user = {
              id: 1,
              openId: session.openId,
              name: session.name || "Local User",
              email: session.openId.startsWith("email:")
                ? session.openId.replace("email:", "")
                : "dev@localhost",
              role: "admin",
              loginMethod: "email",
              lastSignedIn: new Date(),
              createdAt: new Date(),
            } as any;
          } else {
            user = null;
          }
        }
      }
    }
  } catch (error) {
    // Auth optional for public procedures
    user = null;
  }

  return {
    req: opts.req,
    res: opts.res,
    user: user || (process.env.ALLOW_INSECURE_NOAUTH === "1" ? {
      id: 1,
      openId: "email:dev@localhost",
      name: "Bypass Admin",
      email: "bypass@localhost",
      role: "admin",
      loginMethod: "email",
      lastSignedIn: new Date(),
      createdAt: new Date(),
    } as any : null),
  };
}
