import { chdir } from "node:process";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import path from "node:path";
import service from "./service.mjs";

// The app resolves its runtime paths (./dist, ./db, ./server/model, ./data)
// against the working directory, so run from the deployed tree's root.
chdir(fileURLToPath(new URL(".", import.meta.url)));

// The reserved port comes from the service declaration; the app reads it
// from UPTIME_KUMA_PORT (with PORT as fallback) and binds every interface.
process.env.UPTIME_KUMA_PORT = String(service.port());

// Use SQLite (the app's default) without the interactive first-run setup page.
const dbConfigPath = path.join("data", "db-config.json");
if (!fs.existsSync(dbConfigPath)) {
    fs.mkdirSync("data", { recursive: true });
    fs.writeFileSync(dbConfigPath, JSON.stringify({ type: "sqlite" }, null, 4));
}

// Require every database model up front so the runtime dependency trace ships
// their packages (redbean-node loads these files dynamically by path at boot).
await import("./trace-seed.cjs");

await import("./server/server.js");
