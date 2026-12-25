// node --test tests/settings.test.mjs : unclear settings must stop the server or mean read-only.
import { test } from "node:test"; import assert from "node:assert"; import { spawnSync } from "node:child_process";
import { folderProblem, serverEnv } from "../scripts/settings.mjs";
const F = "/my-files/Claude";
for (const f of ["", undefined, "${user_config.folder}", "/", "/my-files", "/my-files/", "/my-files/a/..", "/my-files//a", "/my-files/a/", "/my-files/a:/my-files", "/my-files/a;b", "/photos/x", "/my-files/a ", "/my-files/a\\b", "/my-files/a\nb"])
  test("refused folder: " + JSON.stringify(f), () => { assert.ok(folderProblem(f)); assert.throws(() => serverEnv({ ONE_FOLDER_DRIVE_FOLDER: f })); });
for (const f of [F, "/my-files/a/b c", "/my-files/crème"]) test("good folder: " + f, () => assert.equal(folderProblem(f), undefined));
for (const [v, mode] of [["true", "full"], ["false", "readonly"], ["", "readonly"], [undefined, "readonly"], ["TRUE", "readonly"], ["${user_config.allow_changes}", "readonly"]])
  test(`allow_changes ${v} means ${mode}`, () => assert.equal(serverEnv({ ONE_FOLDER_DRIVE_FOLDER: F, ONE_FOLDER_DRIVE_ALLOW_CHANGES: v }).PROTON_DRIVE_MODE, mode));
test("settings that widen a limit are dropped or fixed", () => {
  const e = serverEnv({ ONE_FOLDER_DRIVE_FOLDER: F, PROTON_DRIVE_REMOTE_ROOTS: "/my-files", PROTON_DRIVE_MODE: "full", PROTON_DRIVE_APPROVAL: "model", PROTON_DRIVE_TOOL_TIER: "all", PROTON_DRIVE_SYNC_PATH: "/x", PROTON_DRIVE_OCR: "1" });
  assert.deepEqual([e.PROTON_DRIVE_REMOTE_ROOTS, e.PROTON_DRIVE_MODE, e.PROTON_DRIVE_APPROVAL, e.PROTON_DRIVE_TOOL_TIER, e.PROTON_DRIVE_SYNC_PATH, e.PROTON_DRIVE_OCR], [F, "readonly", "human", "core", undefined, undefined]);
});
test("the log setting is passed on", () => assert.equal(serverEnv({ ONE_FOLDER_DRIVE_FOLDER: F, PROTON_DRIVE_AUDIT_LOG: "/tmp/log" }).PROTON_DRIVE_AUDIT_LOG, "/tmp/log"));
test("the start script stops on a bad folder", () => { const r = spawnSync("node", ["scripts/start-server.mjs"], { env: { PATH: process.env.PATH, ONE_FOLDER_DRIVE_FOLDER: "/my-files" }, encoding: "utf8" }); assert.equal(r.status, 1); assert.match(r.stderr, /one-folder-drive: /); });
