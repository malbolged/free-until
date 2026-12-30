import staticHosting from "@convex-dev/static-hosting/convex.config";
import { defineApp } from "convex/server";

// The website owns the root address. Our own HTTP routes live under /api.
const app = defineApp({ httpPrefix: "/api" });
app.use(staticHosting, { httpPrefix: "/" });

export default app;
