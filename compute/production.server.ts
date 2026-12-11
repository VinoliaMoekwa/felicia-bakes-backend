import { access } from "node:fs/promises";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";
import { createApp } from "../server.js";
import { createMailbox } from "../mailbox.js";
import service from "./production.service.ts";
import { productionSettings } from "./production.settings.ts";

const assetRoot = fileURLToPath(new URL(".", import.meta.url));
await Promise.all([
  access(new URL("./storefront/index.html", import.meta.url)),
  access(new URL("./public/dashboard.html", import.meta.url)),
]);

const input = service.input();
const settings = Object.fromEntries(
  productionSettings.map((name) => [name, input[name]?.expose()]),
);
for (const key of ["STAFF_OWNER_PASSWORD", "STAFF_DEVELOPER_PASSWORD", "MAILBOX_PASSWORD", "BREVO_API_KEY"]) {
  if (!settings[key] && !settings[`${key}_B64`]) throw new Error(`Missing production setting: ${key}`);
}
for (const key of ["MAIL_CONNECTION_ENABLED", "MAIL_SEND_ENABLED", "STAFF_RECOVERY_ENABLED"]) {
  if (settings[key] !== "true") throw new Error(`Preserve the current setting: ${key}=true`);
}
if (settings.MAIL_SEND_TRANSPORT !== "brevo") throw new Error("The existing dashboard sends mail with Brevo.");

const origin = new URL(settings.DASHBOARD_ORIGIN || service.origin()).origin;
const env = {
  ...settings,
  DASHBOARD_ORIGIN: origin,
  DASHBOARD_DEMO: "false",
  DASHBOARD_DEMO_SHOWCASE: "false",
  NODE_ENV: "production",
  RENDER: undefined,
};

const pool = new Pool({
  connectionString: input.databaseUrl.expose(),
  max: 5,
  connectionTimeoutMillis: 10_000,
  idleTimeoutMillis: 10_000,
});
await pool.query("SELECT 1 FROM public.orders LIMIT 0");

const { app } = createApp({ pool, assetRoot, env, mail: createMailbox(env) });

createServer((req, res) => {
  if (req.headers.host !== "feliciabakes.co.za") {
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
  }
  app(req, res);
}).listen(service.port(), "0.0.0.0");
