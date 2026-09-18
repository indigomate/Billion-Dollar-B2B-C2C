import * as Sentry from "@sentry/react";

function viteEnv(): ImportMetaEnv | undefined {
  return import.meta.env;
}

/** Client DSN from Vite. Empty/unset skips init so local and preview builds stay quiet. */
export function sentryDsn(): string {
  return String(viteEnv()?.VITE_SENTRY_DSN || "").trim();
}

export function initSentry(): void {
  const dsn = sentryDsn();
  if (!dsn) return;
  const env = viteEnv();

  Sentry.init({
    dsn,
    sendDefaultPii: true,
    enableLogs: true,
    environment: env?.MODE || "development",
    tracesSampleRate: env?.PROD ? 0.1 : 1,
    integrations: [Sentry.browserTracingIntegration()],
  });
}

/**
 * Sentry onboarding verification: log, count, then throw.
 * Event-handler throws are picked up by Sentry's global handlers, not ErrorBoundary.
 */
export function fireSentryTestError(): never {
  Sentry.logger.info("User triggered test error", {
    action: "test_error_button_click",
  });
  Sentry.metrics.count("test_counter", 1);
  throw new Error("This is your first error!");
}
