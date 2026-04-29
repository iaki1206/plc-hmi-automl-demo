import { trpc } from "@/lib/trpc";
import { UNAUTHED_ERR_MSG } from '@shared/const';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink, TRPCClientError } from "@trpc/client";
import { createRoot } from "react-dom/client";
import superjson from "superjson";
import App from "./App";
import { getLoginUrl } from "./const";
import "./index.css";

const isJsonParseResponseError = (error: unknown): boolean => {
  const anyErr = error as any;
  const message = String(anyErr?.message ?? anyErr ?? "");
  if (message.includes("Unexpected end of JSON input")) return true;
  if (message.includes("Failed to execute 'json' on 'Response'")) return true;
  if (message.toLowerCase().includes("unexpected end of json")) return true;

  const cause = anyErr?.cause;
  if (cause instanceof SyntaxError) return true;
  const causeMsg = String(cause?.message ?? cause ?? "");
  if (causeMsg.includes("Unexpected end of JSON input")) return true;
  if (causeMsg.includes("Failed to execute 'json' on 'Response'")) return true;
  if (causeMsg.toLowerCase().includes("unexpected end of json")) return true;

  return false;
};

const isExpectedApiError = (error: unknown): boolean => {
  const anyErr = error as any;
  const message = String(anyErr?.message ?? anyErr ?? "");
  if (message.includes("ClipPaer base URL is not configured")) return true;
  if (message.includes("ClipPaer base URL is invalid")) return true;
  if (message.includes("ClipPaer base URL must be http")) return true;
  if (message.includes("ClipPaer connection failed")) return true;
  return false;
};

const isTransientNetworkError = (error: unknown): boolean => {
  const anyErr = error as any;
  const message = String(anyErr?.message ?? anyErr ?? "");
  if (message.includes("ERR_NETWORK_CHANGED")) return true;
  if (message.includes("ERR_CONNECTION_REFUSED")) return true;
  if (message.includes("ERR_CONNECTION_RESET")) return true;
  if (message.includes("ERR_ABORTED")) return true;
  if (isJsonParseResponseError(error)) return true;
  if (message.includes("AbortError")) return true;
  if (message.includes("Failed to fetch")) return true;
  if (message.includes("NetworkError")) return true;
  if (message.includes("fetch failed")) return true;
  if (message.includes("ECONNREFUSED")) return true;
  if (message.includes("ECONNRESET")) return true;

  const causeMsg = String(anyErr?.cause?.message ?? anyErr?.cause ?? "");
  if (causeMsg.includes("ERR_NETWORK_CHANGED")) return true;
  if (causeMsg.includes("ERR_CONNECTION_REFUSED")) return true;
  if (causeMsg.includes("ERR_CONNECTION_RESET")) return true;
  if (causeMsg.includes("ERR_ABORTED")) return true;
  if (isJsonParseResponseError(error)) return true;
  if (causeMsg.includes("AbortError")) return true;
  if (causeMsg.includes("Failed to fetch")) return true;
  if (causeMsg.includes("NetworkError")) return true;
  if (causeMsg.includes("fetch failed")) return true;
  if (causeMsg.includes("ECONNREFUSED")) return true;
  if (causeMsg.includes("ECONNRESET")) return true;

  return false;
};

const shouldLogApiError = (error: unknown) =>
  !isTransientNetworkError(error) && !isExpectedApiError(error);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => {
        if (isTransientNetworkError(error)) return failureCount < 6;
        return failureCount < 2;
      },
      retryDelay: (attemptIndex) => Math.min(500 * 2 ** attemptIndex, 8000),
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: (failureCount, error) => {
        if (isTransientNetworkError(error)) return failureCount < 2;
        return false;
      },
      retryDelay: (attemptIndex) => Math.min(500 * 2 ** attemptIndex, 4000),
    },
  },
});

const redirectToLoginIfUnauthorized = (error: unknown) => {
  if (!(error instanceof TRPCClientError)) return;
  if (typeof window === "undefined") return;

  const isUnauthorized = error.message === UNAUTHED_ERR_MSG;

  if (!isUnauthorized) return;

  window.location.href = getLoginUrl();
};

queryClient.getQueryCache().subscribe(event => {
  if (event.type === "updated" && event.action.type === "error") {
    const error = event.query.state.error;
    redirectToLoginIfUnauthorized(error);
    if (shouldLogApiError(error)) {
      console.error("[API Query Error]", error);
    }
  }
});

queryClient.getMutationCache().subscribe(event => {
  if (event.type === "updated" && event.action.type === "error") {
    const error = event.mutation.state.error;
    redirectToLoginIfUnauthorized(error);
    if (shouldLogApiError(error)) {
      console.error("[API Mutation Error]", error);
    }
  }
});

const trpcClient = trpc.createClient({
  links: [
    httpBatchLink({
      url: "/api/trpc",
      transformer: superjson,
      async fetch(input, init) {
        const doFetch = () =>
          globalThis.fetch(input, {
            ...(init ?? {}),
            credentials: "include",
          });

        try {
          return await doFetch();
        } catch (e: any) {
          const msg = String(e?.message ?? e ?? "");
          const abortedBySignal = Boolean((init as any)?.signal?.aborted);
          if (!abortedBySignal && (msg.includes("ERR_NETWORK_CHANGED") || msg.includes("ERR_ABORTED"))) {
            await new Promise((r) => setTimeout(r, 350));
            return await doFetch();
          }
          throw e;
        }
      },
    }),
  ],
});

createRoot(document.getElementById("root")!).render(
  <trpc.Provider client={trpcClient} queryClient={queryClient}>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </trpc.Provider>
);
