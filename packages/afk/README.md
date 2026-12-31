# AFK 2.0 — Fieldwork

> **This checkout contains AFK 2.0.** For the previous AFK behavior, install a
> version before 2.0 or fork its tagged source from the
> [pre-2.0 releases](https://github.com/logbookfordevs/ai-field-kit/releases).

A local web workspace for the skills and tools you use with coding agents.
Runs on macOS and Linux with Node.js 20 or newer. Your library and its backup need Git.

AFK 2.0 is released. Build this checkout to try changes listed under **Next Release**
in the [changelog](../../CHANGELOG.md) before they are published.

```sh
pnpm afk:build
node packages/afk/dist/index.js
```

AFK opens a local web app with Skills, Agent rules, Tools, Settings and Backup. Nothing is published online.
Use **Exit AFK** in the header to stop the local server. Exiting preserves saved
configuration and skill activation; the browser tab shows a closed screen.

## Your library

Your skills, packs, tools, bookmarks, invocation choices and agent rules live in a library:
a Git repository at `~/.afk/library` where every change is one save. Start one from the app
(**Start a new library**) or from a terminal; **Backup** then sends it to a private GitHub
repository or any Git remote, and **Restore my library** brings it back on a new machine.
The Skills page has the tabs **Core**, **Packs**, **This machine only**, **Try later** and
**To review**. See the [library guide](../../docs/kit.md).

```sh
afk library init [--apply]
afk library confirm
afk library connect <owner/repo | url> [--run-tools <id,id|all>]
```

```sh
afk add <repository> [--skill <name>]... [--core | --pack <name> | --here | --later]
afk kit
afk kit add <skill>... [--pack <name>] [--source <repo>]
afk kit drop <skill> [--pack <name>]
afk kit keep <skill>
afk kit follow <repo>
afk kit check
```

A Core skill missing on this machine installs from its own row. A tool can list the skills it installs in `provides`; the kit tracks the
tool, and those skills update through the tool's own command.

Skills installed outside AFK appear in To review. Send each to Core, a
pack, or **This machine only**, or remove it. Skills without a repository source can't go to Core.

### Packs

Create a shared group from local skills or a repository. Skills CLI prepares
repository contents in a private temporary workspace; only selected members are
kept under `~/.agents/skills/.disabled/`. Existing skill availability is preserved.

Choose Global or a project beside a pack's button. Turning it on adds
symlinks on that scope's `.agents/skills` and `.claude/skills` discovery paths.
Turning it off removes AFK-owned exposure, preserving other pack owners and existing
user files. A pack that is on can be edited without turning it off. Stored
instructions remain available for reading.

```sh
afk packs use <pack-id>
afk packs enable <pack-id> 'Project name'
afk packs disable <pack-id> 'Project name'
```

`afk profiles` is an alias. Use the pack identifier shown in the app’s copied command; it is not necessarily
the display name. `use` prints every member's instructions and resource directory for an agent to
read. It does not turn skills on, register a slash command, or inject another chat.

### Move from stacks

> **Breaking:** settings are now version 2, which older AFK versions reject. Update AFK on
> every machine that shares a settings file.

A settings file that still has stacks can be read but not changed until you migrate. Run
`afk migrate` for a dry run, or use the app's **Move to your kit** screen. Choose the stack
that becomes Core with `--core <stack-id>`; the others become packs. Add `--apply` to write.
Your old file is kept permanently as `~/.afk/backups/pre-kit-*.json`; copy it back over
`settings.json` to undo. Skill files are never moved. See the
[guide](../../docs/kit.md#move-from-stacks).

## Skills

Filter by name, and inspect, edit, update or delete each skill from its row. Choose Manual
or Automatic invocation; AFK writes Claude frontmatter and Codex's `agents/openai.yaml`
policy, and reapplies the choice after every install, update, restore, edit and tool run.
A project's view lists only that project's own skills, which are always on. Automatic
discovery token estimates are rough text-length estimates, not tokenizer counts or billing.

**Update all**, or Update on one row, runs the protected Skills CLI workflow:
updates are staged in isolation and preserve availability and invocation settings.
Progress, output and cancellation are available in the dialog.
`afk skills update [name] -g` or `afk skills update [name] -p <project>` uses the same
workflow. Only installations tracked by Skills CLI can update. Skills a tool provides update
through the tool.

**Automatic skill updates** in Settings runs that same update for Global skills daily or
weekly at a local time you choose. It runs only while AFK is open; a run missed while AFK was
closed happens shortly after it starts. The schedule is stored per machine in
`~/.afk/skill-update-schedule.json`, with the last automatic result and its output.

Select skills for bulk enable, disable, invocation or deletion. Deletion reviews
stored files and links before a second click confirms removal. Packs that are on
and other scopes remain protected; packs that are off keep their members
and repository packs can restore missing members when turned on.
**Claude sharing** links the scope’s Claude skills folder to its canonical agents
folder; disconnecting removes only that folder link, preserving the stored skills.

## Try later

The Try later tab keeps repository bookmarks. Save one for all skills or use **Choose skills** to find and
select specific names. Search retains your selections. Copy an install
command or a sequential install-all script; each command respects the bookmark’s
selection. Choose a destination and agent when generating commands.
Adding and removing bookmarks do not install or uninstall skills. Create pack opens
a draft using the saved selection, or all current discovered members, while keeping the bookmark.

Packs and Core can be shared as a manifest. **Import pack** accepts pasted JSON or a direct
HTTPS manifest URL and shows a review before saving. **Export JSON** publishes a pack or
Core. **Refresh from its link** reviews remote changes before replacing saved edits and does
not update installed skills. See the [publisher schema and example](../../docs/kit.md#share-a-pack-with-a-manifest).

## Tools

Tools are always global. Save a name, install command, optional update command, and
optionally the skills the tool provides. An empty update command reuses install. Run explicitly from your home folder and
inspect the exit status and output. Install all and Update all review commands
and run them sequentially, reporting failures while continuing with other tools.
Keep the tab open for the batch to finish. Removing an entry does not uninstall the tool.

## Agent rules

Edit one `AGENTS.md` and supporting Markdown, saved in your library. Type `{{` to
insert a reference. Save keeps the local document; Sync previews and applies saved
rules to Codex, Claude or custom file destinations. Existing instructions outside
AFK's marked region are preserved. Backups, conflict review and explicit replacement
protect edits made by other tools. Broken markers and missing references block sync.

Your backup carries the rules to another machine. AFK does not fetch remote
rules or automatically apply changes. Running agents may need a new conversation
to pick up changed instructions.

## Settings

Settings shows your library, the projects AFK manages, the agent folders your skills are
linked into (`~/.agents/skills` always, Claude Code by default, plus other agents and
custom folders), and automatic skill updates. Before you start a library, AFK keeps
reading the `settings.json` it used before, including a location chosen in an earlier
version.

```sh
AFK_SETTINGS=/path/to/settings.json afk
afk start --no-open
afk settings export /path/to/export.json
```

## Manage from your agent

The bundled `afk-cli` skill complements the web app. Run `afk guide` to retrieve
its absolute `SKILL.md` path, then ask your agent to read it. The command works
without a browser or configured settings; installing the skill separately is optional.

Agents can edit simple definitions using `afk settings schema`, validate a
candidate with `afk settings validate`, and inspect local consistency with
`afk doctor --json`. Doctor never repairs files or runs commands automatically.

`afk manage describe` lists the shared operations. Run a selected operation with
`afk manage <operation> --input <JSON file|->` for pack preparation, activation,
the kit, invocation, tools, rules preview/sync, and portable imports. These run without a
browser and return JSON. See the [agent guide](../../docs/agents.md) for payloads,
skill installation, and preservation rules.

Old setup/catalog/rules/hooks/MCP/custom-agent orchestration commands are outside
this CLI's scope. Previous behavior remains in released changelog entries and Git history; existing
user files are not automatically migrated or removed.

## More documentation

- [Settings and physical storage](../../docs/settings.md)
- [Agent management and CLI workflows](../../docs/agents.md)
- [Development and release boundaries](../../docs/development.md)
- [Product specification](../../docs/specs/afk-pivot.md)

## Development

From the repository root:

```sh
pnpm afk:build
node packages/afk/dist/index.js --foreground --no-open
pnpm afk:typecheck
pnpm afk:test
```

The server binds loopback and requires a per-session token for local APIs.

## Update AFK itself

Run `afk update` to rerun the hosted release installer and install the latest AFK
release. `afk update --dry-run` prints the command without running it. This is
separate from updating installed skills and works without reading AFK settings.

## Start, stop and status

```sh
afk            # same as afk start
afk start
afk status
afk restart
afk stop
```

`afk` and `afk start` run AFK in the background and open it in your browser. If it
is already running, they open the running app instead of starting another. Add
`--no-open` to start without opening a browser. Status shows the URL, process ID,
resident memory (RSS) and log location. Stop gracefully closes the background
instance. Runtime records and logs stay under `~/.afk/`, separate from your library.
**Exit AFK** can close the background server from the app; closing the browser tab
leaves it running. `afk restart` uses the running server's current port and settings
path, even if your terminal's `AFK_SETTINGS` changed. To switch via `AFK_SETTINGS`,
stop and start explicitly.

`afk --foreground` runs AFK attached to the terminal instead; Ctrl+C or **Exit AFK**
closes it. `afk --background` still works for scripts: it starts in the background
without opening a browser.

### Choose a fixed port

```sh
afk start --port 4310
afk --foreground --port 4310
```

With `--port`, the app uses `http://127.0.0.1:4310`. Without it, AFK picks an
available port. Ports must be integers from 1 to 65535; an occupied port causes
an error rather than a fallback. Browser-blocked ports such as 6666 are rejected
before starting; choose a web port such as 4310 or 8080. If the background instance already uses another
port, run `afk stop` before starting with your chosen port. The port is a launch
option, not a saved setting.

`afk status` reports the server’s current resident RAM in MiB, including Node.js
and native allocations. It excludes the browser tab and child tool processes.
Older running servers show memory as unavailable until restarted after updating.
`afk restart` is available in AFK 2.0.3 and newer.

### Install a curated pack (2.0.6+)

Run `afk install https://example.com/stack.json` to review a version 1 manifest,
choose an agent and destination, save it as a pack in your kit, and install its
selections through Skills CLI. The saved pack remains on installation failure;
reload an open app to see it. A manifest that selects one skill from two sources is rejected.
For automation: `afk install example.com/stack.json --agent codex -g --yes`.
Use `-p <folder>` for a project without registering it in AFK. No web
app is required. See [direct installation](../../docs/kit.md#install-directly-from-a-manifest)
for limits, partial failures, and npm/local-checkout invocation. This command requires AFK 2.0.6 or newer.

**Install** on a Try later bookmark opens **Install skills** for that repository,
with the bookmark's saved selection ticked. Use **Select all** there to install
every skill the repository has. Saved selections and packs retain their explicit
members.

For a GitHub branch containing `/`, use a source reference such as
`https://github.com/owner/repository#feat/my-branch`. Skills CLI interprets
`/tree/feat/my-branch` as branch `feat` and folder `my-branch`; AFK explains this
ambiguity without changing your source.
