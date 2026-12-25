// PreToolUse hook: refuses commands that would run Proton's tool, or the server's own command line, directly.
// It reads the command text only. It stops ordinary and careless ways around the folder limit; it is not a sandbox:
// a script file, or a name put together at run time, gets past it.
import { fileURLToPath } from "node:url";
import { realpathSync } from "node:fs";

// The program's name as a whole word: not proton-drive-mcp, proton-drive.md or a folder called proton-drive/.
const NAME = /(?<![\w.-])proton-drive(?:-cli)?(?:\.exe)?(?![\w\/-]|\.\w)/i;
const GLOB = /(?<![\w-])prot[\w-]*[*?[{]/i; // proton-dr*
const SERVER = /proton-drive-mcp\/(?:dist\/)?(?:cli|index)(?:\.js)?\b|\b(?:npx|bunx|pnpx|dlx|exec)\b[^;|&\n]*\bproton-drive-mcp\b|\bcli\.js\s+approve\b/i;
const APPROVALS = /proton-drive-mcp\/+approvals/i;

const READERS = new Set(("ls cat head tail wc file stat grep egrep fgrep rg echo printf sha1sum sha256sum sha512sum md5sum which type whereis " +
  "readlink realpath basename dirname du test [ [[ cd mkdir git npm man apt-cache dpkg jq diff sort uniq cut tr less sed find ps pgrep command touch true").split(" "));
const RUNNERS = new Set("sh bash zsh dash ksh fish xargs eval source . parallel exec".split(" "));
const KEYWORDS = new Set("if then elif else do while until ! { time".split(" "));

/** Splits a shell command into segments: { words, text } with quotes removed. Substitutions are collected separately. */
export function parse(src) {
  const segments = [], substitutions = [], pending = [];
  let words = [], word = "", has = false, i = 0;
  const endWord = () => { if (has) words.push(word); word = ""; has = false; };
  const endSegment = () => { endWord(); if (words.length) segments.push({ words }); words = []; };
  const closing = (from) => { // end of $( ... ), counting nested parentheses outside quotes
    let depth = 1, q = "";
    for (let j = from; j < src.length; j++) {
      const c = src[j];
      if (c === "\\" && q !== "'") { j++; continue; }
      if (q) { if (c === q) q = ""; continue; }
      if (c === "'" || c === '"') q = c;
      else if (c === "(") depth++;
      else if (c === ")" && --depth === 0) return j;
    }
    return src.length;
  };
  const substitution = () => { // at "$(", "<(", ">(" or "`"; returns true when one was read
    let end;
    if (src[i] === "`") { end = src.indexOf("`", i + 1); if (end < 0) end = src.length; substitutions.push(src.slice(i + 1, end)); }
    else if ("$<>".includes(src[i]) && src[i + 1] === "(") { end = closing(i + 2); substitutions.push(src.slice(i + 2, end)); }
    else return false;
    word += "$()"; has = true; i = end + 1;
    return true;
  };
  while (i < src.length) {
    const c = src[i];
    if (c === "\\") { if (src[i + 1] !== "\n") { word += src[i + 1] ?? ""; has = true; } i += 2; continue; }
    if (c === "'") { let e = src.indexOf("'", i + 1); if (e < 0) e = src.length; word += src.slice(i + 1, e); has = true; i = e + 1; continue; }
    if (c === '"') {
      has = true; i++;
      while (i < src.length && src[i] !== '"') {
        if (src[i] === "\\") { if (src[i + 1] !== "\n") word += src[i + 1] ?? ""; i += 2; continue; }
        if (src[i] !== "<" && src[i] !== ">" && substitution()) continue;
        word += src[i++];
      }
      i++; continue;
    }
    if (substitution()) continue;
    if (c === "#" && !has) { while (i < src.length && src[i] !== "\n") i++; continue; }
    const here = /^<<-?\s*(['"]?)([\w.-]+)\1/.exec(src.slice(i, i + 200));
    if (here && src[i + 2] !== "<") { endWord(); pending.push({ tag: here[2], quoted: here[1] !== "", words }); i += here[0].length; continue; }
    if (c === "\n") {
      endSegment(); i++;
      for (const h of pending.splice(0)) { // the text of a heredoc belongs to the command that reads it
        const body = [];
        while (i < src.length) { let e = src.indexOf("\n", i); if (e < 0) e = src.length; const line = src.slice(i, e); i = e + 1; if (line.trim() === h.tag) break; body.push(line); }
        h.words.push(body.join("\n"));
        if (!h.quoted) for (const m of body.join("\n").matchAll(/\$\(([^)]*)\)|`([^`]*)`/g)) substitutions.push(m[1] ?? m[2]);
      }
      continue;
    }
    if (";|&()".includes(c)) { if (c === "&" && (src[i - 1] === ">" || src[i + 1] === ">")) { i++; continue; } endSegment(); i++; continue; }
    if (c === "<" || c === ">") { endWord(); i++; continue; }
    if (/\s/.test(c)) { endWord(); i++; continue; }
    word += c; has = true; i++;
  }
  endSegment();
  return { segments, substitutions };
}

const mentions = (s) => NAME.test(s) || GLOB.test(s) || SERVER.test(s);

/** Returns why the command is refused, or undefined. */
export function refusal(command) {
  const flat = command.replace(/\\\n/g, "").replace(/['"\\]/g, "");
  if (APPROVALS.test(flat)) return "approval";
  if (!mentions(flat) && !mentions(command)) return undefined;
  const { segments, substitutions } = parse(command);
  if (substitutions.some((s) => mentions(s.replace(/['"\\]/g, "")))) return "direct";
  for (const { words } of segments) {
    let w = words;
    while (w.length && KEYWORDS.has(w[0])) w = w.slice(1);
    const name = (w[0] ?? "").split("/").pop();
    if (RUNNERS.has(name)) return "direct"; // something in this command mentions the tool, and this part runs text
    if (!mentions(w.join(" "))) continue;
    if (!READERS.has(name)) return "direct";
    if (name === "command" && !/^-[vV]$/.test(w[1] ?? "")) return "direct";
    if (name === "find" && w.some((x) => /^-(exec|execdir|ok|okdir)$/.test(x))) return "direct";
    if (name === "npm" && w.some((x) => /^(exec|x|run|run-script|start|explore)$/.test(x))) return "direct";
    if (name === "git" && w.some((x) => x.includes("!"))) return "direct";
  }
  return undefined;
}

const REASONS = {
  direct: "one-folder-drive: refused. Running Proton's Drive tool or the server's command line directly goes around the one-folder limit. Use this plugin's drive tools. If they can't do it, tell the user; they can run the command in their own terminal.",
  approval: "one-folder-drive: refused. Only the user can approve a change, in their own terminal.",
};

function main(raw) {
  let why;
  try {
    const { tool_input: t = {} } = JSON.parse(raw);
    if (typeof t.command === "string") why = refusal(t.command);
    else if (APPROVALS.test(String(t.file_path ?? t.notebook_path ?? "").replaceAll("\\", "/"))) why = "approval";
  } catch {
    if (/proton-drive/i.test(raw)) why = "direct"; // unreadable input that names the tool: refuse
  }
  if (why) console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: REASONS[why] } }));
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let raw = "";
  process.stdin.setEncoding("utf8").on("data", (d) => (raw += d)).on("end", () => main(raw));
}
