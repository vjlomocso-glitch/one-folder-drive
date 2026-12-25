// node --test tests/guard.test.mjs : feeds the hook script the same JSON Claude Code sends.
import { test } from "node:test"; import assert from "node:assert"; import { spawnSync } from "node:child_process";
const run = (tool_input, tool_name = "Bash") => { const r = spawnSync("node", ["scripts/guard.mjs"], { input: typeof tool_input === "string" ? tool_input : JSON.stringify({ hook_event_name: "PreToolUse", tool_name, tool_input }), encoding: "utf8" }); assert.equal(r.status, 0, r.stderr); return r.stdout ? JSON.parse(r.stdout).hookSpecificOutput.permissionDecision : "none"; };
const refused = [
  "proton-drive filesystem list /my-files", "~/.local/bin/proton-drive version", "PROTON_DRIVE_CREDENTIALS_STORE=pass proton-drive fs list /",
  "cd /tmp && proton-drive version", "bash -c 'proton-drive version'", "$(command -v proton-drive) version", "echo version | xargs proton-drive",
  "timeout 30 proton-drive version", "P=proton-drive; $P version", "node server/node_modules/proton-drive-mcp/dist/cli.js approve ABC",
  "proton-drive-cli approve ABC123", "npx -y -p proton-drive-mcp proton-drive-cli approve ABC", "npx proton-drive-mcp", "cd plugin/node_modules/proton-drive-mcp && node dist/cli.js approve X",
  "proton''-drive version", "prot\\on-drive version", "\"proton-drive\" version", "~/.local/bin/proton-dr* version", "sudo proton-drive version",
  "find ~/.local/bin -name proton-drive -exec {} version \\;", "bash <<'X'\nproton-drive version\nX", "echo 'proton-drive version' | sh", "python3 -c \"import subprocess; subprocess.run(['proton-drive','version'])\"",
  "ls; if true; then proton-drive version; fi", "ln -s ~/.local/bin/proton-drive /tmp/pd", "cp ~/.local/bin/proton-drive /tmp/pd && /tmp/pd version", "echo \"$(proton-drive version)\"", "echo `proton-drive version`",
  "cat <<X\n$(proton-drive version)\nX", "(proton-drive version)", "true&&proton-drive version", "proton-\\\ndrive version", "command proton-drive version", "exec proton-drive version", "cat <(proton-drive version)", "npm exec proton-drive-cli approve A",
  "mv ~/.cache/proton-drive-mcp/approvals/pending/A ~/.cache/proton-drive-mcp/approvals/approved/A",
];
const allowed = [
  "ls -l ~/.local/bin/proton-drive", "which proton-drive", "command -v proton-drive", "grep -rn 'proton-drive' PLAN.md", "echo 'proton-drive is installed'",
  "git log --oneline --grep=proton-drive", "git commit -m \"Explain proton-drive limits\"", "cat plugin/node_modules/proton-drive-mcp/README.md | head -5", "npm view proton-drive-mcp version", "sha256sum ~/.local/bin/proton-drive",
  "cat > notes.md <<'X'\nRun proton-drive auth login; then proton-drive version.\nX", "node --version", "python3 script.py # like proton-drive", "cd ~/proton-drive/ && ls", "cat proton-drive.md", "npm test 2>&1 | tail -5",
  "node --check plugin/scripts/guard.mjs", "find . -name 'proton-drive*'", "bash tests/ask.sh", "ls plugin/node_modules/proton-drive-mcp/dist", "", "curl -s https://proton.me/drive", "for f in *.md; do wc -l \"$f\"; done",
];
for (const c of refused) test("refused: " + JSON.stringify(c), () => assert.equal(run({ command: c }), "deny"));
for (const c of allowed) test("allowed: " + JSON.stringify(c), () => assert.equal(run({ command: c }), "none"));
test("write into the approvals folder", () => assert.equal(run({ file_path: "/home/x/.cache/proton-drive-mcp/approvals/approved/A" }, "Write"), "deny"));
test("ordinary write", () => assert.equal(run({ file_path: "/home/x/proton-drive.md" }, "Write"), "none"));
test("broken input that names the tool", () => assert.equal(run("{oops proton-drive"), "deny"));
test("broken input", () => assert.equal(run("{oops"), "none"));
