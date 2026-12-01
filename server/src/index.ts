/* ---------------------------------------------------------------------------
   SOCGenie backend AI proxy — local / self-hosted entry point.

   The request handling lives in ./app so the same code also runs as Vercel
   serverless functions (see /api). This file only starts the long-running
   HTTP server used for local development and self-hosting.
--------------------------------------------------------------------------- */
import { createServer } from "node:http";
import { cfg, handleRequest } from "./app";
import { publicStatus, isProviderConfigured } from "./config";

const server = createServer(handleRequest);

server.listen(cfg.port, () => {
  const status = publicStatus(cfg);
  console.log(`[socgenie/ai] proxy listening on :${cfg.port}`);
  console.log(`[socgenie/ai] provider: ${status.provider}  configured: ${status.configured}  mode: ${status.mode}`);
  console.log(`[socgenie/auth] authentication enabled: ${status.authEnabled}`);
  if (!status.authEnabled) {
    console.log("[socgenie/auth] NO demo password configured — all logins are refused (fail closed).");
  }
  if (cfg.demoCredentialCollision) {
    console.warn(
      "[socgenie/auth] DEMO_ANALYST_PASSWORD and DEMO_ADMIN_PASSWORD were identical — admin demo login is DISABLED until they differ. Analyst demo login is unaffected. Set two distinct values in .env."
    );
  }
  console.log(`[socgenie/auth] allowed origins: ${cfg.allowedOrigins.join(", ")}`);
  if (!isProviderConfigured(cfg)) {
    console.log("[socgenie/ai] no API key present — clients will use the deterministic fallback");
  }
});
