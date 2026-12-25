# proton-drive-mcp 1.14.2: what the code does

Found by searching all of `dist/` for calls that start processes, use the network or write files, and reading the main ones (not every line of every file). Then checked by running it under strace.

## Starts a process
- `utils/subprocess.js`: Proton's `proton-drive` (PROTON_DRIVE_BIN, then PATH, then ~/.local/bin, /opt/homebrew/bin, /usr/local/bin). Arguments go as a list, no shell. Used for nearly everything.
- `utils/init.js`: its own `cli.js doctor`, only for the setup command.
- `utils/contentKey.js`: `security` (macOS) or `secret-tool` (Linux), only with the content index on.
- `utils/macDialog.js`: `osascript` approval window, macOS only.
- `services/ocr.js`: OCR programs, only with PROTON_DRIVE_OCR on.
- `services/content.js`: a worker thread (not a process) to read documents.

## Opens a network connection
- None. No fetch, http, https, net, dns or WebSocket in `dist/`. Web addresses appear only in help texts. All traffic is made by Proton's own tool.
- The server also runs `proton-drive version` when it starts, and Proton's tool goes online for that (the likely reason is its update check).

## Writes files
- `services/content.js`, `services/analytics.js`: temporary folders `pdmcp-*` in the temp folder, removed after use. `utils/tempSweep.js` clears old ones at start.
- `utils/approvalStore.js`, `utils/undoJournal.js`: ~/.cache/proton-drive-mcp/approvals and /undo (changes only).
- `services/walkIndex.js` and the content index: ~/.cache/proton-drive-mcp, only when turned on.
- `utils/audit.js`: only with PROTON_DRIVE_AUDIT_LOG.
- `utils/syncfs.js`: only with PROTON_DRIVE_SYNC_PATH.
- `utils/claudeConfig.js`: the Claude Desktop config, only for the setup command with `--write`.
- Downloads: written by Proton's tool to the folder the caller gives.

## Measured (strace, 2 runs, 8 + 16 calls)
- Network sockets opened by the server process: 0. All were opened by `proton-drive`, on ports 53 and 443. The addresses were not looked up.
- Files written by the server: only the temporary read folders, gone afterwards.
- 14 calls outside the folder or on the whole account were refused, and 2 changes were refused by readonly. In that run `proton-drive` started twice, never opened the saved sign-in, and matches the server's start-up checks in the code.

## To remember
- PROTON_DRIVE_WALK_CONCURRENCY=1 is needed to keep a search to one command at a time (default 12). `drive_auth_status` still runs two at once.
- Each signed-in command takes about 4 seconds here. A read or a list can start more than one.
- The folder limit is a check on the path inside the server. It does nothing if Claude calls `proton-drive` directly, which is why the plugin has a guard.
- A download can write to local folders anywhere, except places the server protects, such as `~/.ssh` and `.env` files; the folder limit covers only the Drive side. `PROTON_DRIVE_LOCAL_ROOT` can limit the local side, but it replaces that protected list, and this plugin doesn't pass it on.
- An empty `PROTON_DRIVE_MODE` means full access and an empty folder list means the whole Drive. That is why `scripts/settings.mjs` refuses unclear settings.
