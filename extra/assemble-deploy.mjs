/**
 * Assembles the build output that the Compute deploy ships: the built
 * frontend plus every server-side file the app reads at run time, laid out
 * as the tree the service runs from. Run after `vite build`.
 */
import { cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const deployDir = path.join(root, "deploy");

rmSync(deployDir, { recursive: true, force: true });
mkdirSync(deployDir, { recursive: true });

// Frontend build output, served by the server from ./dist
cpSync(path.join(root, "dist"), path.join(deployDir, "dist"), { recursive: true });

// Server sources, including the TypeScript files (the runtime loads them directly)
cpSync(path.join(root, "server"), path.join(deployDir, "server"), { recursive: true });

// Knex migrations and the SQLite template database
cpSync(path.join(root, "db"), path.join(deployDir, "db"), { recursive: true });

// Push examples read at run time for the "Push" monitor type
mkdirSync(path.join(deployDir, "extra"), { recursive: true });
cpSync(path.join(root, "extra", "push-examples"), path.join(deployDir, "extra", "push-examples"), {
    recursive: true,
});

// Shared utility module the server requires (src/util.ts only)
mkdirSync(path.join(deployDir, "src"), { recursive: true });
cpSync(path.join(root, "src", "util.ts"), path.join(deployDir, "src", "util.ts"));

// The server reads the root package.json (engines, version)
cpSync(path.join(root, "package.json"), path.join(deployDir, "package.json"));

// Service declaration and launcher, imported by module.mjs and by start.mjs
cpSync(path.join(root, "service.mjs"), path.join(deployDir, "service.mjs"));
cpSync(path.join(root, "start.mjs"), path.join(deployDir, "start.mjs"));

// Trace seed: requires every database model so the runtime dependency trace
// of the entry ships the packages the dynamically loaded models need.
const modelDir = path.join(root, "server", "model");
const models = readdirSync(modelDir).filter((file) => file.endsWith(".js"));
const seed = models.map((file) => `require("./server/model/${file}");\n`).join("");
writeFileSync(path.join(deployDir, "trace-seed.cjs"), seed);
