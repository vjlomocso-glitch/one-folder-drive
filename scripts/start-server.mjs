// Starts proton-drive-mcp, limited to the folder in the plugin's settings.
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { SERVER_VERSION, serverEnv } from "./settings.mjs";

const stop = (message) => {
  console.error(`one-folder-drive: ${message} Run /one-folder-drive:setup.`);
  process.exit(1);
};

const server = join(dirname(dirname(fileURLToPath(import.meta.url))), "node_modules", "proton-drive-mcp");
if (!existsSync(join(server, "package.json"))) stop("The server isn't installed yet.");
const { version } = JSON.parse(readFileSync(join(server, "package.json"), "utf8"));
if (version !== SERVER_VERSION) stop(`The server is version ${version}, but this plugin was tested with ${SERVER_VERSION}.`);

let env;
try {
  env = serverEnv(process.env);
} catch (e) {
  stop(e.message);
}

const child = spawn(process.execPath, [join(server, "dist", "index.js")], { env, stdio: "inherit" });
for (const s of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(s, () => child.kill(s));
child.on("error", (e) => stop(`The server didn't start (${e.message}).`));
child.on("exit", (code, signal) => process.exit(signal ? 1 : (code ?? 1)));
