# Changelog

This changelog tracks meaningful updates by version and date.

## How We Use This File

- Keep unreleased work in `## Next Release`; when a batch feels complete, move it into a versioned section like `## v0.5.0 - 2026-05-19`.
- Prefer reader-focused summaries over raw commit messages.
- Group bullets by area when helpful: profiles, skills, sources, tools, settings, and docs.
- Skip trivial noise. Record changes that affect how someone uses, configures, or trusts AFK.

## Next Release

## v2.2.9 - 2026-12-31

### Changed

- **Linux is documented as supported,** alongside macOS. The READMEs and the website list what AFK needs.

### Fixed

- **`afk stop --force` works on minimal Linux systems** such as Alpine and Debian slim, where AFK could not recognize its own server and refused to stop it.
- **`afk stop` and `afk restart` no longer wait for a server that already exited** in a Linux container without an init process.

## v2.2.8 - 2026-12-18

### Added

- **A pack can follow its project.** Save a `Project: <name>` pack with `follow: true` and no skill list: its members are the project's own skill folders, so skills added to or removed from the project join or leave the pack, even while it is on. Members sync on `state`, turning the pack on, `pack/read`, the new `pack/sync`, and `afk packs use|enable|disable`. Names that a Global copy or another pack already claims are left out and listed in `packFollowSkipped`; the Packs screen shows the pack as following the project, with members changed only there.

### Fixed

- **CI audit passes again** with `semver` 6 pinned past GHSA-rfgr-cjwv-66j6 in lint tooling.

## v2.2.7 - 2026-12-11

### Added

- **Your own description for a project skill.** `afk manage skill/description` takes a project `scope`. The description is kept in this machine's settings, so only `SKILL.md` changes in the project, and AFK puts it back after updating or installing that project's skills, flagging a new description from the repository as it does for stored skills.
- **A pack from a project's own skills.** A pack source of `Project: <name>` links Global to that project's skill folders, so other projects can use them while the project stays their only home. Nothing is copied or downloaded, Global refuses changes and updates that would write into the project, and `state` (`packMembersMissing`) and `afk doctor` say why a member is missing on a machine without the project. The Packs screen shows these members as linked from the project, with nothing to download, and won't turn the pack on while one is missing.
- **`afk manage skills/reapply`** puts a scope's saved invocation choices and project descriptions back after Skills CLI ran outside AFK.

### Fixed

- **Update works for skills Skills CLI installed in place,** such as `afk-cli` kept on this machine, instead of failing with “missing from this scope”. Update all now includes them too.

## v2.2.6 - 2026-12-09

### Added

- **Write your own description for a stored skill and keep getting its updates.** The skill editor's Description section saves a description that AFK puts back after every update, reinstall or adopted reinstall, while the skill's instructions, references and scripts keep updating. A new description from the repository is shown until you keep yours or switch to it. Use it to shorten long descriptions so skills can stay automatic.

## v2.2.5 - 2026-12-02

- App: `afk` and `afk start` now open on a stable `http://127.0.0.1:4310` so the URL can be bookmarked, falling back to a free port only when 4310 is taken.
- Security: patched `cross-spawn`, `minimatch` and `ws` dependency advisories.

## v2.2.4 - 2026-11-20

### Added

- **The Skills discovery estimate shows how close each agent is to its skill list cap.** The estimate still shows tokens; its details now also show characters for Claude and Codex, a meter, and what happens over the cap. Pick each agent's context window (200k, 400k or 1M) and the cap follows it: 1% of the window for Claude, 2% for Codex up to 40,000 characters. AFK remembers the choice and starts at 1M for Claude and 400k for Codex. Only skills that are on and may start automatically count.

### Fixed

- **A skill AFK already stores can be placed again after Ask me again,** in Core or on this machine, instead of failing.

## v2.2.3 - 2026-11-16

### Fixed

- **Skills that moved or came from a pack can be checked for updates again.** AFK used to keep only a skill's repository when it moved between your library, a pack and this machine, so Skills CLI skipped it and it never updated. A skill now keeps its repository, its path in it and its version wherever it is stored, and adopting a skill to this machine records them too.
- **Skills AFK couldn't check are named instead of skipped quietly.** The update result says `Updated; N could not be checked` and lists them. A skill with a known path but no known version is downloaded once and compared, and its real version is saved, so later updates stay quiet.
- **Pack skills record where they sit in their repository** when they are downloaded. Pack skills downloaded before this update only have their repository on record; add them again from their repository, or turn their pack off and on after deleting them, to make them updatable.

## v2.2.2 - 2026-11-10

### Fixed

- **Updating a selection skips the skills that can't update, and the rest still update.** One uploaded skill, a tool skill or a skill you kept your own version of used to stop the whole update with a message that didn't name it. Those are now named under "Skipped" in the output; the update fails only when nothing selected can update.
- **A finished update stays on screen.** The dialog used to reset as soon as the update ended, so its result and details vanished. It now keeps the outcome until you close it, and a failure shows its reason with the output already open.

## v2.2.1 - 2026-11-10

### Changed

- **Installing just installs.** Pick skills from a repository or an upload and click **Install**; there is no destination to choose. New skills are on for your agents here and wait in **To review**, the same place skills installed outside AFK go, until you decide whether each belongs in Core, a pack or This machine only. **Install into** a project still works as before. Skills already installed are shown with where they live and can't be ticked, and **Select all new** picks only the rest. Saving a repository to Try later is its own action in Sources.

- **Move is named by what it does.** A pack skill's menu reads **Also add to Core…** and a Core skill's **Also add to a pack…**, since both keep the skill where it is; This machine only skills keep **Move to…**.

### Fixed

- **Moving a skill to Core now moves its files into your library, so it is backed up.** Moving a This machine only skill, or a pack skill, to Core used to update the Core list but leave the files outside the library. Moving a This machine only skill into a pack now moves its files into the pack's storage too.
- **Installing to This machine only no longer marks a Core or pack skill as This machine only as well.**
- **A skill in Core and a pack shows both, and can be dropped from either.** Skills read only "Core" for it and offered only **Drop from Core**, so it couldn't leave the pack. It now reads "Core · also in Creative Web Design", the menu offers a drop for each place, and **Also add to a pack…** lists only packs it isn't in yet.
- **Dropping a skill from Core takes it out of your library.** Its files used to stay there, so the Skills list kept showing it as Core until you reloaded, and the backup kept it. It now stays on this machine and waits in To review. Dropping a skill left over this way again tidies it up.

## v2.2.0 - 2026-11-10

### Breaking

- **`afk` now starts in the background.** `afk` and the new `afk start` run AFK in the background and open it in your browser, or open the running app if it is already up. Use `afk --foreground` for the old attached mode, where Ctrl+C closes it. `afk --background` still works for scripts and doesn't open a browser.
- **Your library replaces the portable settings file.** Start one with **Start a new library** (first run, Backup or Settings) or `afk library init --apply`. AFK shows what will move first, then moves your Core skills into `~/.afk/library`, a Git repository with one save per change, and links them back where your agents look. The originals are kept in `~/.afk/library-backups` until you run `afk library confirm`. A settings location chosen in an earlier version still loads until then.
- **Retired:** AFK folder ZIP export and import, settings JSON import and export in the app, choosing or moving the settings location (**Move current setup here**, **Load existing setup**), the `~/.afk/backups` rotation with `afk settings backups` and `afk settings restore`, Kit sync and `afk sync`, and the Global `~/.claude/skills` folder link. Backup and restore replace them, and Agent folders link Claude Code. The operations `kit/sync`, `bundle/export`, `bundle/preview`, `bundle/import`, `workspace`, `location` and `import` are gone. A pre-kit copy in `~/.afk/backups/pre-kit-*.json` stays; copy it back over `settings.json` to undo a migration.
- **Update the `afk-cli` skill your agents load** with `afk skills update afk-cli -g`, so it describes the library instead of the retired commands.

### Added

- **Backup.** Connect the library to a private GitHub repository (created with the GitHub CLI) or any Git remote. Every change is saved on your machine at once; AFK sends waiting saves to the remote once a day at 22:00, skips a day it can't (AFK closed, an edit made outside AFK waiting, a failed push), and **Back up now** sends them any time. It lists every save and lets you go back to an earlier one as a new save. **Needs attention** lists edits made outside AFK and skills Skills CLI replaced, each with its own choice.
- **Restore my library** on a new or wiped machine, or `afk library connect owner/repo`. AFK checks the repository, links your Core skills, applies your agent folders and Manual/Automatic choices, keeps different local copies in a dated folder, and lists your tools for you to run.
- **Agent folders** in Settings. `~/.agents/skills` is always linked and Claude Code is on by default; switch on other agents AFK knows, or add a custom folder. Switching a folder on links every skill that is on, including skills a tool installed.
- **Install from a zip, a `.skill` file or a folder.** AFK checks the upload before writing anything, then saves the skills to Core, a pack or this machine. Uploaded skills are saved in full and never update automatically.
- **Edit a skill's files** from a row's **⋯** menu, with a Markdown preview. Each save is one library save named after the skill. For a skill that updates from a repository, you choose once whether to keep your version or let updates replace your edits. Stored skills can be deleted too.

### Changed

- **A redesigned app.** AFK opens on **Overview**: what needs you, whether you're backed up, and quick actions to find a skill or add something new. Each kind of thing has its own page: **Skills** (one searchable list of every skill, filtered by where it comes from, with a details panel, an editor and bulk actions), **Packs**, **Sources** (install from a repository or an upload, Try later, followed repositories), **Agent rules**, **Tools**, **Backup** and **Settings**. Phones get a compact top bar with a section menu. First run starts or restores your library in three steps and asks before running any saved tool, showing its output as it runs. The app is rebuilt in React; the previous interface is removed.
- **Adding a skill installed outside AFK to your library puts it in Core** even when it has no repository, as an uploaded skill, so Overview stops asking about it.
- **Projects manage their own skills.** Adding a project lets AFK install, update, delete and set Manual/Automatic for the skills in that project's repository. Projects have no on/off and no packs; packs are Global.
- **Skills lists the skills that are on.** Off skills join the list through the State filter (**On and off**, **Off only**) or **Include N off** beside the count; **How it starts** filters Manual and Automatic separately. The rough discovery token estimate for Claude and Codex is back above the list, and **Add something new** sits beside **Update all**.
- **The sidebar shows how much memory AFK is using**, refreshed every 30 seconds while the page is visible.
- **The shared `~/.agents/skills` folder has its own icon** instead of borrowing Cline's.
- **Antigravity and Antigravity CLI link into `~/.gemini/config/skills`**, the folder both read since Antigravity 1.5; they share one row in Agent folders.
- **Automatic skill updates.** Settings can update your Global skills daily or weekly at a time you choose, using the same protected update as **Update skills**. It runs only while AFK is open, and catches up shortly after start if a run was missed while AFK was closed. The schedule is per machine; agents can set it with `skills/schedule`.

### Fixed

- **Manual/Automatic choices survive installs and updates.** Skills CLI resets a skill's files when it installs or updates it; AFK now reapplies your saved choice afterwards, so a Manual skill no longer turns Automatic.
- **The install dialog scrolls once.** After a repository's skills were found, a second scroll let the dialog run past its buttons. Installing from a Try later bookmark no longer offers Try later as a destination.
- **Adding a skill installed outside AFK works when an agent folder links to `~/.agents/skills`.** AFK counted the same folder twice and stopped with `ENOENT`, leaving the skill untouched.
- **A stalled outside command can no longer hang AFK.** Installs, updates, repository reads, tool commands and AFK's own update now run with a silence limit and an overall limit, stop together with their child processes, and fail with a message naming the step. Install and update dialogs show the current source, elapsed time and last output line, and keep running when you close them. Closing AFK has a deadline too and logs anything it had to abandon.
- **`afk status` explains a server that is running but not answering.** It prints the PID and the fix instead of `fetch failed`, and `afk stop --force` stops it and clears its record. `afk stop` offers to do so when run in a terminal.
- **Installing a skill AFK had already stored no longer leaves two copies.** The fresh installation replaces the older stored copy, and packs, project links and your Manual/Automatic choice keep working. Existing duplicates show as **Two copies** on the Skills page with a **Resolve** action. Turning such a skill off, or turning on a pack that contains it, now asks which copy to keep instead of failing; identical copies merge without asking. Doctor also reports them.
- **Manual/Automatic now applies to the copy agents load.** When a skill was installed through Skills CLI after a pack had already stored a copy of it, AFK edited the hidden stored copy. The setting looked saved, but agents still read the unchanged installed copy, and the invocation filter still listed it as Automatic.

## v2.1.0 - 2026-11-02

### Breaking

- **Settings move to version 2, and older AFK versions reject them.** Update AFK on every machine that shares a settings file before opening it there. A file that still has stacks can be read but not changed until you migrate it with `afk migrate` (a dry run until you add `--apply`) or the app's **Move to your kit** screen. Files without stacks upgrade silently on their next save. Migration keeps a permanent copy of the old file as `~/.afk/backups/pre-kit-*.json`, outside the 20-file rotation; restore it with `afk settings restore`. It never moves skill files.
- **Update the `afk-cli` skill your agents load** with `afk skills update afk-cli -g`. Older copies describe the removed `stack/*` and `profile/*` operations. `afk guide` always points to the copy bundled with AFK.
- **Saved skills lists are retired.** Settings without stacks upgrade on the next save without a prompt, and any saved list is kept only in the permanent `~/.afk/backups/pre-kit-*.json` copy, restorable with `afk settings restore`.
- **Stacks, profiles and the saved skills list are replaced by the kit.** The app now has five sections: Kit, Installed Skills, Agent rules, Tools and Settings. You choose which stack becomes Core when you migrate; the others become packs, and AFK ships no default Core. Old settings and ZIP imports open with an empty Core.
- Operations changed: `profile/save|remove|read` are `pack/save|remove|read`, and every `stack/*` operation and the saved-skills operations are gone, along with `onlyMissing`. Run `afk manage describe` for the new list.

### Added

- **Install skills** on the Kit page, and `afk add <repository>`, install through Skills CLI and ask where each skill belongs: Core, a pack, this machine only or Try later. You can read a skill's `SKILL.md` first, and AFK warns before replacing a skill installed from another repository. This replaces **Add from a repository**, **Add source** and the Try later install dialog.
- Installed Skills lists enabled skills by default. The availability filter offers **Include disabled** and **Disabled only**.
- Rows under **Missing here** have **Install**, **Turn on** or **Run install command**, so you can catch up one skill at a time.
- **Kit.** One list of the skills that travel with you, with tabs for This machine, Core, Packs and Try later. Core holds always-on skills grouped by repository. This machine lists installed skills that aren't in your kit yet; send each to Core, a pack or **This machine only**, or remove it.
- **`afk sync`** makes a machine match the kit. It shows the plan, installs missing Core skills, turns Core skills back on, and never removes anything. A tool's saved install command runs only when you approve it (`--run-tools`, or yes in the prompt or app).
- **`afk kit`** compares the kit with this machine. `afk kit add`, `drop`, `keep`, `follow`, `unfollow` and `check` change it. Following a Core repository offers its new skills; AFK never installs them for you.
- **Packs** are what profiles and stacks became: named groups across one or more repositories, turned on per Global or project, or read once. A pack that is on can now be edited without turning it off; added skills are exposed and dropped ones lose only AFK-owned links. `afk packs` works, and `afk profiles` remains as an alias.
- Packs and Core can be exported as a `skill-stack.v1` manifest, and manifests are imported as packs. The manifest format is unchanged.
- Tools can list the skills they provide. The kit tracks the tool, Installed Skills labels those skills, and skill updates skip them; update them with the tool's command.

### Changed

- `afk install <url>` saves the manifest as a pack (`stack-<id>`) and then installs it. A manifest that selects one skill from two sources is rejected.
- The Installed Skills filter is now Pack.
- The website and field manual describe the kit: **Your kit** and **Packs** chapters replace Profiles and Sources & Stacks, the CLI reference covers `afk kit`, `afk add`, `afk sync` and `afk migrate`, and Earlier versions explains moving from stacks and profiles. Old `?chapter=profiles` and `?chapter=sources` links open the new chapters.

### Removed

- Saved skills lists, stack install scripts, and the Sources & Stacks page. Source bookmarks remain as Try later.

## v2.0.7 - 2026-10-28

### Added

- AFK keeps the last 20 snapshots of `settings.json` in `~/.afk/backups/`, outside any synced folder. Before a save replaces the file, the previous version is stored. `afk settings backups` lists them and `afk settings restore <name>` brings one back, snapshotting the current file first. AFK also refuses to overwrite a settings file with one that has a different configuration identity unless you are deliberately importing or replacing it.
- Sources are a compact list with a search field. Each row shows the name, link, an optional description you write yourself, and its selection; selected skills expand inline. **Install** stays visible and other actions move to a ⋯ menu. Sources and Stacks have their own tabs on the page, and the Cards/List switch applies to stacks only.
- Stacks can be turned into profiles with **Turn into profile**: skills from every source in the stack are downloaded once and kept off, ready to turn on per Global or project. **Update profile** later replaces the profile's members with the stack's current picks; a skill selected from two sources is rejected. Profiles now support multiple sources, and their details list members by source.
- A stack with a linked profile shows that profile on its card: where it's on, a scope picker with **Turn on**/**Turn off**, and an **Out of date** marker when the stack's picks have changed. Saving the stack updates the profile automatically while it's off everywhere. In Profiles, linked profiles show **From stack** and open the stack.
- Creating or editing a stack can add a new repository directly: find its skills, pick some, and when the stack is saved the repository is also saved to Sources with the same picks. Review lists the new sources; cancelling saves nothing.
- Source rows show tags for the stacks that use them, matching the same repository written as `owner/repo` or a full URL. Clicking a tag opens Stacks, and source search also matches stack names.
- **Copy links** beside the source search copies the links of the sources shown, one per line (browser URLs where available).
- Source rows offer **Add to stack…**. Choose an existing stack (remote ones are flagged) or a new one, then pick which skills from that source to include and review the change before saving. Nothing is installed or activated.

### Fixed

- Updating a skill no longer overwrites your settings file with a blank configuration when AFK runs in the background. The update's temporary working copy now stays inside its own temporary folder instead of following `AFK_SETTINGS` to your real settings.
- Finding skills in a source with no valid skills explains why instead of showing raw installer output: it names each skipped `SKILL.md` and, for YAML frontmatter errors, suggests quoting the description or using a fixed fork.
- The **Import through CLAUDE.md** hint explains the benefit first: Claude loads your rules in projects with their own `CLAUDE.md` and in apps that skip `AGENTS.md`.
- Move your AFK setup into an existing folder without disabling skills or disconnecting synced rules. Choose between loading the existing setup and moving your current one; incoming files win conflicts, destination AFK files are backed up, and skill files stay in place.
- Source forms explain ambiguous GitHub branch URLs and show the explicit `#branch-name` format. Failed source discovery removes terminal formatting and gives branch-specific recovery guidance without rewriting the source.
- A failed-update notice clears after AFK verifies that the running version has reached the update target, including recovery by reopening AFK from a terminal. Previous update logs stay on disk; unresolved failures remain visible.

## v2.0.6 - 2026-10-15

### Added

- All-skills source bookmarks offer **Install all skills…** on the card and **Install all instead…** in the picker, so you can confirm an agent and folder without waiting for skill discovery. Saved selections and stacks keep their explicit members.
- Installation dialogs show an accessible progress bar with completion and failure states, and default the agent to Universal.
- `afk install <manifest-url>` reviews and saves a stack in Sources & Stacks, then installs its selected skills across repositories without a profile or web app. Choose an agent and Global/project folder interactively, or supply `--agent`, `-g`/`-p <folder>`, and `--yes`. Bare domain/path URLs use HTTPS; failures report completed sources and retain the saved stack for retry.
- Installing a stack can now install only what’s missing. The Install dialog checks the chosen folder, lists each skill as installed, off or missing, and defaults to **Only what’s missing** when the folder is partly filled. Installed skills, including disabled ones, are left untouched, and sources with nothing missing are skipped. **Everything in the stack** keeps the previous replace behavior. `stack/install` and `stack/script` accept `onlyMissing`.
- The Install dialog on Sources & Stacks shows an Installation folder selector beside the agent. It starts on the page’s installation destination and can be changed for that install without changing the page.
- Claude and custom rules destinations have an optional **Import through CLAUDE.md** setting in their Edit dialog, and the row shows when it is on. It keeps an `@AGENTS.md` import in the `CLAUDE.md` beside the synced file, creating it if needed, so Claude loads your rules in projects that have their own `CLAUDE.md`, including a second Claude config folder. An import you already wrote is left alone, and turning the option off removes only what AFK added.

- Installed Skills lists skills kept inside subfolders of the skills folder, such as the account skills Claude syncs under `synced/`. They appear in a separate In subfolders group per folder, with their description and invocation mode, and can be inspected. AFK does not manage them: availability, invocation, updates, deletion, profiles and saved lists still cover top-level skills only.

### Fixed

- Project removal stays available and explains when profiles and managed skills must be disabled first.
- Successful AFK updates clear Update details from the header. Running updates and failures retain their details; the local update log stays on disk.

## v2.0.4 - 2026-10-09

### Added

- Save a portable list of installed skills by scope, including known sources, availability and invocation choices. Saved skills compares the list with this machine and offers reviewed selective restoration without copying skill files.
- Check for AFK updates from the app header and explicitly update and restart on the current port and configuration, with explicit checking and up-to-date feedback, progress, results and recovery guidance.
- Take an optional six-page quick tour from Welcome or About AFK, with dimmed surroundings, clear page content and Back, Next, Skip and Escape controls.
- The sidebar footer shows AFK’s PID and RSS, refreshed every 30 seconds while the tab is visible.

### Changed

- Profile definitions travel in the AFK folder; activation, readiness, invocation preferences and ownership receipts stay machine-local. Profiles start disabled and unprepared on a new machine.
- Profile reading and activation commands accept case-insensitive names as well as IDs. Read group once offers name-based terminal commands and an afk-cli skill request.
- Update selected applies protected skill updates only to checked skills. Update and Save actions have distinct icons and emphasis; installed and saved views use a shared tab bar.
- Skill pickers group selection controls, show selected-only filtering explicitly, and place discovery feedback beside Find skills. Profile preparation is labeled Install profile skills.
- Settings identifies missing project folders and offers reconnection or removal without copying project files. Welcome links to AFK folder settings; navigation starts with Installed Skills.

- Stack editing uses the same form as creation, prefilled with saved source and skill selections. Edit JSON remains available separately; both editors review changes before saving.
- Source bookmark text links open the repository in a new tab in both Cards and List views.
- Stack creation shows a compact skill picker directly beneath the chosen source. Choose skills checks the source; unchecking hides its picker and preserves selections for later use.
- Repository skill pickers show the contents of a top-level `skills` folder at the root, retaining nested folders and search by original path.

## v2.0.3 - 2026-10-07

### Added

- `afk restart` restarts the verified background app on its current port and settings path and reports the replacement URL and PID. Foreground sessions stay untouched; an idle instance gets startup guidance.

- Source bookmarks offer Create profile with their saved skill selection, or all currently discovered members. Review before saving; the source stays bookmarked and profile activation remains unchanged.

- Install on an All skills source offers a searchable folder picker for that run. Choose members without editing the bookmark; selected sources and stacks keep their saved member lists.

- Installed Skills filters by availability, recorded source and saved profile membership and shows rough per-agent automatic discovery token estimates following only the Profile filter, with on-demand file estimates in Inspect. Project estimates distinguish local inventory from totals including Global.

- Stack creation lists every saved source, including All skills bookmarks. Choose individual skills in the stack form without changing the original bookmark.

- Tools has Install all and Update all actions. Review the saved commands, run them sequentially, and see each result; a failed command does not stop the remaining tools.

- Sources & Stacks offers Install alongside copied commands. Choose a destination and agent, then follow sequential installation progress and retained Skills CLI output. Cancellation stops remaining work while keeping completed or partial installations.

- `afk skills update` and Installed Skills’ Update skills action, plus Update on each skill row, update tracked skills through Skills CLI while preserving availability and AFK invocation preferences. The app shows progress and retained results, with cancellation before file replacement; failed or cancelled updates preserve original files.

- Installed Skills supports selecting multiple skills for bulk enable, disable, invocation changes and reviewed deletion. Selection survives filtering, resets across scopes, and reports per-skill failures without undoing completed changes.
- Installed Skills can share the selected Global or project skills folder with Claude through a folder symlink. Missing folders are created; disconnecting keeps skills, while existing populated folders and unrelated links are preserved. Individual and profile activation work through shared folders.
- Installed Skills can permanently delete a skill copy and its supporting files with a review dialog and a second click to confirm. Available skills are removed in the same action along with their AFK-owned links in that scope. Global deletion also removes the matching Claude copy or symlink and recognizes shared skills folders. Enabled profiles, other scopes and other unowned links remain protected; the review identifies any duplicate copy that will remain.
- `afk status` reports the background server’s resident memory (RSS) in MiB, excluding the browser and child tool processes.
- `afk --port <number>` selects a fixed loopback port in foreground or background mode. Occupied ports report an error; a background instance on a different port must be stopped before switching.

### Fixed

- Skills CLI installation and update previews replace terminal spinner frames in place instead of repeating progress text, while retaining normal logs and errors.

- Bulk deletion opens a loading review immediately and prevents duplicate requests. Closing the review keeps delayed results from reopening it; selected skills share one inventory scan.

- Skills CLI output stays expanded during update progress refreshes and completion, preserving the user’s open or closed choice.

- Skill inspection opens the same copy shown in Installed Skills when both active and disabled copies share a name, keeping its path consistent with the availability switch.
- Fixed-port launch rejects browser-blocked ports such as 6666 before starting. Failed background startup verification now stops its child before removing the tracking record, avoiding an untracked running server.

### Changed

- Sources & Stacks defaults to a responsive card gallery, with a List switch for a compact view. Both layouts retain installation, copying, editing and saved skill selections.

- Installed Skills puts scope and updates beside the heading, groups filters in a compact row, and moves discovery details and folder paths behind quick disclosures so skills appear sooner.

- Stored skills can be deleted while their profiles are disabled. Profile definitions keep their selections; enabling a repository profile restores missing members before activation. Local-only profiles explain which files need restoring.

- Copied source commands open Skills CLI’s skill picker for All skills bookmarks. Explicit selections and stacks keep their saved skill names; the app’s Install action offers its own one-off skill picker.

- Installed Skills marks manual, automatic, mixed and unknown invocation modes with distinct icons while retaining text labels.

- The website field manual includes demo screenshots, a dedicated Agent rules guide, and updated folder, installation and tool-batch workflows. Full-size images and captions are also available in its Markdown exports.

## v2.0.2 - 2026-10-06

### Added

- `afk --background` starts the local app independently of the terminal. `afk status` shows its URL, process ID and log location; `afk stop` gracefully closes the background instance. Repeated starts reuse it, and foreground sessions remain independent.
- Installed Skills filters by effective invocation mode: Manual only, Automatic allowed, Varies by agent, or Unknown. Filtering combines with name search and the selected inventory scope.

## v2.0.1 - 2026-10-06

### Fixed

- Restored `afk update` and `afk update --dry-run` for updating AFK itself through the release installer, independently of skill installation and configuration.

## v2.0.0 - 2026-10-06

### Added

- Sources & Stacks: named multi-repository skill selections, JSON or HTTPS manifest import with review, explicit refresh, JSON export, and copy-only sequential install scripts. Existing source bookmarks remain compatible.

- An AFK favicon for the local app, matching the website branding.
- A dismissible Welcome for first access, with profile and rule starting points; reopen it from About AFK.

- A local web app with Profiles, Installed Skills, Sources & Stacks, Tools, Agent rules, and Settings, opened by `afk`.
- Shared skill profiles prepared disabled, with additive Global/project activation and on-demand group reading.
- Favorite repository bookmarks with all skills or a searchable selection, install commands, and a combined script that honors each selection.
- Expandable repository folders in remote skill pickers, with selection counts and search by folder, skill name, or description.
- A selectable settings-file location, configuration import/export, folder-based project definitions, and an Exit AFK control.
- An Agent rules editor with supporting references, reference completion, explicit destination sync, previews, backups, and conflict management that preserves existing instructions outside AFK's region.
- AFK folder ZIP export/import for settings and Markdown, with local agent-path mapping before sync.
- An AFK 2.0 agent skill, settings schema and validation commands, read-only doctor diagnostics, and headless management using the same operations as the local app.
- The agent skill ships with AFK; `afk guide` prints its path, and CLI help directs agents to read it before management, without a separate skill installation.

### Fixed

- Reference autocomplete now replaces the whole existing key, preventing duplicated filename suffixes in synced agent rules.

### Changed

- The local app now has compact persistent mobile navigation, denser ledgers, and more readable labels.
- Profile creation separates repository and local skills, with description search and selections retained across filters.
- Conflict review explains both choices before the diff and requires a new review after a failed replacement.
- Invocation controls show the native Claude/Codex behavior and the result of resetting an override; conditional details open from an information icon beside the selector.
- Settings prioritize portable AFK folder ZIP transfer; JSON-only controls remain available under advanced disclosure.
- Claude rule destinations now default to AGENTS.md, with equal-weight Codex and Claude copy controls. Existing configured paths retain their sync ownership.

- Skill availability now uses shared stored copies and scoped links, preserving overlapping profiles and independent activation.
- Invocation controls write supported native Claude and Codex metadata; project overrides are isolated and reset to shared inheritance.
- Tools are always global, run saved commands explicitly, and retain session results. Empty update commands reuse install; removing an entry does not uninstall the tool.
- Skill update controls copy Skills CLI commands for users to run. AFK does not execute updates.
- Headless operations accept JSON files or stdin, reject malformed fields before applying changes, and preserve rule preview checks. Settings import requires individual skills to be disabled before their ownership is replaced.
- Repository documentation now describes Fieldwork; obsolete setup/catalog plans and references have been removed.
- The website now introduces AFK 2.0 through profiles, with an interactive example and a ten-chapter field manual. Retired guide links explain how to keep using pre-2.0 releases.

### Removed

- Catalog, setup, sync, rules, hooks, MCP, custom-agent provisioning, and general setup-orchestration commands from the AFK CLI. Existing user files are not automatically removed or migrated.


## v1.4.4 - 2026-09-25

### Added

- `skills:` added `afk skills add --invocation auto|manual` to set invocation policy during installation.
- `skills:` interactive `afk skills add` now asks how new skills should start and whether invocation is automatic or manual; `--yes`, `--no-prompt`, and explicit policy flags support unattended installs.

- `skills:` added `afk setup skills --all --exclude-imported` to include every non-imported catalog skill, regardless of its default setting.

### Changed

- `catalog:` Logbook Atlas now owns the default catalog, skills, rules, agents, and hooks. AFK fetches defaults from Atlas and migrates legacy AFK source references while preserving custom catalogs and selections. Catalog content and documentation now live in Atlas; the CLI no longer bundles them.

- `profiles:` `afk setup profiles` now prepares only the cached profile catalog. Use `afk setup skills --profile [id]` to explicitly install profile members, with an interactive picker when the ID is omitted and `--local` for project scope. New package skills start disabled; catalog startup policy and existing disabled settings are preserved.
- `catalog:` renamed the `video` profile to `hyperframe` (Hyperframe), keeping its `heygen-com/hyperframes` package.

- `skills:` `afk skills invocation auto|manual <skill>` replaces `enable|disable`; the bare command still opens the batch policy editor.

- `sync:` now installs new preset members automatically and updates existing ones; `--install-missing` is no longer needed. When a preset includes skills, sync covers the entire non-imported catalog regardless of preset skill selections. `--include-extra-skills` also includes imported catalog entries; uncataloged skills remain untouched.
- `sync:` batches skill installs by source and syncs rules once across selected harnesses, reducing repeated work and output.

## v1.4.3 - 2026-09-15

### Added

- `skills:` added manual `afk-cli` so agents can manage AFK setup, catalogs, and profiles with task-specific workflow references, command examples, and verification alongside the installed CLI’s help.
- `sync:` added preset-scoped `afk sync` to refresh catalogs and update installed members, with dry-run previews, opt-in missing installs, preserved local entries, and a consolidated failure exit code.
- `tools:` added `afk tools update --all` to update every cataloged tool with an update command without opening the picker.
- `catalog:` added the Waypoint tool with `waypoint update` and its local MCP endpoint.

### Changed

- `skills:` renamed Docs for Humans to the manual Writing for Humans skill and expanded it from documentation into substantial human-facing prose, adding research-grounded reader progression, dedicated genre guidance with review-sized PR budgets, and an opt-in fresh-reader proxy for reader load, momentum, ambiguity, and gaps.
- `profiles:` setup now defers package skills until profile enablement; failed package installs leave the profile disabled.

### Fixed

- `cli:` `afk setup mcps` now opens the MCP picker when agent targets are already detected instead of exiting with no selection.

### Removed

- `catalog:` removed the shadcn MCP recommendation.

## v1.4.2 - 2026-09-08

### Added

- `cli:` skill catalog items can run post-install copy or command actions during setup and updates. Impeccable now copies its bundled Codex agents into the harness's agents directory, refreshing managed copies while preserving user edits and existing links to the exact source files.
- `cli:` added `--enabled` and `--disabled` filters to `afk skills update`, while keeping all tracked skills as the default.

### Changed

- `skills:` rebuilt Animated-Driven Frontend as a co-directed cinematic production workflow with bounded Grilling for current-gate decisions and human greenlights for treatment, shot planning, tracer dailies, production batches, and final cut, while preserving its ZERO-derived narrative and rendering engineering.
- `skills:` expanded AFK Compass from single-skill routing into authoritative crossroads guidance, including feature orientation before grilling, specialist-to-Wayfinder promotion, context and handoff boundaries, same-task spec and ticket grooming, fresh-context tracked implementation, and direct implementation when users intentionally decline ticket-level execution tracking.
- `skills:` renamed `afk-code-review-check` to `afk-code-review-verdicts` and `afk-static-check` to `afk-static-review` so their names reflect reviewing and validating findings rather than merely running checks.
- `skills:` renamed `afk-doc-craft` to `afk-docs-for-humans` and rebuilt it around evidence-grounded claims, an explicit reader contract, conditional PR and narrative guidance, and one acceptance gate.

## v1.4.1 - 2026-08-26

### Fixed

- `cli:` made `afk setup profiles` safely reinstall whole-package profiles when their skills already exist in disabled storage, preserving catalog-owned overlap and avoiding duplicate-folder reconciliation failures.

## v1.4.0 - 2026-08-26

### Added

- `cli:` added `afk profiles` as a shorter equivalent of `afk skills profiles` for profile runtime commands.

### Changed

- `skills:` taught AFK Compass to resolve close frontend choices across visual direction, in-project versus standalone prototypes, bounded versus surface-wide animation, and motion-led experiences without expanding its main manual route table.
- `skills:` rebuilt Animated-Driven Frontend around story spines, interaction gates, deterministic progress, warm-path loading, adaptive fidelity, and real-device acceptance for motion-led and immersive experiences.
- `cli:` made interactive profile enable and disable menus show only profiles whose state can change, with clear messages when every profile is already enabled or none are enabled.

### Removed

- `skills:` removed the optional `animation-vocabulary` and `make-interfaces-feel-better` utilities from the bundled catalog; their overlapping guidance remains covered by the existing frontend design and motion routes.

## v1.3.2 - 2026-08-21

### Added

- `skills:` added Backnotprop's optional manual `clean-room` workflow for obtaining an independent decision from a fresh agent without inherited conversation bias.

### Fixed

- `cli:` stopped `afk setup profiles` from installing top-level `alwaysOn` skills; those skills now affect only profile activation and reconciliation.

## v1.3.1 - 2026-08-19

### Added

- `skills:` added Backnotprop's optional manual `readback` and `recap` utilities for confirming complex requests before work and quickly resyncing on the current session.

### Changed

- `cli:` made guided and non-interactive `afk setup` include only setup areas with actionable content in the selected catalog source, so partial custom catalogs no longer offer empty Tools, Profiles, MCPs, or Hooks flows.
- `cli:` grouped enabled and disabled entries under labeled sections in the interactive `afk skills update` and `afk skills delete` pickers while keeping both available for selection.

### Removed

- `skills:` retired `afk-pickup`; use the `handoff` skill to save and resume disposable session context.

## v1.3.0 - 2026-08-18

### Added

- `cli:` added global favorite catalog sources with `afk sources list|add|remove`; bare `--source` now opens an on-demand picker containing the remembered default, saved favorites, and a one-off entry path, while normal commands continue directly with the default.
- `cli:` added interactive `afk preset` and `afk setup preset` routes that choose named bundles from the cached catalog or a one-off `--source`, plus a source-aware `daily-routine` preset for every rule, skill, tool, and Custom Agent, while preserving `afk setup --preset <id>` for compatibility.
- `cli:` added `afk refresh --override` to make the selected source authoritative for targeted catalog files after two confirmations, with dry-run preview support.
- `cli:` added `--refresh` to setup commands so the matching global or project catalog scope refreshes before setup begins.
- `skills:` added the optional manual `afk-code-review-check` wrapper for verifying AFK Code Review findings against the code and discussing verdicts before making changes.
- `skills:` added Jakub Krehel's optional manual interface-detail review utility and the complete Effective HTML collection, keeping `design-artifact` always available while its five HTML specialists activate through a dedicated HTML profile.
- `skills:` added Emil Kowalski's optional model-invoked `animate` utility for implementing purposeful interface motion.
- `skills:` added Emil Kowalski's optional manual `apple-design` utility for shaping fluid, gesture-driven interfaces with Apple's interaction principles.

### Changed

- `cli:` renamed the Plugins catalog and command surface to Tools and added `afk tools update` for running declared update commands on selected tools.
- `cli:` made `afk setup profiles` offer profiles from the selected source, recover lock-backed missing skills across renamed upstream IDs after verified installation, and present a grouped, wrapping-safe readiness review before installing available skills with always-on and transitive composed dependencies.
- `cli:` moved catalog editing under each owning command family (`afk skills catalog`, `afk profiles catalog`, and their peers), removed the top-level `afk catalog` route, and made root help describe every command inline.
- `cli:` reordered the guided setup areas around the daily path: Rules, Skills, Tools, and Custom Agents now appear before Profiles, MCPs, and Hooks.
- `cli:` made `afk skills list` and `afk skills show` include only enabled skills by default, with `--disabled` required to inspect disabled entries.
- `cli:` made `afk skills delete --profile` present the profile's installed skills as an all-selected checklist before deletion, while `--yes` keeps deleting the full installed set non-interactively.
- `skills:` taught AFK To Spec to preserve the rationale, shaping constraints, accepted trade-offs, relevant rejected alternatives, and revisit conditions behind consequential implementation decisions.
- `skills:` distilled Code Grill into a manual wrapper that composes Grilling, Truss Evaluation, and Codebase Design around the material technical frontier without duplicating their workflows.
- `skills:` taught AFK Code Review to review an implementation ticket alongside its originating material, detect lost or distorted requirements, and substantiate the ticket's recorded implementation and verification claims.
- `skills:` gave Implement Tickets bounded authority for green atomic local implementation commits, kept local tracking commits opt-in, added agreed TDD seams, focused and final validation, and automatic AFK Code Review while preserving the user's final code-gate decision.
- `skills:` removed automatic Plannotator recommendations and ticket-annotation loops while retaining user-approved external review as a valid code-gate acceptance path.
- `skills:` let `afk-implement-tickets` use either a local Markdown counterpart or an available remote mechanism as the ticket's durable tracking home, with an explicit user choice before remote-ticket implementation begins.
- `skills:` renamed `afk-implement-tasks` to `afk-implement-tickets`, aligning the implementation workflow with the ticket files produced by `afk-to-tickets`.
- `skills:` made AFK Architect announce the selected crew member before delegation.

### Fixed

- `skills:` made `afk-code-review-check` run AFK Code Review, preserve its complete findings verbatim, and append validation verdicts instead of asking for or summarizing the review input.
- `rules:` made the bundled AFK rules layer fetch its files from the source repository and replaced missing-local-file stack traces with guidance to use a full URL or `--source <owner/repo>`.

### Removed

- `cli:` removed the bundled `baseline` preset; use the source-aware `daily-routine` preset or guided `afk setup` instead.

## v1.2.2 - 2026-08-09

### Added

- `cli:` added exact catalog preset bundles through `afk setup --preset <id>`, with declared area order, visible membership, branded bundle summaries, continued setup after area failures, and a non-zero result when required provisioning is incomplete.
- `skills:` added AFK Architect as a native-teammate coordination skill and an optimized preset with portable Cartographer, Builder, and Pathfinder role contracts for Codex, Claude Code, and Pi.
- `skills:` added the optional manual `afk-static-check` utility for reporting lint and typecheck warnings and errors without applying fixes.
- `cli:` added `afk open` to open the user AFK folder at `~/.agents/afk`, with `--code` for VS Code.
- `cli:` added ordered, named rules layers with durable catalog merging, credential-aware private GitHub loading, per-layer dependency directories, visible provenance, version 1 compatibility, and `afk catalog rules add|edit|remove` authoring.
- `skills:` added Pixel Point's optional manual `animate-text` utility to the bundled catalog.
- `skills:` added Matt Pocock's optional `wizard` for model-invoked human setup guides and manual `to-questionnaire` workflow for collecting decisions from another person.

### Changed

- `agents:` separated stable catalog and installation IDs from harness-facing names, so the Architect crew is invoked as Cartographer, Builder, and Pathfinder while existing `afk-*` files continue to update in place.
- `cli:` made `afk skills update` list and bulk-update only skills present in both AFK's catalog and the upstream skills lock, leaving non-cataloged lock entries to the official skills CLI.
- `skills:` aligned Code Grill with `grilling`'s frontier-based rounds, bounded by the named coding slice rather than a numeric question or trade-off limit.
- `skills:` updated the AFK Code Review fork to use the upstream spec terminology, replaced `writing-great-skills` with the model-invoked `writing-for-agents`, and taught Wayfinder to compose its new parallel research workflow.
- `cli:` made bare `afk skills invocation` a searchable batch editor where left/right drafts manual or automatic policy and Enter applies all changes together, while explicit `enable|disable` commands remain available for one skill.
- `docs:` gave the main README a branded AFK hero, clearer product headline, and direct links to the website, CLI reference, and changelog.
- `cli:` renamed the read-only `afk catalog skills import-status` command to `afk catalog skills status`, without retaining a compatibility alias.
- `cli:` made `setup skills --source` cache only successfully installed selections as imported entries and `setup rules --source` merge every applied layer by ID, while both commands preserve the remembered default source.
- `cli:` made interactive `afk setup skills` selection searchable while preserving multi-select and non-interactive setup behavior.

### Removed

- `plugins:` removed GoalBuddy from the bundled installer catalog.
- `skills:` retired AFK Turbo and its GoalBuddy-backed live-board workflow.
- `skills:` retired AFK Sprint and its Plannotator-backed checkpoint workflow.
- `skills:` retired AFK Brainstorming Facilitator and PR Story Flow Mermaid from the active catalog while preserving their implementations under `legacy/`.

### Fixed

- `cli:` made local repository setup sources search `packages/afk/catalog` as well as `afk/catalog`, matching GitHub-backed source discovery.

## v1.2.1 - 2026-08-01

### Added

- `cli:` added an optional post-write setup handoff for global skill catalog `edit` and `bulk-edit`, limited to entries whose install or runtime policy changed.
- `cli:` added portable Custom Agents as a first-class `agents.json` catalog area, with repository-relative sources, refresh merging, show/catalog menus, interactive and scripted setup, and AFK-owned adapters for Codex, Claude Code, and Pi through `pi-subagents`; the portable contract preserves per-harness model and effort pins, Codex display nicknames, and native per-agent skill configuration without taking over skill installation or validation.
- `skills:` added the manual-only `afk-create-agent` workflow for authoring portable agent files, registering their catalog sources, and dry-running every requested harness adapter.
- `cli:` added `afk catalog skills bulk-edit` for setting invocation and always-on policy across multiple selected skills in one reviewed change.
- `cli:` added `Finish and review` to each catalog submenu so changes can be previewed and written without returning to the catalog list.

### Changed

- `cli:` renamed `afk skills upgrade` to `afk skills update` so AFK uses the same operation name as the official skills CLI.
- `cli:` aligned catalog action menus with AFK's styled prompts, standardized single and bulk skill pickers on searchable ID-first identity with policy metadata, and removed the repeated full entry list before each action.
- `cli:` made new skill catalog entries default automatic model invocation to off and renamed the submenu return action to `Back to manage other catalogs`.

### Fixed

- `cli:` made `afk skills invocation enable|disable` update matching shared `skills.json` policy together with installed skill metadata, preventing later setup runs from reversing the direct change.
- `cli:` made GitHub-backed catalog sources fall back to existing Git credentials with visible fetch progress, so private repositories work with setup, refresh, and show commands.
- `cli:` prompted before Ctrl-C discards unsaved catalog edits, offering to finish and review the changes first.
- `install:` resolved the latest AFK release through GitHub's release redirect instead of the rate-limited unauthenticated REST API.

## v1.2.0 - 2026-07-20

### Added

- `cli:` added global `afk skills upgrade --profile` selection for upgrading every tracked skill in a chosen profile without changing profile membership or activation.
- `cli:` added `afk skills get <skill>` for printing local skill instructions and `afk skills profiles use <profile>` for on-demand profile context, with `--all` to include every profile skill in full.
- `cli:` added `afk skills profiles enable <profile> --additive` to activate a profile on demand without filtering unrelated active skills, with activation-aware restoration when the profile is disabled.
- `cli:` added `afk skills delete --profile` to delete installed skills referenced by a selected profile, with an extra warning that those skills may be shared by other profiles.
- `skills:` added the manual-only `afk-profile-use` router for loading local profile members into the current request through the AFK CLI.
- `skills:` added Matt Pocock's `wayfinder` workflow to the bundled catalog as an optional shared skill.

### Changed

- `cli:` made the shared global skills library the default across `afk skills`, with explicit preset-agent targeting, literal custom roots through `--agent custom --agent-path <folder>`, and shared-first installs before optional agent fanout.
- `cli:` made catalog refresh preserve local profile definitions absent from the refreshed source while source definitions and top-level profile policy remain authoritative.
- `cli:` made global skill setup reconcile newly installed skills against enabled focus profiles according to strict or context policy, while additive-only profiles continue to preserve unrelated active skills.
- `cli:` made skill upgrades restore pre-upgrade disabled storage after the upstream content reinstall completes.
- `cli:` made `afk skills add` offer preflight import only for existing installs tracked by the skills CLI, ignore plugin- or CLI-owned skills without lock metadata, treat source-cataloged first installs as new, apply add-time flags only to genuinely new skills, and refresh existing content without changing storage or profile membership.
- `cli:` made skill setup consider source-owned catalog entries by default, with `afk setup --all` and `afk setup skills --all` including imported entries; interactive runs now show the expanded list for review, while `--yes --all` installs every listed skill.
- `cli:` renamed the `afk skills delete --manifest-only` filter to `--catalog-only` so the flag matches its `skills.json` catalog behavior.
- `skills:` made `afk-doc-craft` manually invoked by default, so documentation craft runs only when explicitly selected instead of sitting in automatic discovery.
- `skills:` made Matt Pocock's optional `research` skill auto-invoked when installed.
- `skills:` replaced `afk-interactive-code-review` with `afk-code-review`, an AFK-compatible fork of Matt Pocock's two-axis Standards/Spec review workflow.
- `skills:` renamed `afk-to-tasks` to `afk-to-tickets` so AFK's fork keeps the same public shape as Matt Pocock's `to-tickets` skill.
- `skills:` updated `afk-to-tickets` with fresh-context sizing and expand-contract guidance for wide refactors.
- `docs:` explained when to use `grill-with-docs` versus `wayfinder`, and taught `afk-compass` the same routing distinction.

### Fixed

- `cli:` fixed interactive `afk skills add` profile modes so `--profile`, `--profile-only`, and `--start-disabled` apply as AFK post-install behavior instead of being forwarded to the upstream skills CLI.

## v1.1.0 - 2026-07-06

### Added

- `cli:` added profile reconciliation modes in `profiles.json`, with `strict` preserving existing profile filtering and `context` keeping cataloged manual skills active while profiles filter discoverable skills.
- `cli:` added `profiles.json` to the default catalog refresh/setup flow and `afk show profiles`, with bundled defaults for context mode, always-on profile skills, and the existing Stitch and Video profiles.
- `cli:` added an `afk catalog skills` menu and made nested AFK lobbies use Ctrl/Cmd-C as a shared back action.
- `cli:` added `afk skills add --profile-only <profile>` to add imported skills to a profile while importing them as `startDisabled: true` and moving their shared folders into `.disabled`.
- `cli:` added `--profile-only` and the matching interactive prompt to `afk catalog profiles create|edit`, so profile members can start disabled outside that profile.
- `skills:` added Emil Kowalski's optional `animation-vocabulary` utility to the bundled catalog with invocation off.

### Changed

- `cli:` replaced the `afk config` command surface with `afk catalog`, including direct area menus for rules, skills, profiles, MCPs, plugins, and hooks.
- `skills:` renamed `afk-to-prd-spec` to `afk-to-spec` and `afk-to-issues` to `afk-to-tasks` across the bundled catalog and workflow routing.
- `skills:` renamed `afk-execution-tracking` to `afk-implement-tasks` so the workflow command names the implementation job rather than the tracking mechanism.
- `skills:` aligned `afk-to-spec` and `afk-to-tasks` with the upstream `to-prd`/`to-issues` structures while adapting them to AFK spec artifacts, checkpoint packets, optional tracker publication, and Plannotator review.
- `skills:` clarified that `afk-to-spec` and `afk-to-tasks` must reopen the Plannotator annotation gate after feedback until the user approves or stops the loop.
- `skills:` clarified that an approved `/plannotator-review` during `afk-implement-tasks` can mark the checkpoint packet's `code` review gate accepted.
- `rules:` clarified that explicit skill-driven background-agent or fresh-context review instructions count as delegation approval for bounded sub-agent use.
- `docs:` corrected the `grill-with-docs` companion-skill guidance to reflect its current `grilling` and `domain-modeling` composition.

### Fixed

- `cli:` fixed `afk setup skills --yes` so detected single-agent installs still create the shared `~/.agents/skills` library before adding agent-specific targets.

## v1.0.3 - 2026-06-23

### Added

- `cli:` added `afk update` to update the AFK CLI through the hosted GitHub release installer, with `--dry-run` for previewing the installer command.
- `cli:` added `afk skills invocation` to enable or disable skill auto-invocation metadata in both `SKILL.md` and Codex `agents/openai.yaml`.
- `cli:` added `startDisabled` support for skills catalog items, so installed skills can start in `.disabled` until enabled directly or through profiles.
- `cli:` added `afk skills add <source> [flags...]` as a thin wrapper around the official `skills add` command, followed by AFK catalog import for new shared skills plus AFK-owned `--start-disabled` and `--profile <profile>` options.
- `cli:` restored `afk configure` for writable catalog edits, including profile `alwaysOn` editing.
- `cli:` added `afk catalog profiles` for profile definition edits, while keeping runtime profile operations under `afk skills profiles`.
- `cli:` added `afk skills add` and `afk skills invocation` to the skill-management lobby.

### Changed

- `install:` updated AFK update notices to suggest `afk update` and refreshed the website full-setup copy to use the hosted `install.sh` flow instead of npm install commands.
- `cli:` removed skill-item `profiles` metadata from the skills catalog model so `profiles.json` stays the single source of truth for focus-profile membership.
- `cli:` refreshed `afk catalog import` output with branded sections, path rows, and readable bullet summaries for imported and skipped skills.

## v1.0.1 - 2026-06-19

### Changed

- `release:` made `install.sh` a GitHub release installer again, with checksum-verified release assets and a generated launcher that requires Node 20 or newer at runtime.

## v1.0.0 - 2026-06-19

### Added

- `cli:` added the `afk skills` command family for local skill management, including list, show, open, enable, disable, delete, upgrade, and categorize commands.
- `cli:` added searchable skill pickers for management commands and multi-select delete flows when a command needs the user to choose skills interactively.
- `cli:` added `afk skills profiles` to create, edit, enable, disable, delete, and inspect focus profiles that temporarily keep selected global skills active while moving the rest aside.
- `cli:` added `afk ui` as a thin, attributed wrapper around the UI Skills CLI for `start`, `categories`, `list`, and `get` without forcing users to remember the `npx ui-skills` command shape.
- `cli:` added `afk show skills --react` to render the skills catalog as a syntax-colored React-style composition tree using each skill's role, auto-discovery setting, and composed dependencies.
- `cli:` added `afk show skills --visualize` to write a self-contained `afk-skills.html` composition page from the skills catalog and open it automatically in interactive terminals.
- `cli:` added `afk catalog import` to backfill missing skills catalog entries from installed skills when the official `skills` CLI lockfile can recover the original source.
- `skills:` added AFK Turbo review-gated mode, where each code-changing GoalBuddy task stages changes, suggests Plannotator Review, and waits for human approval before task completion.

### Changed

- `cli:` moved catalog cache updates to top-level `afk refresh`, made `afk setup` consume the cache by default, and made `afk show` inspect the cache unless `--source` is passed.
- `cli:` made first-run setup seed the catalog cache from the official `logbookfordevs/ai-field-kit` source when no default exists, while `afk refresh --default-source` now saves a new default source and refreshes the cache.
- `cli:` renamed AFK's public setup data model from manifests to catalog, moving bundled defaults to `packages/afk/catalog`, global cache files to `~/.agents/afk/catalog`, and project-local files to `./afk/catalog`.
- `cli:` made `~/.agents/afk/catalog/skills.json` the single AFK skills catalog for setup metadata and skill-management enrichment, with categorization stored in top-level scopes plus each item's nested `catalog` object.
- `cli:` made successful `afk setup skills` installs synchronize installed skill entries into the AFK skills catalog as uncategorized imported items.
- `cli:` made `afk skills delete` remove imported catalog entries for deleted skills, so imported catalog state follows the local skill library.
- `cli:` made `afk skills list`, `show`, `open`, `enable`, `disable`, and `delete` understand global, project, and agent-specific skill roots through `--scope` and `--agent`.
- `cli:` made skill list/show output expose auto-invocation state from `SKILL.md` and Codex `agents/openai.yaml`, including mixed-state warnings when the two sources disagree.
- `cli:` made `afk skills upgrade` use AFK's tracked skill catalog for selection while delegating the actual update to the official skills CLI.
- `cli:` fixed the skills visualization React analogy so quoted JSX attributes render as normal quotes instead of visible `&quot;` entities.
- `cli:` made `afk show skills --visualize` include local focus profiles, enabled state, always-on skills, and missing profile references when profile data is available.
- `cli:` made the root lobby and command help more self-documenting, including direct routes for refresh, skill React view, skill visualization, and catalog import.
- `cli:` expanded the interactive lobby with skill-management and profile-management submenus.
- `cli:` removed RTK from the bundled plugin catalog and dropped its special `rtk-init` post-install path in favor of generic plugin post-install commands.
- `cli:` refined the skills visualization template typography with smaller fixed headings, clearer product UI hierarchy, and lighter role markers.
- `cli:` marked catalog-imported skills with `imported: true` and preserved them across refresh until the refreshed source owns the same skill id.
- `docs:` made Quick Start lead with AFK CLI, clarified when to use `npx` versus a global AFK install, recommended companion plugins for the full skills experience, and kept `npx skills add` as the authored-skills-only path.
- `docs:` documented Turbo and execution-tracking modes so review-gated and resume requests are discoverable without reading skill internals.
- `docs:` refreshed the skill composition markdown and HTML companion so the current AFK tree no longer references the removed resume workflow and shows Turbo composing `grilling`.
- `skills:` simplified AFK Turbo launch behavior so the skill stops at the harness boundary and prints the exact user-triggered command instead of generating a launch page.
- `skills:` folded workflow resume into Turbo and execution-tracking modes, removed `afk-resume-workflow` from the catalog, and let Turbo compose the `grilling` primitive before Plannotator setup.
- `skills:` aligned Sprint and execution tracking with Turbo's preflight/review posture by adding short grilling before weak Plannotator setup context and recommending `/plannotator-review` at review gates.
- `skills:` added a Plannotator annotation gate after `afk-to-prd-spec` writes local PRD/spec artifacts so user feedback is resolved before slicing or execution consumes the spec.
- `skills:` added a folder-level Plannotator annotation gate after `afk-to-issues` writes local checkpoint packets so packet content is reviewed before tracked execution starts.
- `skills:` added `afk-delegate` as a supervised external-agent utility and removed raw cmux/tmux entries from the catalog in favor of live/background transport references.
- `skills:` renamed the composition role from `flow` to `workflow`, including bundled catalog values, show output, visualization docs, and README language.
- `skills:` clarified AFK Sprint so manual composed skills are explicit user-invocation boundaries instead of silent internal steps.
- `skills:` pointed Turbo and execution tracking at `yggtree` for parallel worktrees before falling back to native git worktree commands.
- `skills:` shortened AFK-owned manual skill descriptions and default prompts so `autoInvocation: false` skills read like explicit invocation surfaces instead of auto-discovery triggers.

### Fixed

- `cli:` normalized skill description parsing so YAML block-scalar markers and leading blank descriptions no longer leak into `afk skills list` or `show` output.

## v0.6.0 - 2026-06-16

### Added

- `plugins:` added Plannotator Tot as an opt-in global plugin installer for git-backed Markdown and HTML publishing.
- `skills:` added Plannotator's compound report, `/goal` setup, and visual explainer skills to the default global skill manifest.
- `skills:` added Plannotator's Effective HTML skills as opt-in external recommendations for self-contained HTML reports, plans, and diagrams.
- `skills:` added `afk-resume-workflow` to continue feature or AFK workflow work from durable repo artifacts after context resets.

### Changed

- `skills:` renamed `afk-workflow` to `afk-artifact-workflow` so AFK workflow requests mean Compass orchestration, while the artifact skill stays focused on durable workflow artifacts, storage, next-artifact suggestions, and handoff state.
- `skills:` tightened `afk-doc-craft` so agent-facing prompt and rule surfaces route to skill design instead of reader-facing documentation craft.
- `skills:` trimmed repeated trigger prose from skill bodies so descriptions own invocation and loaded instructions stay focused on runtime behavior.
- `skills:` added Matt Pocock's `teach` skill as an opt-in manifest item for explicit stateful learning workflows.
- `skills:` added Matt Pocock's `grill-me` skill for plan/design interrogation and retired `afk-deep-interview` from default install and auto-routing.
- `skills:` replaced `incremental-implementation` in the AFK manifest with `source-driven-development` and `doubt-driven-development` for human-gated execution discipline.
- `skills:` taught `afk-compass` and `afk-resume-workflow` to select a named execution discipline before implementation or delegation instead of treating execution tracking as the only execution skill.
- `skills:` taught `afk-execution-tracking` to record selected execution bundles, discipline evidence, and active checkpoints with an always-array marker before review, while treating commit hashes as receipts and tracking artifacts as explicit-ask commits only.
- `skills:` made skill invocation policy sync both directions so `autoInvocation: true` re-enables model discovery even when an installed skill shipped disabled, while `write-a-skill` and `to-issues` remain manual.
- `skills:` tightened `afk-pickup` so temp handoff resumes check direct `/tmp` paths before broader searches and avoid fragile shell search patterns.
- `plugins:` moved Impeccable back to the plugin installer manifest through its official installer.
- `hooks:` removed the AFK execution-tracking stop hook from the default hook manifest.
- `cli:` made `afk show` inspect the active setup source by default, retired the local manifest editor route from `afk configure`, and changed the plain `afk` lobby source action to save a new `--default-source`.
- `cli:` renamed the setup plugins surface from utils to plugins, including `plugins.json`, `afk setup plugins`, `afk show --plugins`, and setup selection labels.

## v0.5.4 - 2026-06-06

### Added

- `cli:` added conservative setup target detection so rules, MCPs, hooks, and additional skill-provider installs use detected compatible agent surfaces by default.
- `cli:` added `~/.agents/afk/setup-targets.json` for custom local agent target evidence paths, keeping machine-specific target configuration out of `presets.json`.
- `cli:` added interactive setup source selection before manifest loading, with `--source` for one-run overrides and `--default-source` for saving the preselected default.
- `cli:` added `--verbose` for setup delegation so AFK can keep noisy upstream installer output hidden by default while still exposing raw CLI logs on demand.
- `repo:` added a shadcn-compatible GitHub registry entrypoint with an `afk-manifests` item that installs the default AFK manifest bundle into project-local `./afk/manifests/`.

### Changed

- `cli:` replaced `afk setup skills --include-external` with `--all` so users can install every skill in the manifest instead of only default skills.
- `cli:` changed empty setup target lists to mean "no resolved target" instead of expanding to every supported rules or MCP target; explicit `--agent` flags still override detected targets.
- `cli:` changed `--yes` setup runs to require an explicit or saved source before installing from a manifest.
- `cli:` clarified guided setup prompts so rules, MCPs, and hooks name their destination purpose instead of using a vague shared "agent targets" label.
- `skills:` renamed `ai-companion` to `afk-compass` and expanded it into the AFK entry-point router for AFK-native and recommended external skills.
- `skills:` moved cross-skill routing out of individual AFK skills and into `afk-compass`.
- `skills:` tightened default activation, routing, and ambiguity handling across AFK skills so guided workflows stay opt-in unless the task clearly calls for them.
- `skills:` tightened `afk-ask` around stable advisor behavior while moving volatile provider and model details into a reference file.
- `skills:` taught `afk-compass` to route frontend design and UI-quality work to plugin-installed Impeccable skills when available.

### Fixed

- `cli:` made guided MCP delegation pass `add-mcp -y` after AFK has collected MCP and target-agent choices, and now clearly reports when selected MCPs have no target agents instead of silently doing nothing.
- `cli:` kept plugin setup non-interactive for `npx`-backed installers by passing npm's own `--yes` flag before the package name, starting with the Impeccable plugin installer.

## v0.5.3 - 2026-06-01

### Added

- `release:` added a tag-triggered GitHub Actions workflow that publishes `@logbookfordevs/afk` to npm after verifying the tag, `main` tip, AFK typecheck, AFK tests, and package dry run.
- `release:` added a root `pnpm afk:version <patch|minor|major>` helper that runs `npm version` from inside `packages/afk`.
- `cli:` added an interactive setup banner notice when a newer `@logbookfordevs/afk` release is available on npm.
- `cli:` added a compact additional-agent prompt for skill installs that explains `.agents/skills` as always included, then passes selected Claude Code, Kiro CLI, Kilo Code, Pi, and Droid targets through to the official `skills` CLI with `--agent`, including noninteractive `afk setup skills --yes --agent ...` runs.

### Changed

- `release:` renamed the publishable AFK CLI package to `@logbookfordevs/afk` and made npm the recommended user-facing install path.
- `release:` replaced the AFK version-bump script with a manual changelog-first release flow using npm version tagging and an exact tag push.
- `cli:` refined guided setup so a plugins-only route no longer asks for agent targets, and the setup banner now points to `afk setup refresh` when local manifests may be stale.
- `docs:` moved the hosted `install.sh` path out of the public setup journey; `scripts/install.sh --local` is now documented as a development helper.
- `docs:` removed maintainer-only publish commands from the public README so contributors see install and development guidance instead of private release steps.

## v0.5.2 - 2026-05-27

### Added

- `cli:` added top-level `afk --version` and `afk -v` output sourced from the CLI package metadata.
- `cli:` added hook installation as a first-class setup area, with `hooks.json`, interactive selection, manifest show/configure support, dry-run planning, and safe merging into Codex, Claude Code, and local Cursor hook configs.
- `cli:` added the AFK execution-tracking stop hook source and hook install planning for copying managed hook scripts into agent-specific hook folders.
- `skills:` added `afk-pickup` as a manual support skill for finding and resuming disposable handoff notes from the OS temp directory.
- `skills:` added Matt Pocock's external `handoff` skill to the default setup recommendations with manual invocation, pairing it with `afk-pickup` for the next-session resume flow.
- `site:` added the AI Field Kit site and exposed the canonical installer at `/install.sh`.
- `docs:` added README guidance for the hosted install path, hook manifests, shorter setup area commands, and the renamed `afk-doc-craft` documentation skill.

### Changed

- `cli:` changed global rules sync to merge the AFK managed region into each agent's own rule file instead of replacing Codex, Antigravity/Agy, or OpenCode hosts with symlinks.
- `cli:` replaced the setup refresh flag with `afk setup refresh`, including `--local` support for refreshing project-level `./afk/manifests`.
- `cli:` added Cursor aliases for local hook setup while keeping Cursor out of general rule/MCP/plugin agent targeting.
- `cli:` made `afk setup rules`, `afk setup skills`, `afk setup mcps`, `afk setup plugins`, and `afk setup hooks` the canonical area commands while keeping older `sync`/`install` forms as compatibility aliases where still supported.
- `cli:` expanded setup help so `afk setup --help` lists setup subcommands and each setup area help screen explains shared options instead of showing bare flags.
- `cli:` refined the AFK terminal banner colors for a warmer, more legible setup experience.
- `release:` added an AFK version bump helper that promotes the current changelog TBD section, updates the CLI package version, and refreshes the pinned install example.
- `skills:` renamed `afk-documentation-authoring` to `afk-doc-craft` across the skill directory, README, manifests, and dependent skill references.
- `skills:` refined `afk-execution-tracking` around active checkpoint files, review gates, split-plan handoffs, and stale-tracking recovery.
- `docs:` updated README setup docs to prefer the hosted `https://ai-field-kit.logbookfordevs.com/install.sh` path.

## v0.5.1 - 2026-05-19

### Changed

- `cli:` removed the separate workflow manifest and command-sync lane; workflow-style AFK procedures now ship through `skills.json` as manual-invocation skills.
- `cli:` renamed the AFK Gemini target to Antigravity/Agy, kept `gemini` as a compatibility alias, switched MCP delegation to `add-mcp -a antigravity`, and routed RTK project setup through `rtk init --agent antigravity`.
- `sync:` removed the deprecated `sync-ai-agents.sh`, `sync-ai-workflows.sh`, and `sync-ai-mcps.py` scripts now that setup routes through the AFK CLI and upstream installer CLIs.

### Fixed

- `cli:` restored the tracked AFK CLI source package and release packaging that were missing from the `v0.5.0` release, so the published archive now includes the runnable setup router code instead of only documenting it.
- `cli:` restored `afk manifests show`, refresh-only `afk setup --refresh-defaults`, remote-first manifest refresh behavior, and clean release packages that fetch manifests remotely.

## v0.5.0 - 2026-05-19

### Added

- `cli:` added the initial AFK CLI package under `packages/afk`, centered on `afk setup` as an inspect-first setup router for rules, skills, MCPs, and plugins.
- `cli:` added a warm guided setup experience with an AFK banner, scope selection, and granular checkboxes for setup areas, agents, skills, MCPs, and plugins.
- `cli:` added remote-owned JSON manifests for skills, MCPs, plugins, rules, and presets so recommendations can evolve without patching the CLI.
- `cli:` added editable local manifest storage under `~/.agents/afk/manifests`, plus `--init-only`, `--empty`, `--refresh-defaults`, and `--defaults-source` setup modes.
- `cli:` added `afk manifests configure` for authoring global or repo-local manifest files and `afk manifests show` for inspecting global or project-local manifest state.
- `cli:` added rules setup that injects AFK rules into managed regions inside host rule files without replacing user-owned content.
- `cli:` added non-interactive delegated skill installs through `skills add --global --yes`, letting the official `skills` CLI handle agent target fanout.
- `cli:` added initial AFK-owned rule support for Codex, Claude Code, Gemini, and OpenCode; skills and MCP coverage remains owned by their upstream CLIs.
- `cli:` added `afk setup plugins` for curated plugins, starting with Plannotator and RTK delegated installs plus RTK initialization for selected agents.
- `cli:` added best-effort plugin installation and grouped setup summaries so one plugin failure does not block the rest of the selected setup route.
- `cli:` added release-asset packaging and install scripts for GitHub Releases while keeping `--source local` available as an explicit development escape hatch.
- `skills:` added `afk-workflow` as the activatable doctrine skill for artifact boundaries, RFC positioning, implementation planning, execution tracking handoff, and default artifact conventions.
- `skills:` added `afk-execution-tracking` for checkpointed implementation after a plan exists, including task status, validation, engineer/product review gates, resume context, and parallel-agent coordination.

### Changed

- `cli:` keeps workflow-style AFK procedures in `skills.json` as manual-invocation skills instead of maintaining a separate workflow manifest or command-sync lane.
- `rules:` replaced inline/imported AFK workflow doctrine in `AGENTS.md` with a small trigger that invokes the `afk-workflow` skill when workflow artifacts, specs, plans, RFCs, or tracking are involved.
- `skills:` standardized generated workflow artifacts around the repo/user convention first, with AFK fallback defaults under `docs/<task-slug>/<task-slug>.<type>.md` and task references under `docs/<task-slug>/references/`.
- `skills:` renamed `afk-ask-gemini` to `afk-ask` and generalized it into a standalone local advisor skill for Claude, Codex, and Gemini CLIs, preserving reusable artifacts while keeping the advisor read-only by default.
- `skills:` aligned artifact-writing skills with repo/user artifact rules instead of hardcoded AFK paths, using `afk-workflow` as the fallback convention.
- `docs:` reframed the README around "standalone skills with an optional workflow path," added the current AFK workflow map, and removed maintainer-only handoff-contract details from the public README.

## v0.1.1 - 2026-04-08

- `repo:` started lightweight versioning for changelog entries instead of relying only on date buckets.
- `skills:` introduced the first AFK spec-driven primary skill set around brainstorming, deep interview, and decision-shaping before implementation.
- `skills:` refactored `afk-brainstorming-facilitator` by rebasing it on the original BMAD brainstorming architecture, while adapting it to AFK paths, lighter setup, stronger partnership tone, and durable `artifacts/`-based session persistence.
- `skills:` replaced `afk-discuss-implementation-decisions` with `afk-coding-tradeoffs`, a more AFK-native skill for resolving UX and implementation trade-offs with Truss as the decision lens and reusable decision artifacts in `docs/decisions/`.
- `skills:` strengthened `afk-structured-debugging` around root-cause flow while preserving the earlier "what should happen vs what is happening" comparison experience.
- `skills:` removed `afk-dx-coding-playbook` and `afk-code-simplify` after deciding those roles were either too broad or better consumed from external skill sources directly.
- `docs:` expanded the README with workflow guidance, framework pairings, artifact lifecycle explanations, and acknowledgements to the upstream projects that informed AFK.

## 2026-03-23

- `workflows:` added the `/typecheck` workflow with a report-and-approval loop for TypeScript validation.
- `skills:` generated Codex skills from synced workflow documents so workflows can surface as reusable AFK skills.
- `rules:` updated TypeScript validation guidance to require user confirmation before the validation flow proceeds.

## 2026-03-17

- `sync:` updated the Codex CLI workflow sync strategy to use root-level `afk-` prefixed symlinks.
- `workflows:` migrated several AI skills into workflow documents, including interactive code review, cinematic landing page builder, and PR description generation.
- `docs:` refreshed the README and sync guidance to match the newer workflow model.

## 2026-03-16

- `repo:` established the current repository structure and baseline documentation.
- `skills:` removed the `logbookfordevs-context` skill from this repository.
- `scripts:` removed the older worktree management script.

## 2026-03-11

- `mcps:` introduced the JSON MCP registry and the Python sync script for distributing MCP server configuration across agents.
- `mcps:` removed the older Kiro-specific MCP rule path in favor of the new shared sync flow.

## 2026-03-09

- `skills:` added the Spline 3D integration skill with guides, performance notes, and React/vanilla examples.
- `docs:` clarified `motion` installation wording and added Tailwind CSS v4 reference links.

## 2026-03-03

- `rules:` added per-project `AGENTS.md` support and stronger guidance around skill evaluation before code modification.
- `docs:` added preferred Tailwind CSS v4 usage guidance.

## 2026-02-27

- `rules:` added Motion library guidance and TypeScript compilation requirements.
- `skills:` refined `dx-code-review` guidance to better match its intended review/refactor role.

## 2026-02-25

- `skills:` evolved the MELP framework through acronym and boundary updates before it was later removed from this repository.
- `rules:` added a rule against starting the development server by default.

## 2026-02-23

- `skills:` renamed `expressive-frontend-design` to `animated-driven-frontend`.
- `skills:` added deeper reference documentation for the animated frontend skill, including dials, guardrails, modes, and patterns.
- `skills:` added OpenAI agent metadata and refined multiple skill descriptions for discovery.
- `skills:` introduced the original MELP evaluation framework in skill form.

## 2026-02-22

- `skills:` introduced the expressive frontend design skill, which later evolved into `animated-driven-frontend`.
- `skills:` added the cinematic landing page builder skill.
- `skills:` updated LogbookForDevs guidance with stronger branding, attribution, and support requirements.

## 2026-02-17

- `rules:` introduced mandatory cross-file impact analysis for contract-touching changes.

## 2026-02-16

- `skills:` broadened `dx-code-review` so it could support a wider range of coding and refactor tasks.
- `docs:` expanded DX-oriented coding guidance in the repository rules.

## 2026-02-11

- `skills:` added PR story flow, spec creation/execution, interactive code review, planning, and PR description generation skills.

## 2026-02-02

- `skills:` added LogbookForDevs skill guidance and usage context.

## 2026-01-26

- `scripts:` added and iterated on worktree management tooling.
- `sync:` moved rule and workflow synchronization toward symlink-based flows for a single source of truth.

## 2026-01-22

- `sync:` added support for syncing skills into the `.cursor` directory.
- `skills:` improved MELP evaluation documentation formatting.

## 2026-01-19

- `repo:` consolidated documentation and introduced new skills for documentation authoring, code review, and debugging.
- `scripts:` removed older deprecated scripts and refreshed workflow documentation.

## 2026-01-14

- `workflows:` added feature brief and specification creation workflows.
- `scripts:` introduced early repository helper scripts.

## 2025-11-18

- `rules:` created the initial `AGENTS.md` foundation for repository-wide agent behavior.

## 2025-11-17

- `skills:` added early MELP, bug debugging, and PR description guidance documents.
- `docs:` updated language guidance as part of the repository foundation.

## 2025-08-20

- `workflows:` added and refined the PR Mermaid flow workflow.

## 2025-07-30

- `docs:` added the early documentation and code review guidance that seeded this repository.
- `workflows:` added the guide for generating effective pull request descriptions.
