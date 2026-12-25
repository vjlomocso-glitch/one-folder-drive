# one-folder-drive

> Small AI experiment, released into the public domain (Unlicense). Made by one person working with AI assistants. Anyone may reuse, fork or adapt it. No guarantee of usability, correctness, stability or maintenance. Archived: not accepting changes.
> **Status: Partial**, listing, searching, reading, uploading, renaming, moving and trashing worked on one Ubuntu laptop with a test account; approving an overwrite, the `/plugin` settings screen, macOS and Windows are untested.

A small Claude Code plugin that lets Claude work in **one** Proton Drive folder that you choose. Claude can only read there, unless you allow changes.

This is an unofficial project. It isn't made, checked or supported by Proton or Anthropic. If you try it, use a test account and a test folder first.

The plugin itself is a thin layer: a start script that refuses unclear settings, a guard, a setup check and two skills. The real work is done by [proton-drive-mcp](https://github.com/googlarz/proton-drive-mcp), a community project. If you only want Claude to reach Proton Drive, look there first: it may have moved on since this was written.

## What you need

- Claude Code
- Node 22 or later, with npm
- [Proton's Drive tool](https://proton.me/download/drive/cli/index.html), version 0.8 or 0.9, saved as `~/.local/bin/proton-drive` and executable
- A folder in Proton Drive for Claude. The examples use `/my-files/Claude`; put your own folder in its place.

On Linux without a desktop keyring, Proton's tool can keep your sign-in in [pass](https://www.passwordstore.org). Set that up first, and run this in every terminal where you use the tool or start Claude Code:

    export PROTON_DRIVE_CREDENTIALS_STORE=pass

## Install

Open a terminal in this folder.

1. Install the server that this plugin uses, proton-drive-mcp 1.14.2:

   ```bash
   npm ci --ignore-scripts
   ```

2. Sign in to Proton. Do this yourself; never give Claude your password.

   ```
   proton-drive auth login
   ```

3. Save your settings. `allow_changes` can be `false` or `true`.

   ```bash
   cat > drive-settings.json <<'END'
   {
     "pluginConfigs": {
       "one-folder-drive@inline": {
         "options": { "folder": "/my-files/Claude", "allow_changes": false }
       }
     }
   }
   END
   ```

4. Check the setup. It should end with "Everything is ready."

   ```bash
   node scripts/check.mjs '/my-files/Claude'
   ```

5. Try it:

   ```bash
   claude -p "List my Proton Drive folder" --plugin-dir . --settings drive-settings.json --allowedTools "mcp__plugin_one-folder-drive_drive__drive_list"
   ```

To work with it, start Claude Code like this:

```
claude --plugin-dir . --settings drive-settings.json
```

If something doesn't work, type `/one-folder-drive:setup` in Claude Code.

## What each limit stops, and what it doesn't

| Limit | Stops | Doesn't stop |
|---|---|---|
| **One folder** | The plugin's tools from listing, reading or changing anything outside your folder, and from using the trash list, photos or account | Other programs. Your saved Proton sign-in still opens your whole Drive. |
| **Allow changes: off** | Uploading, renaming, moving, copying and trashing | Downloads, which write files on your computer, in any local folder Claude names |
| **Allow changes: on** | Overwriting a file without your approval, given in your own terminal | Uploading, renaming, moving, copying and trashing inside the folder. The plugin doesn't ask you first; Claude Code's own permission questions still apply. |
| **Left out** | Sharing, public links and permanent deletion: the plugin has no tools for them | |
| **The guard** | Claude from running `proton-drive` or the server's command line directly, in the usual ways | A script file that runs the tool, a name put together while the command runs, or reading the saved sign-in. It reads the command text; it isn't a sandbox. |

Also good to know:

- What Claude reads from your files becomes part of your conversation with Claude, so it leaves Proton's end-to-end encryption.
- A file can contain text that tries to give Claude orders. The folder limit makes that less harmful, but doesn't prevent it.
- The guard also refuses a few harmless commands, such as copying Proton's tool.
- To approve an overwrite, run `node node_modules/proton-drive-mcp/dist/cli.js approve CODE` in this folder, in your own terminal, with the code Claude gives you.

## Credits

- [proton-drive-mcp](https://github.com/googlarz/proton-drive-mcp) by googlarz (MIT licence) does the work between Claude and Proton's tool, including the folder limit and the approvals.
- [Proton's Drive tool](https://proton.me/download/drive/cli/index.html) by Proton does everything with Proton Drive itself. You download it from Proton, under Proton's own terms.

Proton Drive is a Proton product and Claude is an Anthropic product. The names are used here only to say what this works with.

## The files

| Path | What it is |
|---|---|
| `scripts/settings.mjs`, `start-server.mjs` | turn the two settings into the server's environment, and stop on anything unclear |
| `scripts/guard.mjs`, `hooks/hooks.json` | the guard: refuses commands that would go around the folder |
| `scripts/check.mjs` | the setup check |
| `skills/` | what Claude is told: how to use the folder, and how to help with setup |
| `tests/` | run them with `node --test tests/*.mjs`; they need no Proton account |
| `docs/` | what the server does, read from its code, and the known problems |

All tests passed on this copy on Linux. It has not been run against a real Proton account since it was cleaned up; the version before that was (see [docs/known-problems.md](docs/known-problems.md)).

## Licence

This plugin's own files are in the public domain under [the Unlicense](UNLICENSE). proton-drive-mcp and what it depends on are not in this repository: `npm ci` downloads them, under their own licences.
