import rateLimiter from "@convex-dev/rate-limiter/convex.config";
import staticHosting from "@convex-dev/static-hosting/convex.config";
import { defineApp } from "convex/server";
import { v } from "convex/values";

// The website owns the root address. Our own HTTP routes live under /api.
const app = defineApp({
  httpPrefix: "/api",
  env: { WORKOS_CLIENT_ID: v.string() },
});
app.use(staticHosting, { httpPrefix: "/" });
app.use(rateLimiter);

export default app;
