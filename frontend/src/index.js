import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "@/index.css";
import App from "@/App";

// Suppress benign ResizeObserver loop errors from CRA dev overlay
// (Radix UI internally uses ResizeObserver and triggers a non-actionable warning)
if (typeof window !== "undefined") {
  const RESIZE_OBSERVER_ERRS = [
    "ResizeObserver loop completed with undelivered notifications.",
    "ResizeObserver loop limit exceeded",
  ];
  window.addEventListener("error", (e) => {
    if (RESIZE_OBSERVER_ERRS.some((m) => e.message?.includes(m))) {
      e.stopImmediatePropagation();
      e.preventDefault();
    }
  });
}

const QUERY_STALE_TIME_MS = 60_000;

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: QUERY_STALE_TIME_MS,
      refetchOnWindowFocus: false,
    },
  },
});

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </React.StrictMode>,
);
