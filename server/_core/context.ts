import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import type { User } from "../../drizzle/schema";
import { sdk } from "./sdk";

export type TrpcContext = {
  req: CreateExpressContextOptions["req"];
  res: CreateExpressContextOptions["res"];
  user: User | null;
};

import { ENV } from "./env";

export async function createContext(
  opts: CreateExpressContextOptions
): Promise<TrpcContext> {
  let user: User | null = null;

  // Bypass auth for local development when OAuth is not configured
  if (!ENV.oAuthServerUrl) {
    return {
      req: opts.req,
      res: opts.res,
      user: {
        id: 1,
        openId: "local-dev-user",
        name: "Local Developer",
        email: "dev@localhost",
        loginMethod: "local",
        role: "admin",
        lastSignedIn: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    };
  }

  try {
    user = await sdk.authenticateRequest(opts.req);
  } catch (error) {
    // Authentication is optional for public procedures.
    user = null;
  }

  return {
    req: opts.req,
    res: opts.res,
    user,
  };
}
