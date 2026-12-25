---
name: setup
description: Set up, check or fix the one-folder-drive plugin. Use when its Proton Drive tools are missing, the user isn't signed in, or the folder isn't found.
---

# Set up one-folder-drive

Run the check. Keep the folder in single quotes, and write any `'` inside it as `'\''`:

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/check.mjs" '${user_config.folder}'
```

It changes nothing in Drive. If `node` isn't found, the user needs to install Node 22 or later first.

Tell the user the first problem and its fix in plain words, wait until it's fixed, then run the check again. Rules:

- **Installing**: ask first. For the server, run `npm ci --ignore-scripts` in `${CLAUDE_PLUGIN_ROOT}`. The user installs Proton's Drive tool.
- **Signing in**: only the user does this, in their own terminal, with `proton-drive auth login`. Never ask for a password or code, and never sign in or out for them.
- **Folder**: the user chooses it in `/plugin`, under one-folder-drive.

When everything is ready but the `drive` tools are missing, ask the user to restart Claude Code.
