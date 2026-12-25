// Turns the plugin's two settings into the server's environment. Anything unclear stops the server or means read-only:
// the server itself treats an empty folder list as "everything" and an empty mode as "full".

export const SERVER_VERSION = "1.14.2";

/** Returns a problem in plain words, or undefined when the folder is fine. */
export function folderProblem(folder) {
  if (typeof folder !== "string" || folder.trim() === "" || folder.includes("${")) return "No folder is chosen yet.";
  if (folder !== folder.trim()) return "The folder has a space at the start or end.";
  if (/[\u0000-\u001f\u007f]/.test(folder)) return "The folder has a character that can't be used.";
  if (/[:;]/.test(folder)) return "The folder can't contain : or ; because the server reads those as a list of folders.";
  if (folder.includes("\\")) return "The folder can't contain a backslash.";
  if (!folder.startsWith("/my-files/")) return "The folder must start with /my-files/ and can't be all of My files.";
  const parts = folder.slice(1).split("/");
  if (parts.some((p) => p === "" || p === "." || p === "..")) return "The folder must be a plain path, without //, . or .., and without / at the end.";
  return undefined;
}

// Settings a person may set themselves: where the tool and its sign-in are, and a log of every call. None of them widens a limit.
const PASSED_ON = ["PROTON_DRIVE_BIN", "PROTON_DRIVE_CREDENTIALS_STORE", "PROTON_DRIVE_AUDIT_LOG"];

/** The server's environment. Every other PROTON_DRIVE_ setting is dropped, so none can widen the limits. */
export function serverEnv(env) {
  const folder = env.ONE_FOLDER_DRIVE_FOLDER;
  const problem = folderProblem(folder);
  if (problem) throw new Error(problem);
  const out = {};
  for (const [k, v] of Object.entries(env)) {
    if (/^(PROTON_DRIVE_|ONE_FOLDER_DRIVE_)/i.test(k) && !PASSED_ON.includes(k)) continue;
    out[k] = v;
  }
  return {
    ...out,
    PROTON_DRIVE_REMOTE_ROOTS: folder,
    PROTON_DRIVE_MODE: env.ONE_FOLDER_DRIVE_ALLOW_CHANGES === "true" ? "full" : "readonly",
    PROTON_DRIVE_APPROVAL: "human",
    PROTON_DRIVE_TOOL_TIER: "core",
    PROTON_DRIVE_WALK_CONCURRENCY: "1",
  };
}
