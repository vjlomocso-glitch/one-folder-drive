// Setup check: node check.mjs "/my-files/Folder". Changes nothing in Drive. Prints one line per check; exit 1 when something needs fixing.
import { spawnSync } from "node:child_process";
import { accessSync, constants, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, dirname, isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";
import { SERVER_VERSION, folderProblem } from "./settings.mjs";

const TOOL_VERSIONS = ["0.8", "0.9"]; // the versions the server was tested with
const PLUGIN = dirname(dirname(fileURLToPath(import.meta.url)));
const folder = process.argv[2] ?? "";

const ok = (m) => console.log(`OK       ${m}`);
const problem = (m, fix) => { console.log(`PROBLEM  ${m}\n         ${fix}`); process.exitCode = 1; return false; };
const notChecked = (m) => console.log(`-        Not checked yet: ${m}`);

function checkNode() {
  const v = process.versions.node;
  return Number(v.split(".")[0]) >= 22 ? (ok(`Node ${v}`), true) : problem(`Node ${v} is too old.`, "Install Node 22 or later.");
}

function checkServer() {
  let v;
  try { v = JSON.parse(readFileSync(join(PLUGIN, "node_modules", "proton-drive-mcp", "package.json"), "utf8")).version; } catch { /* missing */ }
  const fix = `Run in ${PLUGIN}: npm ci --ignore-scripts`;
  if (!v) return problem("The server (proton-drive-mcp) isn't installed.", fix);
  return v === SERVER_VERSION ? (ok(`Server proton-drive-mcp ${v}`), true) : problem(`The server is version ${v}. This plugin needs ${SERVER_VERSION}.`, fix);
}

function findTool() { // looks in the same places as the server
  const usable = (p) => { try { accessSync(p, constants.X_OK); return statSync(p).isFile(); } catch { return false; } };
  const set = process.env.PROTON_DRIVE_BIN?.trim();
  if (set) return usable(set) ? set : undefined;
  const name = process.platform === "win32" ? "proton-drive.exe" : "proton-drive";
  return [...(process.env.PATH ?? "").split(delimiter), join(homedir(), ".local", "bin"), "/opt/homebrew/bin", "/usr/local/bin"]
    .filter((d) => isAbsolute(d)).map((d) => join(d, name)).find(usable);
}

const run = (tool, args) => {
  const r = spawnSync(tool, args, { encoding: "utf8", timeout: 45_000, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 5e6 });
  return { done: r.status === 0, timedOut: r.error?.code === "ETIMEDOUT", out: r.stdout ?? "", text: `${r.stderr ?? ""}\n${r.stdout ?? ""}`.replace(/\x1b\[[0-9;]*[A-Za-z]/g, "") };
};
const DOWNLOAD = "https://proton.me/download/drive/cli/index.html";

function checkTool() {
  const tool = findTool();
  if (!tool) return problem(process.env.PROTON_DRIVE_BIN ? "PROTON_DRIVE_BIN doesn't point to a program that can run." : "Proton's Drive tool (proton-drive) isn't installed, or isn't where Claude looks.", `Install it from ${DOWNLOAD} and put it in ~/.local/bin.`);
  const r = run(tool, ["version"]);
  const v = /Proton Drive CLI\s+\S*?(\d+\.\d+)(\.\d+)/.exec(r.text);
  if (!v) return problem(`${tool} didn't say which version it is.`, `Check that it is Proton's Drive tool. Get it from ${DOWNLOAD}`);
  if (!TOOL_VERSIONS.includes(v[1])) return problem(`Proton's Drive tool is version ${v[1]}${v[2]}. This plugin was tested with ${TOOL_VERSIONS.map((x) => x + ".x").join(" and ")}.`, `Get a tested version from ${DOWNLOAD}`);
  ok(`Proton's Drive tool ${v[1]}${v[2]} (${tool})`);
  return tool;
}

function checkFolderSetting() {
  const p = folderProblem(folder);
  return p ? problem(p, "Choose the folder in /plugin, under one-folder-drive, for example /my-files/Claude.") : (ok(`Folder setting ${folder}`), true);
}

function checkDrive(tool) {
  const r = run(tool, ["filesystem", "info", folder, "--json"]);
  if (r.done) {
    ok("Signed in to Proton Drive");
    let type;
    try { type = JSON.parse(r.out).type; } catch { /* below */ }
    if (type === "folder") return ok(`The folder ${folder} exists`), true;
    return problem(type ? `${folder} is a ${type}, not a folder.` : `Proton's Drive tool gave an unclear answer about ${folder}.`, "Choose a folder in /plugin, under one-folder-drive.");
  }
  if (/need to login|not (?:logged in|authenticated)|session (?:has )?expired|please log ?in/i.test(r.text)) return problem("You aren't signed in to Proton Drive.", "In your own terminal, run: proton-drive auth login");
  if (/node not found/i.test(r.text)) {
    ok("Signed in to Proton Drive");
    return problem(`The folder ${folder} doesn't exist in Proton Drive.`, "Create it in Proton Drive, or choose another one in /plugin. Capital letters matter.");
  }
  const line = r.text.split("\n").map((l) => l.trim()).find((l) => l && !/^=+$/.test(l)) ?? "no message";
  return problem(r.timedOut ? "Proton Drive didn't answer in 45 seconds." : `Proton's Drive tool failed: ${line.slice(0, 200)}`, "Check the internet connection, then run this again. On Linux without a desktop keyring, PROTON_DRIVE_CREDENTIALS_STORE=pass must be set before Claude Code starts.");
}

checkNode();
checkServer();
const tool = checkTool();
const folderOk = checkFolderSetting();
if (tool && folderOk) checkDrive(tool);
else notChecked("sign-in and whether the folder exists.");
console.log(process.exitCode ? "\nFix the first problem above, then check again." : "\nEverything is ready.");
