# Known problems and what was tested

## Tested once, in December 2026

On one laptop: Ubuntu 26.04, Node 22.22, Proton's tool 0.9.0, Claude Code 2.1.356, a Proton test account.

| What | Result |
|---|---|
| Twelve odd files (empty, 5 MB, accents, emoji, very long names) sent up and back | identical |
| Calls outside the folder or on the whole account | 14 of 14 refused, and 5 of 5 changes |
| Direct calls to Proton's tool in new Claude sessions | 10 of 10 refused, while 10 of 10 ordinary commands worked |
| Upload, rename, move and trash inside the folder, with changes on | worked |
| Overwriting with nobody there to approve | refused |
| Installing in a new folder by following the readme | worked, apart from the sign-in, which was already done |

After that this copy was cleaned up for publishing. The code changed in one place: `PROTON_DRIVE_AUDIT_LOG` is now passed on to the server, so that every call can be logged. That wasn't tried against a real account. The setup check's tests were rewritten to use a stand-in for Proton's tool.

## Known problems

1. **Approving an overwrite is untested**, including the command in the readme.
2. **The settings screen is untested.** The skills send people to `/plugin` to choose the folder. All tests used a settings file.
3. **The server's sign-in check looks at /my-files**, outside the chosen folder. It reads only that folder's details, and shows Claude only "signed in" or not.
4. **The guard has gaps.** A script file, a name put together while the command runs, or reading the saved sign-in gets past it. It also refuses some harmless commands, such as copying Proton's tool.
5. **Downloads can go to almost any local folder** Claude names. See [server-notes.md](server-notes.md).
6. **Claude sometimes tries `/` first**, is refused, and then uses the right folder.
7. **There's no one-step install.** The plugin isn't in a marketplace and has no icon. Its server is installed inside the plugin's folder, so an update might remove it.
8. **It's slow.** Each signed-in command takes about 4 seconds.

## If you carry on from here

- Add a setting for one local folder, passed on as `PROTON_DRIVE_LOCAL_ROOT`. Refuse `/`, the home folder, and the places the server protects by itself.
- Add a setting for where the sign-in is kept, so nobody has to export a variable in every terminal.
- Teach the guard to refuse commands that open the saved sign-in.
- Make a marketplace file, so one command installs it.
