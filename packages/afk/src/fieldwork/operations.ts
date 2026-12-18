import { ProcessOutput } from "./process-output.js";
import { installSkills, type InstallProgress, type InstallRunner } from "./skill-install.js";
import { updateSkills, type UpdateProgress } from "./skill-update.js";
import { SkillUpdateSchedule } from "./skill-schedule.js";
import { sharingState, setSharing } from "./sharing.js";
import { deleteSkill, previewDeletion } from "./deletion.js";
import { fetchStack, manifestUrl, validateStack, type SkillStack } from "./stacks.js";
import { randomUUID } from "node:crypto";
import { readdir, readFile, realpath, stat } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { runCommand as run, type CommandResult } from "./command-runner.js";
import { containsControl, DISCOVERY_AGENTS, DISCOVERY_WINDOWS, isProfileGroup, LOCAL_PROFILE_SOURCE, PROJECT_SOURCE_PREFIX, profileGroups, projectOf, sourceProject, SettingsStore, UPLOADED_SOURCE, validateSettings, skillName, type Profile, type ProfileGroup, type Settings } from "./settings.js";
import { restoreInvocations, setInvocation } from "./invocation.js";
import { restoreDescriptions, saveProjectDescription } from "./project-description.js";
import { openSkillEditor, saveSkillDescription, saveSkillEdit, type UpdatesChoice } from "./skill-editor.js";
import { adoptSkill, type AdoptDestination } from "./adopt.js";
import { trackToolRun } from "./tool-run.js";
import { resolveDuplicate } from "./duplicates.js";
import { SourcePreparation } from "./preparation.js";
import { globalSkillOn, SkillLibrary } from "./skills.js";
import { readNativeMetadata } from "./skill-metadata.js";
import { RulesWorkspace, type RulesFile, type RulesPreview } from "./rules.js";
import { Library, type GitRunner, type Storage } from "./library.js";
import { storeSkills, type StagedSkill } from "./library-install.js";
import { originOf } from "./skill-origin.js";
import { applyLibraryInit, planLibraryInit } from "./library-init.js";
import { Backup } from "./library-backup.js";
import { Restore } from "./library-restore.js";
import { operationCatalog, type Operation } from "./operation-catalog.js";
import { projectStatus } from "./projects.js";
import { migrateProject } from "./project-skills.js";
import type { AsideMove } from "./aside.js";
import { Uploads } from "./upload-install.js";
import { addToCore, dropFromCore, isRepositorySource, kitStatus, placeOf, toolOwner, type InstallCandidate } from "./kit.js";
import { agentFolderState, changeAgentFolders } from "./agent-folder-operations.js";
import { fingerprint, migrateSettings, sourceIdentity, type MigrationChoices } from "./migration.js";

function validateInput(operation: Operation, data: Record<string, unknown>): void {
  for (const key of Object.keys(data)) {
    if (!Object.hasOwn(operationCatalog[operation].input, key)) throw new Error(`Unknown ${operation} input field: ${key}. Read manage describe ${operation}.`);
  }
  const requiredText: Partial<Record<Operation, string[]>> = {
    "project/remove": ["name"], "source/install": ["source", "scope", "agent"],
    "pack/remove": ["id"], "pack/read": ["id"], "pack/manifest": ["id"],
    "kit/add": ["to"], "kit/drop": ["name"], "kit/machine-only": ["name"], "kit/follow": ["source"],
    "kit/install-preview": ["source"], "kit/install-read": ["source", "name"], "kit/install": ["source", "to"], "kit/upload-install": ["upload", "to"],
    activation: ["id", "scope"], "project/save": ["name", "path"],
    invocation: ["name", "scope"], "skill/toggle": ["name", "scope"], "skill/adopt": ["name", "to"], "skill/resolve-duplicate": ["name", "scope", "keep"],
    "skills/update": ["scope"], "skills/reapply": ["scope"], "skills/delete-preview": ["scope"], "skills/bulk": ["scope", "action"],
    "skills-sharing/state": ["scope"], "skills-sharing/set": ["scope"],
    "skill/delete-preview": ["name", "scope"], "skill/delete": ["name", "scope"],
    "skill/availability": ["name", "scope"], "skill/read": ["name", "scope"], "skill/editor": ["name"], "skill/edit": ["name", "file"], "skill/description": ["name"],
    "rules/existing": ["id"], "rules/adopt": ["id"], "rules/overwrite": ["id"],
    "rules/disconnect": ["id"], "discovery-window": ["agent", "window"], "agent-folders/enable": ["path"], "agent-folders/disable": ["path"], "agent-folders/remove": ["path"], "agent-folders/add": ["name", "global"],
    "migration/apply": ["fingerprint"],
    "backup/connect": ["url"], "backup/create": ["name"], "backup/restore": ["id"], "restore/inspect": ["repository"], "restore/start": ["repository"],
    "backup/keep": ["id"], "backup/discard": ["id"], "backup/take-update": ["name"], "backup/restore-saved": ["name"],
  };
  const optionalText: Partial<Record<Operation, string[]>> = {
    "pack/save": ["id", "name", "source", "description"], "kit/drop": ["from"], "kit/add": ["source"], "kit/install": ["packName", "scope", "agent"], "kit/upload-preview": ["archive", "name", "folder"], "kit/upload-install": ["packName"], "project/save": ["previous"],
    "skill/read": ["file", "folder"], "skill/editor": ["file"], "skill/edit": ["updates"], "skill/description": ["description", "scope"], "rules/save": ["expectedHash"], folders: ["path"], "agent-folders/add": ["project"],
  };
  for (const key of requiredText[operation] ?? []) {
    if (typeof data[key] !== "string" || !data[key].trim()) throw new Error(`Provide ${key} as a nonempty string.`);
  }
  for (const key of optionalText[operation] ?? []) {
    if (data[key] !== undefined && typeof data[key] !== "string") throw new Error(`Provide ${key} as a string.`);
  }
  if (operation === "skill/edit" && typeof data.content !== "string") throw new Error("Provide content as a string.");
  if (operation === "skill/adopt" && !["library", "machine"].includes(String(data.to))) throw new Error("Choose library or machine.");
  for (const key of ["local", "update", "clean", "enabled", "confirmed", "prepare", "brief", "bookmark", "reset"]) {
    if (data[key] !== undefined && typeof data[key] !== "boolean") throw new Error(`Provide ${key} as true or false.`);
  }
  if (operation === "skills/delete-preview" || operation === "skills/bulk" || (operation === "skills/update" && data.names !== undefined)) {
    if (!Array.isArray(data.names) || !data.names.length || !data.names.every(skillName) || new Set(data.names).size !== data.names.length) throw new Error("Select unique skill names.");
  }
  if (operation === "skills/bulk") {
    if (!["enable", "disable", "invocation", "delete"].includes(String(data.action))) throw new Error("Choose a supported bulk action.");
    if (data.action === "invocation" && (typeof data.mode !== "string" || !["", "Manual only", "Automatic allowed"].includes(data.mode))) throw new Error("Choose a supported invocation mode.");
  }
  if (operation === "invocation" && typeof data.mode !== "string") throw new Error("Provide an invocation mode.");
  const inProject = typeof data.scope === "string" && data.scope !== "Global";
  if (inProject && (operation === "skill/toggle" || operation === "skill/availability" || operation === "skills/bulk" && (data.action === "enable" || data.action === "disable"))) throw new Error("A project's skills are always on. Delete a skill to remove it from the project.");
  if (inProject && operation === "activation" && data.enabled === true) throw new Error("Packs are Global only. A project keeps its own skills.");
  if (operation === "tool/run" && !Number.isSafeInteger(data.id)) throw new Error("Provide a numeric saved tool ID.");
  if (operation === "rules/preview" || operation === "rules/sync") {
    if (!Array.isArray(data.ids) || !data.ids.length || !data.ids.every(skillName) || new Set(data.ids).size !== data.ids.length) throw new Error("Choose unique rule destination IDs.");
  }
}

export async function runTool(command: string, args: string[], cwd: string, signal?: AbortSignal, onOutput?: (text: string) => void): Promise<{ output: string; code: number }> {
  const result: CommandResult = await run({ command, args, cwd, signal, step: "The tool command", idleTimeoutMs: 10 * 60_000, timeoutMs: 30 * 60_000, ...(onOutput ? { onOutput } : {}) });
  return { output: result.output, code: result.code };
}

const TOOL_OUTPUT_LIMIT = 100_000;

function hasNoRepository(source: string): boolean {
  return source === LOCAL_PROFILE_SOURCE || source === UPLOADED_SOURCE || sourceProject(source) !== undefined;
}

const UPLOADED_MANIFEST = "includes uploaded skills. They are saved in your library and have no repository to publish, so this can't be exported as a manifest.";

export class FieldworkOperations {
  private readonly library: SkillLibrary;
  private readonly rules: RulesWorkspace;
  private readonly lifecycle = new AbortController();
  private readonly inFlight = new Map<number, { operation: string; settled: Promise<void> }>();
  private nextFlight = 0;
  private readonly preparation = new SourcePreparation(this.lifecycle.signal);
  private installController: AbortController | null = null;
  private skillInstall: InstallProgress | null = null;
  private updateController: AbortController | null = null;
  private skillUpdate: UpdateProgress | null = null;
  installRunner: InstallRunner | undefined;
  restoreRunner: GitRunner | undefined;
  private restoreController: AbortController | null = null;
  private mutations: Promise<void> = Promise.resolve();
  private readonly toolRuns: Record<number, { pending: boolean; output: string; code?: number; warnings?: string[] }> = {};
  readonly schedule: SkillUpdateSchedule;
  readonly backup: Backup;
  private readonly uploads: Uploads;
  private projectsReady: Promise<void> | undefined;
  private projectMigration: { migrated: string[]; kept: { project: string; skills: string[] }[]; movedAside: { project: string; moves: AsideMove[] }[]; failed: { project: string; error: string }[] } = { migrated: [], kept: [], movedAside: [], failed: [] };

  constructor(readonly store: SettingsStore) {
    this.backup = new Backup(new Library(store.home), undefined, { signal: this.lifecycle.signal, isOn: async name => globalSkillOn(await store.read(), name) });
    this.library = new SkillLibrary(store);
    this.uploads = new Uploads(store, this.library, {
      define: (existing, id, name, groups) => this.packFrom(existing, id, name, groups, {}),
      save: (settings, pack) => this.replacePack(settings, pack, profileGroups(pack)),
    });
    this.rules = new RulesWorkspace(store);
    this.schedule = new SkillUpdateSchedule(store.home);
  }

  get skillUpdatePending(): boolean {
    return Boolean(this.skillUpdate?.pending);
  }

  private async prepareMembers(settings: Settings, groups: ProfileGroup[], pack = "the pack"): Promise<void> {
    const downloads: { group: ProfileGroup; absent: string[] }[] = [];
    for (const group of groups) {
      const absent: string[] = [];
      for (const name of group.skills) {
        try { await this.library.locateMember(settings, name, group.source); continue; } catch (error) { if (sourceProject(group.source) !== undefined) throw error; }
        if (hasNoRepository(group.source)) throw new Error(`Restore this local skill before adding it: ${name}. It has no repository source.`);
        absent.push(name);
      }
      if (absent.length) downloads.push({ group, absent });
    }
    if (downloads.length) await this.downloadPackSkills(settings, pack, downloads);
  }

  /** A project-source member is linked from Global, so no other Global copy or pack source may claim the same name. */
  private async checkProjectMembers(settings: Settings, id: string, groups: ProfileGroup[]): Promise<void> {
    const others = settings.profiles.filter(profile => profile.id !== id);
    for (const group of groups) {
      const project = sourceProject(group.source);
      for (const name of group.skills) {
        const rival = others.flatMap(profile => profileGroups(profile).map(other => ({ profile, other }))).find(({ other }) => other.skills.includes(name) && other.source !== group.source && (project !== undefined || sourceProject(other.source) !== undefined));
        if (rival) throw new Error(`${name} is also in the ${rival.profile.name} pack from ${rival.other.source}. A skill linked from a project can come from only one place.`);
        if (project === undefined) continue;
        const copy = await this.library.globalCopy(settings, name, await this.library.projectFolder(settings, project, name));
        if (copy) throw new Error(`${name} already has a Global copy at ${copy}. A pack links a project skill only when Global has none of its own: leave ${name} out of the ${project} group, or delete the Global copy first.`);
      }
    }
  }

  // Off, swap, on: activation owns links by name, so reusing it preserves every other owner of a skill.
  /**
   * Puts stored files where a skill's place says they belong: Core in the library, so they are backed up;
   * a pack in the pack cache (an uploaded one stays in the library, as it can't be downloaded again);
   * no place in machine storage, where it waits in To review.
   */
  private async placeStoredFiles(names: string[]): Promise<void> {
    const library = this.library.library;
    if (!await library.exists()) return;
    const settings = await this.store.read();
    const inventory = await this.library.inventory(settings, "Global");
    const moves = new Map<Storage, StagedSkill[]>();
    for (const name of names) {
      const from = await library.storage(name);
      if (!from) continue;
      const source = inventory.find(entry => entry.name === name)?.source;
      const repository = isRepositorySource(source) ? source : undefined;
      const inCore = settings.kit?.core.some(item => item.skills.includes(name)) ?? false;
      const inPack = settings.profiles.some(profile => profile.skills.includes(name));
      const target: Storage = inCore ? "library" : inPack ? (repository ? "pack" : "library") : "machine";
      if (target === from) continue;
      // A skill dropped from a pack that is off stays off in the pack cache rather than turning on here.
      if (target === "machine" && from === "pack" && !await library.linked(name)) continue;
      const path = library.storagePath(name, from);
      const origin = repository ? await originOf(library, name, path, from) : undefined;
      const tracked = origin?.source === repository ? origin : undefined;
      moves.set(target, [...moves.get(target) ?? [], { name, path, ...(repository ? { source: repository } : {}), ...(tracked?.skillPath ? { skillPath: tracked.skillPath } : {}), ...(tracked?.revision ? { revision: tracked.revision } : {}) }]);
    }
    const where: Record<Storage, string> = { library: "the library", pack: "the pack cache", machine: "this machine" };
    for (const [destination, staged] of moves) await storeSkills(this.store, staged, { destination, message: `Move ${staged.map(skill => skill.name).join(", ")} to ${where[destination]}` });
  }

  private async replacePack(settings: Settings, next: Profile, groups: ProfileGroup[]): Promise<void> {
    const previous = settings.profiles.find(profile => profile.id === next.id);
    const scopes = [...(previous?.enabled ?? [])];
    if (!previous || !scopes.length) {
      settings.profiles = [...settings.profiles.filter(profile => profile.id !== next.id), next];
      await this.store.save(settings);
      return;
    }
    await this.prepareMembers(settings, groups, next.name);
    const restored: Profile = { ...structuredClone(previous), enabled: [] };
    const position = settings.profiles.indexOf(previous);
    for (const scope of scopes) await this.library.activate(settings, previous.id, scope, false);
    const swap = (profile: Profile): void => { settings.profiles = settings.profiles.map((item, index) => index === position ? profile : item); };
    swap({ ...next, enabled: [], ready: true });
    const turnedOn: string[] = [];
    try {
      for (const scope of scopes) { await this.library.activate(settings, next.id, scope, true); turnedOn.push(scope); }
    } catch (error) {
      for (const scope of turnedOn) await this.library.activate(settings, next.id, scope, false);
      swap(restored);
      for (const scope of scopes) await this.library.activate(settings, previous.id, scope, true);
      throw error;
    }
  }

  private packFrom(existing: Profile | undefined, id: string, name: string, groups: ProfileGroup[], extras: { description?: string; origin?: string; sourceNames?: Record<string, string>; follow?: boolean }): Profile {
    if (existing?.follow && extras.follow === undefined) throw new Error(`${existing.name} follows the ${sourceProject(existing.source)} project, so its members are that project's skills. Add or remove them in the project.`);
    const merged = new Map<string, string[]>();
    for (const group of groups) merged.set(group.source, [...new Set([...(merged.get(group.source) ?? []), ...group.skills])]);
    const combined = [...merged].map(([source, skills]) => ({ source, skills }));
    const origins = new Map<string, string[]>();
    for (const group of combined) for (const skill of group.skills) origins.set(skill, [...(origins.get(skill) ?? []), group.source]);
    const collisions = [...origins].filter(([, sources]) => sources.length > 1);
    if (collisions.length) throw new Error(`Each skill can come from only one source. ${collisions.map(([skill, sources]) => `${skill} is selected from ${sources.join(" and ")}`).join("; ")}. Keep it in one source.`);
    const description = extras.description ?? existing?.description, origin = extras.origin ?? existing?.origin, sourceNames = extras.sourceNames ?? existing?.sourceNames;
    return {
      id, name, source: combined[0]!.source, skills: combined.flatMap(group => group.skills),
      ...(combined.length > 1 ? { groups: combined } : {}),
      ...(extras.follow ? { follow: true } : {}),
      ...(description ? { description } : {}), ...(origin ? { origin } : {}), ...(sourceNames ? { sourceNames } : {}),
      enabled: existing?.enabled ?? [], ready: existing?.ready ?? false,
    };
  }

  /** A followed pack's members: the project's own skill folders, less any that a Global copy or another pack already claims. Undefined while the project is away. */
  private async followedMembers(settings: Settings, pack: Pick<Profile, "id" | "source">): Promise<{ skills: string[]; skipped: { name: string; reason: string }[] } | undefined> {
    const project = sourceProject(pack.source);
    if (project === undefined || (await projectStatus(this.store, settings))[project] !== "present") return undefined;
    const root = this.library.root(settings, project);
    const folders = (await readdir(root, { withFileTypes: true }).catch(() => [])).filter(entry => entry.isDirectory() && skillName(entry.name) && !entry.name.startsWith("."));
    const skills: string[] = [], skipped: { name: string; reason: string }[] = [];
    for (const { name } of folders.sort((a, b) => a.name.localeCompare(b.name))) {
      if (!(await stat(join(root, name, "SKILL.md")).catch(() => undefined))?.isFile()) continue;
      try { await this.checkProjectMembers(settings, pack.id, [{ source: pack.source, skills: [name] }]); skills.push(name); }
      catch (error) { skipped.push({ name, reason: error instanceof Error ? error.message : "Claimed elsewhere." }); }
    }
    return { skills, skipped };
  }

  private followSkipped: Record<string, { name: string; reason: string }[]> = {};

  /** Followed packs whose saved members no longer match their project, with the members they should have. */
  private async followDrift(settings: Settings): Promise<{ pack: Profile; skills: string[] }[]> {
    const drift: { pack: Profile; skills: string[] }[] = [];
    for (const pack of settings.profiles) {
      if (!pack.follow) continue;
      const found = await this.followedMembers(settings, pack);
      if (!found) continue;
      if (found.skipped.length) this.followSkipped[pack.id] = found.skipped; else delete this.followSkipped[pack.id];
      if (found.skills.length && JSON.stringify(found.skills) !== JSON.stringify(pack.skills)) drift.push({ pack, skills: found.skills });
    }
    return drift;
  }

  // Runs inside the mutation queue: replacePack exposes new members and withdraws only AFK-owned links for dropped ones.
  private async syncFollowed(): Promise<string[]> {
    const settings = await this.store.read();
    const changed: string[] = [];
    for (const { pack, skills } of await this.followDrift(settings)) {
      await this.replacePack(settings, { ...pack, skills }, [{ source: pack.source, skills }]);
      changed.push(pack.id);
    }
    return changed;
  }

  private async installCandidates(settings: Settings, source: string, scope = "Global"): Promise<InstallCandidate[]> {
    const names = await this.preparation.discover(source);
    const directory = await this.preparation.directory(source);
    const paths = await this.preparation.paths(source);
    const inventory = await this.library.inventory(settings, scope);
    return await Promise.all(names.map(async name => {
      const { description } = await readNativeMetadata(join(directory, name));
      const entry = inventory.find(item => item.name === name);
      const tool = toolOwner(settings, name);
      const inKit = placeOf(settings, name);
      const state: InstallCandidate["state"] = tool ? "tool" : !entry ? "new" : entry.source && sourceIdentity(entry.source) === sourceIdentity(source) ? "installed" : "conflict";
      return {
        name, description, state,
        ...(paths[name] ? { path: paths[name] } : {}),
        ...(tool ? { tool: tool.name } : {}),
        ...(state === "conflict" && entry?.source ? { installedFrom: entry.source } : {}),
        ...(inKit ? { inKit } : {}),
      };
    }));
  }

  private async installWithDestination(data: Record<string, unknown>): Promise<unknown> {
    const { store, library } = this;
    const settings = await store.read();
    const source = String(data.source).trim(), to = String(data.to);
    const requested = data.names === undefined ? [] : data.names;
    if (!Array.isArray(requested) || !requested.every(skillName) || new Set(requested).size !== requested.length) throw new Error("Choose unique skill names.");
    const replace = data.replace === undefined ? [] : data.replace;
    if (!Array.isArray(replace) || !replace.every(skillName)) throw new Error("Provide replace as an array of skill names.");
    const pack = settings.profiles.find(profile => profile.id === to);
    if (!["review", "core", "machine", "later", "new-pack"].includes(to) && !pack) throw new Error("Choose a destination: review, core, machine, later, new-pack, or a pack ID.");
    if (data.scope !== undefined && data.scope !== "Global" && to !== "machine") throw new Error("Only This machine can install into a project. Core and packs start from Global.");
    const scope = String(data.scope ?? "Global");
    if (scope !== "Global" && !settings.projects.some(project => project.name === scope)) throw new Error("Choose a configured project.");
    if (to !== "later" && !requested.length) throw new Error("Choose at least one skill.");
    // Core and packs add to a skill's places; This machine only means "not in the kit", so a skill
    // already in Core or a pack keeps that place instead (moving one is Skills → Move).
    const kept = to === "machine" ? requested.filter(name => { const place = placeOf(settings, name); return place !== undefined && place !== "This machine"; }) : [];
    const names = requested.filter(name => !kept.includes(name));
    const bookmarkName = typeof data.name === "string" ? data.name.trim() : undefined;
    if (data.name !== undefined && (to !== "later" || !bookmarkName || bookmarkName.length > 120 || containsControl(bookmarkName))) throw new Error("Give the bookmark a name of up to 120 characters, for Try later only.");
    const finish = async (extra: Record<string, unknown> = {}): Promise<unknown> => {
      const latest = await store.read();
      return { ok: true, to, ...(kept.length ? { kept } : {}), ...extra, status: kitStatus(latest, await library.inventory(latest, "Global")) };
    };

    if (to === "later") {
      const existing = settings.favoriteSources.find(item => sourceIdentity(item.source) === sourceIdentity(source));
      if (existing) {
        if (bookmarkName) existing.name = bookmarkName;
        if (existing.skills) { if (names.length) existing.skills = [...new Set([...existing.skills, ...names])]; else delete existing.skills; }
      }
      else settings.favoriteSources.push({ name: bookmarkName ?? source.replace(/#.*$/, "").replace(/\.git$/, "").replace(/\/+$/, "").split(/[/:]/).filter(Boolean).pop() ?? source, source, ...(names.length ? { skills: names } : {}) });
      await store.save(settings);
      return await finish();
    }

    if (!names.length) return await finish();
    const candidates = await this.installCandidates(settings, source, scope);
    for (const name of names) {
      const candidate = candidates.find(item => item.name === name);
      if (!candidate) throw new Error(`${name} is not in this repository.`);
      if (candidate.tool) throw new Error(`${name} is installed by ${candidate.tool}. Use that tool instead.`);
    }

    if (to === "new-pack" || pack) {
      const groups = pack ? profileGroups(pack).map(group => ({ source: group.source, skills: [...group.skills] })) : [];
      const fresh = names.filter(name => !pack?.skills.includes(name));
      if (!fresh.length) return await finish();
      const known = groups.find(group => sourceIdentity(group.source) === sourceIdentity(source));
      if (known) known.skills.push(...fresh);
      else groups.push({ source, skills: fresh });
      const packName = typeof data.packName === "string" ? data.packName.trim() : "";
      if (!pack && !packName) throw new Error("Name the new pack.");
      const next = this.packFrom(pack, pack?.id ?? "profile-" + randomUUID(), pack?.name ?? packName, groups, {});
      await this.prepareMembers(settings, [{ source, skills: fresh }], pack?.name ?? packName);
      next.ready = true;
      for (const member of next.skills) { try { await library.locate(settings, member); } catch { next.ready = false; } }
      await this.replacePack(settings, next, profileGroups(next));
      settings.machineOnly = settings.machineOnly.filter(name => !fresh.includes(name));
      await store.save(settings);
      return await finish({ id: next.id });
    }

    const conflicts = candidates.filter(item => names.includes(item.name) && item.state === "conflict" && !replace.includes(item.name));
    if (conflicts.length) throw new Error(`Already installed from another repository: ${conflicts.map(item => `${item.name} (${item.installedFrom ?? "unknown source"})`).join(", ")}. Choose to replace them, or leave them out.`);
    const toInstall = names.filter(name => candidates.find(item => item.name === name)!.state !== "installed");
    const record = (target: Settings): void => {
      if (to === "core") {
        for (const name of names) addToCore(target, name, source);
        target.machineOnly = target.machineOnly.filter(name => !names.includes(name));
      } else if (to === "machine" && scope === "Global") target.machineOnly = [...new Set([...target.machineOnly, ...names])];
    };
    const stored = scope === "Global" && await library.library.exists();
    let install: InstallProgress | undefined;
    if (toInstall.length) {
      this.installController = new AbortController();
      try {
        install = await installSkills(store, settings, [{ source, skills: toInstall }], scope, String(data.agent ?? "universal"), `Install from ${source}`, value => { this.skillInstall = value; }, AbortSignal.any([this.installController.signal, this.lifecycle.signal]), this.installRunner, to === "review" ? { unstored: true } : { destination: to === "core" ? "library" : "machine", finalize: record });
        this.skillInstall = install;
      } finally { this.installController = null; }
      if (install.code !== 0) {
        const latest = await store.read();
        return { ok: false, to, install, status: kitStatus(latest, await library.inventory(latest, "Global")) };
      }
    }
    if (!stored || !toInstall.length) {
      const latest = await store.read();
      record(latest);
      await store.save(latest);
    }
    return await finish(install ? { install } : {});
  }

  private async downloadPackSkills(settings: Settings, pack: string, downloads: { group: ProfileGroup; absent: string[] }[]): Promise<void> {
    const state: InstallProgress = { pending: true, phase: `Downloading skills for ${pack}`, output: "", completed: 0, total: downloads.length, scope: "Global", agent: "universal", label: `Turn on ${pack}`, startedAt: Date.now() };
    const output = new ProcessOutput();
    const report = (): void => { this.skillInstall = { ...state }; };
    const append = (text: string): void => { state.output = output.append(text); state.lastLine = output.lastLine(); report(); };
    this.installController = new AbortController();
    const signal = AbortSignal.any([this.installController.signal, this.lifecycle.signal]);
    report();
    try {
      for (const { group, absent } of downloads) {
        signal.throwIfAborted();
        state.item = group.source; report();
        append(`\nSource: ${group.source}\n`);
        const prepared = await this.preparation.directory(group.source, { onOutput: append, signal });
        await this.library.storePrepared(settings, prepared, absent, group.source, await this.preparation.skillPaths(group.source));
        state.completed++; report();
      }
      state.code = 0; state.phase = `Downloaded skills for ${pack}`;
    } catch (error) {
      if (signal.aborted) { state.cancelled = true; state.code = 130; state.phase = "Download cancelled"; }
      else { state.code = 1; state.phase = "Download failed"; append(error instanceof Error ? error.message : "Download failed"); }
      throw error;
    } finally {
      delete state.item; state.pending = false; state.finishedAt = Date.now(); report();
      this.installController = null;
    }
  }

  private packManifest(settings: Settings, id: string): SkillStack {
    const label = (source: string): string => source.replace(/\.git$/, "").replace(/\/+$/, "").split(/[/:]/).filter(Boolean).pop() ?? source;
    if (id === "core") {
      if (settings.kit?.core.some(entry => entry.source === UPLOADED_SOURCE && entry.skills.length)) throw new Error(`Core ${UPLOADED_MANIFEST}`);
      const sources = (settings.kit?.core ?? []).filter(entry => entry.skills.length).map(entry => ({ name: entry.name ?? label(entry.source), source: entry.source, skills: entry.skills }));
      if (!sources.length) throw new Error("Core has no skills to export yet.");
      return validateStack({ version: 1, id: "core", name: "Core", sources });
    }
    const pack = settings.profiles.find(profile => profile.id === id);
    if (!pack) throw new Error("Pack not found.");
    const groups = profileGroups(pack);
    if (groups.some(group => group.source === UPLOADED_SOURCE)) throw new Error(`${pack.name} ${UPLOADED_MANIFEST}`);
    if (groups.some(group => group.source === LOCAL_PROFILE_SOURCE)) throw new Error("This pack uses skills from this machine, which have no repository to publish.");
    const project = groups.map(group => sourceProject(group.source)).find(name => name !== undefined);
    if (project !== undefined) throw new Error(`${pack.name} links to the ${project} project's own skill folders, which stay on this machine and have no repository to publish.`);
    return validateStack({ version: 1, id: pack.id.replace(/^stack-/, ""), name: pack.name, ...(pack.description ? { description: pack.description } : {}), sources: groups.map(group => ({ name: pack.sourceNames?.[group.source] ?? label(group.source), source: group.source, skills: group.skills })) });
  }

  // Earlier versions parked, copied and linked skills inside projects; the first answer waits until every present project is back to its own files.
  private async migrateProjects(): Promise<void> {
    try {
      const names = (await this.store.read()).projects.map(project => project.name);
      for (const name of names) {
        const settings = await this.store.read();
        if ((await projectStatus(this.store, settings))[name] !== "present") continue;
        try {
          const result = await migrateProject(this.store, settings, name);
          if (result.migrated) this.projectMigration.migrated.push(name);
          if (result.kept.length) this.projectMigration.kept.push({ project: name, skills: result.kept });
          if (result.movedAside.length) this.projectMigration.movedAside.push({ project: name, moves: result.movedAside });
        } catch (error) { this.projectMigration.failed.push({ project: name, error: error instanceof Error ? error.message : "Migration failed." }); }
      }
    } catch { /* The requested operation reports unreadable settings itself. */ }
  }

  run(operation: string, data: Record<string, unknown> = {}): Promise<unknown> {
    if (!Object.hasOwn(operationCatalog, operation)) return Promise.reject(new Error("Unknown operation. Run afk manage describe for supported operations."));
    const ready = this.projectsReady ??= this.migrateProjects();
    const action = async (): Promise<unknown> => {
      await ready;
      if (operation === "state" && (await this.followDrift(await this.store.read()).catch(() => [])).length) await this.queued(() => this.syncFollowed());
      return this.apply(operation as Operation, data);
    };
    const direct = ["state", "kit/state", "rules/state", "tool/state", "tool/run", "skills/update-state", "skills/update-cancel", "skills/install-state", "skills/install-cancel", "skills/schedule-state", "skills/schedule", "backup/state", "backup/save", "agent-folders/state", "restore/repositories", "restore/inspect", "restore/cancel"].includes(operation);
    const result = direct ? action() : this.mutations.then(action);
    if (!direct) this.mutations = result.then(() => undefined, () => undefined);
    const flight = this.nextFlight++;
    this.inFlight.set(flight, { operation, settled: result.then(() => undefined, () => undefined) });
    void this.inFlight.get(flight)!.settled.then(() => this.inFlight.delete(flight));
    return result;
  }

  private queued<T>(work: () => Promise<T>): Promise<T> {
    const result = this.mutations.then(work);
    this.mutations = result.then(() => undefined, () => undefined);
    return result;
  }

  async idle(): Promise<void> {
    await this.mutations;
    if (Object.values(this.toolRuns).some(run => run.pending)) throw new Error("Wait for running tool commands to finish before updating AFK.");
  }

  async close(deadlineMs = 10_000): Promise<{ abandoned: string[] }> {
    this.lifecycle.abort();
    let timer: NodeJS.Timeout | undefined;
    const drained = await Promise.race([
      Promise.all([...this.inFlight.values()].map(flight => flight.settled)).then(() => true),
      new Promise<boolean>(accept => { timer = setTimeout(() => accept(false), deadlineMs); }),
    ]);
    clearTimeout(timer);
    const abandoned = drained ? [] : [...new Set([...this.inFlight.values()].map(flight => flight.operation))];
    if (abandoned.length) console.error(`AFK shutdown deadline reached; abandoned: ${abandoned.join(", ")}`);
    await this.preparation.close();
    await this.uploads.close();
    return { abandoned };
  }

  private migrationChoices(data: Record<string, unknown>): MigrationChoices {
    const strings = (value: unknown, label: string): string[] | undefined => {
      if (value === undefined) return undefined;
      if (!Array.isArray(value) || !value.every(item => typeof item === "string")) throw new Error(`Provide ${label} as an array of strings.`);
      return value as string[];
    };
    if (data.core !== undefined && data.core !== null && typeof data.core !== "string") throw new Error("Provide core as a stack ID or null.");
    const follow = strings(data.follow, "follow"), skipTools = strings(data.skipTools, "skipTools");
    return { core: (data.core as string | null | undefined) ?? null, ...(follow ? { follow } : {}), ...(skipTools ? { skipTools } : {}) };
  }

  private async applyBackup(operation: Operation, data: Record<string, unknown>): Promise<unknown> {
    const { backup } = this;
    if (operation === "library/init-preview") { validateInput(operation, data); return await planLibraryInit(this.store, this.restoreRunner); }
    if (operation === "library/init") {
      validateInput(operation, data);
      if (typeof data.expected !== "object" || data.expected === null) throw new Error("Provide expected as the library/init-preview result.");
      return await applyLibraryInit(this.store, this.restoreRunner, data.expected);
    }
    if (operation === "backup/state") {
      const status = await backup.status(), attention = await backup.checks.list(), unpushed = await backup.unpushedSkills();
      return data.brief === true ? { status, attention, unpushed } : { status, attention, unpushed, history: await backup.history(), contents: await backup.contents() };
    }
    const resolutions: Partial<Record<Operation, () => Promise<{ movedAside: AsideMove[] } | void>>> = {
      "backup/keep": () => backup.checks.keep(String(data.id)),
      "backup/discard": () => backup.checks.discard(String(data.id)),
      "backup/take-update": () => backup.checks.take(String(data.name)),
      "backup/restore-saved": () => backup.checks.restore(String(data.name)),
    };
    const resolve = resolutions[operation];
    if (resolve) {
      const resolution = await resolve();
      return { status: await backup.status(), attention: await backup.checks.list(), ...(resolution ? { movedAside: resolution.movedAside } : {}) };
    }
    if (operation === "backup/connect") return backup.connect(String(data.url));
    if (operation === "backup/create") return backup.createRepository(String(data.name));
    if (operation === "backup/save") return backup.saveNow();
    if (operation === "backup/disconnect") return backup.disconnect();
    await backup.goBack(String(data.id));
    return backup.status();
  }

  private async applyRestore(operation: Operation, data: Record<string, unknown>): Promise<unknown> {
    if (operation === "restore/cancel") {
      if (!this.restoreController) return { cancelled: false, reason: "No restore is running." };
      this.restoreController.abort(); return { cancelled: true };
    }
    const controller = new AbortController(), stop = (): void => controller.abort();
    this.lifecycle.signal.addEventListener("abort", stop, { once: true });
    if (operation === "restore/start") this.restoreController = controller;
    try {
      const restore = new Restore(this.store, this.restoreRunner, { signal: controller.signal });
      if (operation === "restore/repositories") return await restore.repositories();
      if (operation === "restore/inspect") return await restore.inspect(String(data.repository));
      return await restore.restore(String(data.repository));
    } finally {
      this.lifecycle.signal.removeEventListener("abort", stop);
      if (operation === "restore/start") this.restoreController = null;
    }
  }

  private async apply(operation: Operation, data: Record<string, unknown>): Promise<unknown> {
    if (operation === "skills/install-state") { validateInput(operation, data); return this.skillInstall; }
    if (operation === "skills/install-cancel") {
      validateInput(operation, data);
      if (!this.skillInstall?.pending) return { cancelled: false, reason: "No installation is running." };
      this.installController?.abort(); return { cancelled: true };
    }
    if (operation === "skills/update-state") return this.skillUpdate;
    if (operation === "skills/schedule-state") { validateInput(operation, data); return await this.schedule.state(); }
    if (operation === "skills/schedule") { validateInput(operation, data); return await this.schedule.choose(data); }
    if (operation === "skills/update-cancel") {
      validateInput(operation, data);
      if (!this.skillUpdate?.pending) return { cancelled: false, reason: "No skill update is running." };
      if (!this.skillUpdate.cancellable) return { cancelled: false, reason: "File replacement has started. Finishing safely." };
      this.updateController?.abort();
      return { cancelled: true };
    }
    validateInput(operation, data);
    if (operation.startsWith("backup/") || operation.startsWith("library/")) return this.applyBackup(operation, data);
    if (operation.startsWith("restore/")) return this.applyRestore(operation, data);
    const { store, library, rules, preparation, toolRuns } = this;
    if (operation === "pack/sync") return { changed: await this.syncFollowed(), skipped: this.followSkipped };
    if (operation === "activation" || operation === "pack/read") await this.syncFollowed();
    const settings = await store.read();
    if (operation === "migration/preview") {
      if (settings.version !== 1) return { required: false };
      const { report } = migrateSettings(settings, this.migrationChoices(data), await library.inventory(settings, "Global"));
      return { required: true, fingerprint: fingerprint((await store.portableText()) ?? ""), report };
    }
    if (operation === "migration/apply") {
      if (settings.version !== 1) throw new Error("These settings are already migrated.");
      const text = (await store.portableText()) ?? "";
      if (fingerprint(text) !== data.fingerprint) throw new Error("The settings file changed since this dry run. Review the migration again.");
      const { settings: migrated, report } = migrateSettings(settings, this.migrationChoices(data), await library.inventory(settings, "Global"));
      const backup = await store.preserveLegacy(text);
      await store.save(migrated, { migrating: true });
      return { ok: true, report, backup };
    }
    if (operation === "source/install") {
      const source = settings.favoriteSources?.find(source => source.source === data.source);
      if (!source) throw new Error("Saved source not found.");
      if (data.skills !== undefined) {
        if (!Array.isArray(data.skills) || !data.skills.length || !data.skills.every(skillName) || new Set(data.skills).size !== data.skills.length) throw new Error("Choose unique skill names for this installation.");
        if (source.skills && data.skills.some(name => !source.skills!.includes(name))) throw new Error("Choose skills from the bookmark’s saved selection.");
      }
      const groups = [{ ...source, ...(data.skills ? { skills: data.skills as string[] } : {}) }];
      this.installController = new AbortController();
      try {
        this.skillInstall = await installSkills(store, settings, groups, String(data.scope), String(data.agent), source.name, value => { this.skillInstall = value; }, AbortSignal.any([this.installController.signal, this.lifecycle.signal]), this.installRunner, { destination: "library", finalize: (target, installed) => { for (const name of installed) addToCore(target, name, source.source); } });
        return this.skillInstall;
      } finally { this.installController = null; }
    }
    if (operation === "kit/state") return kitStatus(settings, await library.inventory(settings, "Global"));
    if (operation === "kit/machine-only") {
      if (typeof data.enabled !== "boolean") throw new Error("Provide enabled as true or false.");
      if (!skillName(data.name)) throw new Error("Choose a valid skill name.");
      settings.machineOnly = data.enabled ? [...new Set([...settings.machineOnly, data.name])] : settings.machineOnly.filter(name => name !== data.name);
      await store.save(settings); return { ok: true };
    }
    if (operation === "kit/follow") {
      if (typeof data.follow !== "boolean") throw new Error("Provide follow as true or false.");
      const entry = settings.kit?.core.find(item => sourceIdentity(item.source) === sourceIdentity(String(data.source)));
      if (!entry) throw new Error("That source is not in Core.");
      if (data.follow) entry.follow = true;
      else {
        delete entry.follow;
        if (!entry.skills.length) settings.kit!.core = settings.kit!.core.filter(item => item !== entry);
      }
      await store.save(settings); return { ok: true };
    }
    if (operation === "kit/upstream") {
      const known = new Set([...(settings.kit?.core ?? []).flatMap(entry => entry.skills), ...settings.profiles.flatMap(profile => profile.skills), ...settings.tools.flatMap(tool => tool.provides ?? [])]);
      const sources = [];
      for (const entry of (settings.kit?.core ?? []).filter(item => item.follow)) {
        try {
          const names = (await preparation.discover(entry.source)).filter(name => !known.has(name));
          if (!names.length) continue;
          const directory = await preparation.directory(entry.source);
          sources.push({ source: entry.source, ...(entry.name ? { name: entry.name } : {}), names, descriptions: Object.fromEntries(await Promise.all(names.map(async name => [name, (await readNativeMetadata(join(directory, name))).description] as const))) });
        } catch (error) {
          sources.push({ source: entry.source, names: [], error: error instanceof Error ? error.message : "Could not check this source." });
        }
      }
      return { sources };
    }
    if (operation === "kit/add") {
      const names = data.names;
      if (!Array.isArray(names) || !names.length || !names.every(skillName) || new Set(names).size !== names.length) throw new Error("Select unique skill names.");
      const inventory = await library.inventory(settings, "Global");
      const sourceOf = (name: string): string | undefined => typeof data.source === "string" ? data.source.trim() : inventory.find(entry => entry.name === name)?.source;
      settings.machineOnly = settings.machineOnly.filter(name => !names.includes(name));
      if (data.to === "core") {
        for (const name of names) {
          const source = sourceOf(name);
          if (!isRepositorySource(source)) throw new Error(`${name} has no repository source, so another machine couldn't install it. Link it to a tool instead, or keep it on this machine only.`);
          addToCore(settings, name, source);
        }
        await store.save(settings);
        await this.placeStoredFiles(names);
        return { ok: true };
      }
      const pack = settings.profiles.find(profile => profile.id === data.to);
      if (!pack) throw new Error("Choose core or a saved pack.");
      const groups = profileGroups(pack).map(group => ({ source: group.source, skills: [...group.skills] }));
      for (const name of names) {
        if (pack.skills.includes(name)) continue;
        const source = sourceOf(name) ?? LOCAL_PROFILE_SOURCE;
        const known = groups.find(group => sourceIdentity(group.source) === sourceIdentity(source));
        if (known) known.skills.push(name);
        else groups.push({ source, skills: [name] });
      }
      await this.replacePack(settings, this.packFrom(pack, pack.id, pack.name, groups, {}), groups);
      await this.placeStoredFiles(names);
      return { ok: true };
    }
    if (operation === "kit/drop") {
      const name = String(data.name), from = data.from as string | undefined;
      let changed = false;
      if (from === undefined || from === "core") changed = dropFromCore(settings, name);
      if (changed) await store.save(settings);
      const packs = settings.profiles.filter(profile => profile.skills.includes(name) && (from === undefined || profile.id === from));
      for (const pack of packs) {
        if (pack.skills.length === 1) throw new Error(`${name} is the last skill in ${pack.name}. Remove the pack instead.`);
        const groups = profileGroups(pack).map(group => ({ source: group.source, skills: group.skills.filter(member => member !== name) })).filter(group => group.skills.length);
        await this.replacePack(settings, this.packFrom(pack, pack.id, pack.name, groups, {}), groups);
        changed = true;
      }
      // A skill dropped before files followed its place still sits in the library; dropping it again tidies it up.
      const leftOver = !changed && (from === undefined || from === "core") && await this.library.library.storage(name) === "library";
      if (!changed && !leftOver) throw new Error(`${name} is not in the kit.`);
      await this.placeStoredFiles([name]);
      return { ok: true };
    }
    if (operation === "kit/install-preview") return { source: data.source, candidates: await this.installCandidates(settings, String(data.source)) };
    if (operation === "kit/install-read") {
      if (!skillName(data.name)) throw new Error("Choose a valid skill name.");
      if (!(await preparation.discover(String(data.source))).includes(data.name)) throw new Error(`${data.name} is not in this repository.`);
      const path = join(await preparation.directory(String(data.source)), data.name, "SKILL.md");
      if ((await stat(path)).size > 500_000) throw new Error("This file is too large to preview.");
      return { content: await readFile(path, "utf8") };
    }
    if (operation === "kit/install") return await this.installWithDestination(data);
    if (operation === "kit/upload-preview") return await this.uploads.preview(data);
    if (operation === "kit/upload-install") return await this.uploads.install(data);
    if (operation === "pack/manifest") return { manifest: this.packManifest(settings, String(data.id)) };
    if (operation === "pack/import-preview") {
      if ((data.manifest === undefined) === (data.origin === undefined)) throw new Error("Provide pasted manifest JSON or its HTTPS URL, not both.");
      const origin = data.origin === undefined ? undefined : manifestUrl(data.origin);
      const manifest = origin ? await fetchStack(origin) : validateStack(typeof data.manifest === "string" ? JSON.parse(data.manifest) : data.manifest);
      const id = `stack-${manifest.id}`, existing = settings.profiles.find(profile => profile.id === id);
      const pack = this.packFrom(undefined, id, manifest.name, manifest.sources.map(group => ({ source: group.source, skills: group.skills })), {
        ...(manifest.description ? { description: manifest.description } : {}), ...(origin ? { origin } : existing?.origin ? { origin: existing.origin } : {}),
        sourceNames: Object.fromEntries(manifest.sources.map(group => [group.source, group.name])),
      });
      return { pack: { ...pack, enabled: existing?.enabled ?? [], ready: existing?.ready ?? false }, expected: existing ?? null };
    }
    if (operation === "pack/import") {
      const pack = data.pack as Profile | undefined;
      if (!pack || typeof pack.id !== "string") throw new Error("Review the manifest before importing it.");
      const existing = settings.profiles.find(profile => profile.id === pack.id) ?? null;
      if (data.expected === undefined || JSON.stringify(data.expected) !== JSON.stringify(existing)) throw new Error("This pack changed since review. Review it again before saving.");
      await this.replacePack(settings, pack, profileGroups(pack));
      return { ok: true, id: pack.id };
    }
    if (operation === "skills/update") {
      const scope = String(data.scope);
      this.updateController = new AbortController();
      try {
        this.skillUpdate = await updateSkills(store, settings, scope, value => { this.skillUpdate = value; }, undefined, AbortSignal.any([this.updateController.signal, this.lifecycle.signal]), data.names as string[] | undefined);
        return this.skillUpdate;
      } catch (error) {
        this.skillUpdate = { pending: false, phase: "Update failed; review the details", output: (this.skillUpdate?.output || "") + "\n" + (error instanceof Error ? error.message : "Update failed"), code: 1, scope, startedAt: this.skillUpdate?.startedAt ?? Date.now(), finishedAt: Date.now() };
        return this.skillUpdate;
      } finally { this.updateController = null; }
    }
    if (operation === "rules/state") {
      return await rules.state(settings);
    }
    if (operation === "state") {
      const projectStatuses = await projectStatus(store, settings);
      const inventories: Record<string, Awaited<ReturnType<SkillLibrary["inventory"]>>> = {};
      const nestedInventories: Record<string, Awaited<ReturnType<SkillLibrary["nested"]>>> = {};
      const skillSharing: Record<string, Awaited<ReturnType<typeof sharingState>>> = {};
      for (const scope of ["Global", ...settings.projects.map(p => p.name)]) {
        if (scope !== "Global" && projectStatuses[scope] !== "present") {
          inventories[scope] = [];
          nestedInventories[scope] = [];
          continue;
        }
        inventories[scope] = await library.inventory(settings, scope);
        nestedInventories[scope] = await library.nested(settings, scope);
        if (scope !== "Global") skillSharing[scope] = await sharingState(store, settings, scope);
      }
      const packMembersMissing: Record<string, { name: string; reason: string }[]> = {};
      for (const profile of settings.profiles) {
        const missing: { name: string; reason: string }[] = [];
        for (const name of profile.skills) {
          try { await library.locate(settings, name); }
          catch (error) { missing.push({ name, reason: error instanceof Error ? error.message : "Not found." }); }
        }
        if (missing.length) { profile.ready = false; packMembersMissing[profile.id] = missing; }
      }
      return { settings, packMembersMissing, packFollowSkipped: this.followSkipped, migration: { required: settings.version === 1 }, kit: kitStatus(settings, inventories.Global ?? []), settingsPath: store.path, home: store.home, inventories, nestedInventories, skillSharing, projectStatuses, projectMigration: this.projectMigration, toolRuns };
    }
    if (operation === "rules/save") {
      return await rules.saveFiles(data.files as RulesFile[], typeof data.expectedHash === "string" ? data.expectedHash : undefined);
    }
    if (operation === "rules/destination") {
      const updated = await rules.saveDestination(settings, data.destination as Parameters<typeof rules.saveDestination>[1]);
      return await rules.state(updated);
    }
    if (operation === "rules/preview") {
      return await rules.preview(settings, data.ids as string[]);
    }
    if (operation === "rules/sync") {
      if (!data.preview) throw new Error("Preview the changes before syncing.");
      const result = await rules.sync(settings, data.ids as string[], data.preview as RulesPreview);
      return { ...result, state: await rules.state(result.settings) };
    }
    if (operation === "rules/adopt") {
      return { content: await rules.adopt(settings, String(data.id)) };
    }
    if (operation === "rules/existing") {
      return await rules.existingText(settings, String(data.id));
    }
    if (operation === "rules/overwrite") {
      if (typeof data.expectedRegion !== "string") throw new Error("Review the current region before replacing it.");
      if (!data.expectedPreview) throw new Error("Provide the reviewed preview before replacing a conflict.");
      const result = await rules.overwrite(settings, String(data.id), data.expectedRegion, data.expectedPreview);
      return { ...result, state: await rules.state(result.settings) };
    }
    if (operation === "rules/disconnect") {
      const updated = await rules.disconnect(settings, String(data.id), data.clean === true);
      return await rules.state(updated);
    }
    if (operation === "discovery-window") {
      const agent = String(data.agent);
      const window = String(data.window);
      if (!(DISCOVERY_AGENTS as readonly string[]).includes(agent)) throw new Error("Choose claude or codex.");
      if (!(DISCOVERY_WINDOWS as readonly string[]).includes(window)) throw new Error("Choose 200k, 400k or 1M.");
      settings.discoveryWindows = { ...settings.discoveryWindows, [agent]: window };
      await store.save(settings); return { ok: true };
    }
    if (operation === "welcome") {
      settings.welcomeDismissed = true;
      await store.save(settings); return { ok: true };
    }
    if (operation === "settings") {
      const updated = validateSettings(data.settings);
      const definitions = (profiles: typeof settings.profiles): string => JSON.stringify(profiles.map(({ ready: _ready, ...profile }) => profile));
      if (definitions(updated.profiles) !== definitions(settings.profiles) || JSON.stringify(updated.managedLinks) !== JSON.stringify(settings.managedLinks)) throw new Error("Pack changes must use pack operations.");
      if (JSON.stringify(updated.preferences) !== JSON.stringify(settings.preferences)) throw new Error("Invocation changes must use the invocation operation.");
      if (JSON.stringify(updated.descriptions) !== JSON.stringify(settings.descriptions)) throw new Error("Description changes must use the skill/description operation.");
      if (updated.configurationId !== settings.configurationId) throw new Error("Configuration identity cannot be edited.");
      updated.profiles = settings.profiles;
      updated.independentSkills = settings.independentSkills;
      updated.machineOnly = settings.machineOnly;
      updated.agentRules = settings.agentRules;
      await store.save(updated); return { ok: true };
    }
    if (operation === "discover") {
      if (data.local === true) {
        const entries = await library.inventory(settings, "Global");
        return { names: entries.map(entry => entry.name), descriptions: Object.fromEntries(entries.map(entry => [entry.name, entry.description])) };
      }
      if (typeof data.source !== "string" || !data.source.trim()) throw new Error("Provide a source repository reference.");
      const source = String(data.source);
      const names = await preparation.discover(source);
      const directory = await preparation.directory(source);
      const descriptions = Object.fromEntries(await Promise.all(names.map(async name => [name, (await readNativeMetadata(join(directory, name))).description] as const)));
      return { names, descriptions, paths: await preparation.paths(source) };
    }
    if (operation === "pack/save") {
      const existing = typeof data.id === "string" && data.id ? settings.profiles.find(profile => profile.id === data.id) : undefined;
      const name = typeof data.name === "string" && data.name.trim() ? data.name.trim() : existing?.name;
      if (!name) throw new Error("Name the pack.");
      if (data.follow !== undefined && typeof data.follow !== "boolean") throw new Error("Provide follow as true or false.");
      const follow = data.follow === true;
      const id = existing?.id ?? (typeof data.id === "string" && data.id ? data.id : "profile-" + randomUUID());
      let groups: ProfileGroup[];
      if (follow) {
        const source = String(data.source ?? existing?.source ?? "").trim(), project = sourceProject(source);
        if (data.groups !== undefined || data.skills !== undefined || project === undefined) throw new Error("A pack can follow one project: give source as \"Project: <configured project name>\" without skills.");
        const found = await this.followedMembers(settings, { id, source });
        if (!found) throw new Error(`The ${project} project is not on this machine, so there are no skills to follow.`);
        if (!found.skills.length) throw new Error(`${project} has no skills of its own to follow${found.skipped.length ? `: ${found.skipped.map(item => item.reason).join(" ")}` : "."}`);
        groups = [{ source, skills: found.skills }];
      } else if (data.groups !== undefined) {
        if (!Array.isArray(data.groups) || !data.groups.length || !data.groups.every(isProfileGroup)) throw new Error("Each pack group needs a source and at least one valid skill name.");
        groups = data.groups.map(group => ({ source: group.source.trim(), skills: [...group.skills] }));
      } else {
        const names = data.skills;
        if (!Array.isArray(names) || !names.length || !names.every(skillName) || new Set(names).size !== names.length) throw new Error("Name the pack and choose unique members.");
        groups = [{ source: String(data.source || LOCAL_PROFILE_SOURCE), skills: names }];
      }
      const pack = this.packFrom(existing, id, name, groups, {
        follow,
        ...(typeof data.description === "string" && data.description.trim() ? { description: data.description.trim() } : {}),
        ...(data.sourceNames && typeof data.sourceNames === "object" ? { sourceNames: data.sourceNames as Record<string, string> } : {}),
      });
      if (typeof data.description === "string" && !data.description.trim()) delete pack.description;
      const memberGroups = profileGroups(pack);
      await this.checkProjectMembers(settings, id, memberGroups);
      for (const group of memberGroups) {
        if (hasNoRepository(group.source)) { for (const member of group.skills) await library.locateMember(settings, member, group.source); }
        else if (data.prepare === true) {
          const prepared = await preparation.directory(group.source);
          await library.storePrepared(settings, prepared, group.skills, group.source, await preparation.skillPaths(group.source));
        }
      }
      let ready = true;
      for (const group of memberGroups) for (const member of group.skills) { try { await library.locateMember(settings, member, group.source); } catch { ready = false; } }
      pack.ready = ready;
      await this.replacePack(settings, pack, memberGroups);
      return { ok: true, id };
    }
    if (operation === "pack/remove") {
      const pack = settings.profiles.find(profile => profile.id === data.id);
      if (!pack || pack.enabled.length) throw new Error("Turn this pack off everywhere before removing it.");
      settings.profiles = settings.profiles.filter(profile => profile.id !== data.id);
      await store.save(settings); return { ok: true };
    }
    if (operation === "project/save") {
      const previous = settings.projects.find(p => p.name === data.previous);
      if (typeof data.name !== "string" || typeof data.path !== "string") throw new Error("Choose a project name and folder.");
      if (previous && previous.path !== data.path && (await projectStatus(store, settings))[previous.name] === "missing") {
        const root = library.root(settings, previous.name), aliasRoot = resolve(root, "../../.claude/skills");
        for (const profile of settings.profiles) profile.enabled = profile.enabled.filter(scope => scope !== previous.name);
        delete settings.independentSkills[previous.name];
        settings.managedLinks = Object.fromEntries(Object.entries(settings.managedLinks).filter(([path]) => !path.startsWith(root + "/") && !path.startsWith(aliasRoot + "/")));
      }
      if (previous && previous.path !== data.path && settings.profiles.some(p => p.enabled.includes(previous.name))) throw new Error("Disable profiles before changing this project's folder.");
      const linking = previous ? settings.profiles.find(p => p.enabled.length && profileGroups(p).some(group => sourceProject(group.source) === previous.name)) : undefined;
      if (previous && linking && previous.path !== data.path) throw new Error(`Turn off the ${linking.name} pack before changing this project's folder; its Global links point into it.`);
      if (previous && previous.path !== data.path) {
        const root = library.root(settings, previous.name);
        if (settings.independentSkills[previous.name]?.length || Object.keys(settings.managedLinks).some(path => path.startsWith(root + "/") || path.startsWith(resolve(root, "../../.claude/skills") + "/"))) throw new Error("Disable this project's managed individual skills before changing its folder.");
      }
      if (previous) {
        if (settings.independentSkills[previous.name] && previous.name !== data.name) {
          settings.independentSkills[data.name] = settings.independentSkills[previous.name]!;
          delete settings.independentSkills[previous.name];
        }
        for (const profile of settings.profiles) profile.enabled = profile.enabled.map(scope => scope === previous.name ? String(data.name) : scope);
        for (const key of Object.keys(settings.preferences)) {
          if (key.startsWith(previous.name + "|")) { settings.preferences[String(data.name) + key.slice(previous.name.length)] = settings.preferences[key]!; delete settings.preferences[key]; }
        }
        for (const key of Object.keys(settings.descriptions)) {
          if (key.startsWith(previous.name + "|")) { settings.descriptions[String(data.name) + key.slice(previous.name.length)] = settings.descriptions[key]!; delete settings.descriptions[key]; }
        }
        const from = PROJECT_SOURCE_PREFIX + previous.name, to = PROJECT_SOURCE_PREFIX + String(data.name);
        for (const profile of from === to ? [] : settings.profiles) {
          if (profile.source === from) profile.source = to;
          for (const group of profile.groups ?? []) if (group.source === from) group.source = to;
          if (profile.sourceNames?.[from] !== undefined) { profile.sourceNames[to] = profile.sourceNames[from]!; delete profile.sourceNames[from]; }
        }
        previous.name = data.name; previous.path = data.path;
      } else settings.projects.push({ name: data.name, path: data.path });
      await store.save(settings);
      if ((await projectStatus(store, settings))[data.name] === "present") await migrateProject(store, settings, data.name);
      return { ok: true };
    }
    if (operation === "project/remove") {
      const project = settings.projects.find(project => project.name === data.name);
      if (!project) throw new Error("Project not found.");
      const root = library.root(settings, project.name);
      const missingFolder = (await projectStatus(store, settings))[project.name] === "missing";
      if (missingFolder) {
        for (const profile of settings.profiles) profile.enabled = profile.enabled.filter(scope => scope !== project.name);
        delete settings.independentSkills[project.name];
        const aliasRoot = resolve(root, "../../.claude/skills");
        settings.managedLinks = Object.fromEntries(Object.entries(settings.managedLinks).filter(([path]) => !path.startsWith(root + "/") && !path.startsWith(aliasRoot + "/")));
      }
      const owned = Object.keys(settings.managedLinks).some(path => path.startsWith(root + "/") || path.startsWith(resolve(root, "../../.claude/skills") + "/"));
      if (settings.profiles.some(profile => profile.enabled.includes(project.name)) || settings.independentSkills[project.name]?.length || owned) throw new Error("Disable this project's profiles and managed individual skills before removing its definition.");
      const linking = settings.profiles.find(profile => profileGroups(profile).some(group => sourceProject(group.source) === project.name));
      if (linking) throw new Error(`The ${linking.name} pack takes skills from this project. Remove them from that pack before removing the project.`);
      settings.projects = settings.projects.filter(project => project.name !== data.name);
      settings.preferences = Object.fromEntries(Object.entries(settings.preferences).filter(([key]) => !key.startsWith(String(data.name) + "|")));
      settings.descriptions = Object.fromEntries(Object.entries(settings.descriptions).filter(([key]) => !key.startsWith(String(data.name) + "|")));
      delete settings.independentSkills[String(data.name)];
      await store.save(settings); return { ok: true };
    }
    if (operation === "folders") {
      const path = resolve(String(data.path ?? store.home));
      if (!(await stat(path)).isDirectory()) throw new Error("Choose a folder.");
      const entries = await readdir(path, { withFileTypes: true });
      return { path, parent: dirname(path), folders: entries.filter(e => e.isDirectory() && !e.name.startsWith(".")).map(e => e.name).sort(), files: entries.filter(e => e.isFile()).map(e => e.name).sort(), settings: entries.some(e => e.isFile() && e.name === "settings.json") };
    }
    if (operation === "activation") {
      if (typeof data.enabled !== "boolean") throw new Error("Provide enabled as true or false.");
      if (data.enabled) {
        const profile = settings.profiles.find(profile => profile.id === data.id);
        if (!profile) throw new Error("Pack not found.");
        const missing: string[] = [];
        for (const name of profile.skills) {
          try { await library.locate(settings, name); } catch (error) { if (projectOf(settings, name) !== undefined) throw error; missing.push(name); }
        }
        const downloads = profileGroups(profile).map(group => ({ group, absent: group.skills.filter(name => missing.includes(name)) })).filter(item => item.absent.length);
        for (const { group, absent } of downloads) if (hasNoRepository(group.source)) throw new Error(`Restore these local skill files before enabling: ${absent.join(", ")}. They have no repository source.`);
        if (downloads.length) await this.downloadPackSkills(settings, profile.name, downloads);
        profile.ready = true;
      }
      await library.activate(settings, String(data.id), String(data.scope), data.enabled === true); return { ok: true };
    }
    if (operation === "invocation") {
      await setInvocation(store, settings, String(data.name), String(data.scope), String(data.mode)); return { ok: true };
    }
    if (operation === "skills/delete-preview" || operation === "skills/bulk") {
      const names = data.names as string[], scope = String(data.scope);
      const review = async () => {
        const latest = await store.read();
        const inventory = await new SkillLibrary(store).inventory(latest, scope);
        const items = [];
        for (const name of names) {
          try { items.push({ name, preview: await previewDeletion(store, latest, name, scope, inventory) }); }
          catch (error) { items.push({ name, error: error instanceof Error ? error.message : "Cannot delete this skill." }); }
        }
        return { names, scope, items };
      };
      if (operation === "skills/delete-preview") return await review();
      const deletion = data.action === "delete" ? await review() : undefined;
      if (deletion && (data.confirmed !== true || JSON.stringify(data.expected) !== JSON.stringify(deletion))) throw new Error("Review and confirm the current selected deletions before applying them.");
      const items: { name: string; ok: boolean; error?: string }[] = [];
      for (const name of names) {
        try {
          if (data.action === "delete") {
            const item = deletion?.items.find(item => item.name === name);
            if (!item?.preview) throw new Error(item?.error ?? "No reviewed deletion for this skill.");
            await this.apply("skill/delete", { name, scope, expected: item.preview, confirmed: true });
          } else if (data.action === "invocation") {
            await this.apply("invocation", { name, scope, mode: data.mode });
          } else {
            await this.apply("skill/availability", { name, scope, enabled: data.action === "enable" });
          }
          items.push({ name, ok: true });
        } catch (error) { items.push({ name, ok: false, error: error instanceof Error ? error.message : "Skill operation failed." }); }
      }
      return { items, completed: items.filter(item => item.ok).length, failed: items.filter(item => !item.ok).length };
    }
    if (operation === "skills-sharing/state") return await sharingState(store, settings, String(data.scope));
    if (operation === "skills-sharing/set") {
      if (typeof data.enabled !== "boolean") throw new Error("Provide enabled as true or false.");
      await setSharing(store, settings, String(data.scope), data.enabled, data.expected);
      return { ok: true };
    }
    if (operation === "skill/delete-preview") return await previewDeletion(store, settings, String(data.name), String(data.scope));
    if (operation === "skill/delete") {
      await deleteSkill(store, settings, String(data.name), String(data.scope), data.expected, data.confirmed === true);
      return { ok: true };
    }
    if (operation === "skill/resolve-duplicate") {
      if (data.keep !== "installed" && data.keep !== "stored") throw new Error("Choose installed or stored.");
      await resolveDuplicate(store, settings, String(data.name), String(data.scope), data.keep);
      return { ok: true };
    }
    if (operation === "agent-folders/state") return await agentFolderState(store.home);
    if (operation === "agent-folders/enable" || operation === "agent-folders/disable" || operation === "agent-folders/remove" || operation === "agent-folders/add") {
      return await changeAgentFolders(store, operation.slice("agent-folders/".length) as "enable" | "disable" | "add" | "remove", data);
    }
    if (operation === "skill/adopt") {
      if (!skillName(data.name)) throw new Error("Choose a valid skill name.");
      if (await library.library.storage(data.name)) {
        // AFK already holds the files (for example after "Ask me again"), so deciding the place is a move, not an adoption.
        return await this.apply(data.to === "library" ? "kit/add" : "kit/machine-only", data.to === "library" ? { names: [data.name], to: "core" } : { name: data.name, enabled: true });
      }
      await adoptSkill(library, settings, data.name, data.to as AdoptDestination, data.bookmark === true); return { ok: true };
    }
    if (operation === "skill/toggle") {
      await library.toggle(settings, String(data.name), String(data.scope)); return { ok: true };
    }
    if (operation === "skill/availability") {
      if (typeof data.enabled !== "boolean") throw new Error("Provide enabled as true or false.");
      const scope = String(data.scope), name = String(data.name);
      const entry = (await library.inventory(settings, scope)).find(skill => skill.name === name);
      if (!entry) throw new Error("Skill not found in the selected scope.");
      if (entry.available !== data.enabled) await library.toggle(settings, name, scope);
      return { ok: true, available: data.enabled };
    }
    if (operation === "skill/read") {
      const entry = typeof data.folder === "string"
        ? (await library.nested(settings, String(data.scope))).find(skill => skill.name === data.name && skill.folder === data.folder)
        : (await library.inventory(settings, String(data.scope))).find(skill => skill.name === data.name);
      if (!entry) throw new Error("Skill not found in the selected scope.");
      const path = entry.path;
      const base = await realpath(path);
      const file = typeof data.file === "string" ? data.file : "SKILL.md";
      const target = await realpath(resolve(base, file));
      if (!target.startsWith(base + sep)) throw new Error("Choose a file inside the skill folder.");
      const files: string[] = [];
      const walk = async (directory: string, prefix: string): Promise<void> => {
        for (const entry of await readdir(directory, { withFileTypes: true })) {
          if (entry.name.startsWith(".") || files.length >= 200) continue;
          const relative = prefix + entry.name;
          if (entry.isDirectory()) await walk(join(directory, entry.name), relative + "/");
          else if (entry.isFile()) files.push(relative);
        }
      };
      await walk(base, "");
      if ((await stat(target)).size > 500_000) throw new Error("This file is too large to preview. Open it from the displayed skill folder.");
      return { path, files, file, content: await readFile(target, "utf8") };
    }
    if (operation === "skill/editor") return await openSkillEditor(store, settings, String(data.name), typeof data.file === "string" ? data.file : undefined);
    if (operation === "skill/description") {
      const scope = typeof data.scope === "string" ? data.scope : "Global";
      const edit = { name: String(data.name), ...(typeof data.description === "string" ? { description: data.description } : {}), ...(data.reset === true ? { reset: true } : {}) };
      if (scope === "Global") return await saveSkillDescription(store, settings, edit);
      if (!settings.projects.some(project => project.name === scope)) throw new Error("Choose a configured project.");
      return await saveProjectDescription(store, settings, { ...edit, scope });
    }
    if (operation === "skills/reapply") {
      const scope = String(data.scope);
      if (scope !== "Global" && !settings.projects.some(project => project.name === scope)) throw new Error("Choose a configured project.");
      const invocations = await restoreInvocations(store, settings, scope);
      return { invocations, descriptions: await restoreDescriptions(store, await store.read(), scope) };
    }
    if (operation === "skill/edit") return await saveSkillEdit(store, settings, { name: String(data.name), file: String(data.file), content: String(data.content), ...(data.updates ? { updates: data.updates as UpdatesChoice } : {}) });
    if (operation === "pack/read") { return { content: await library.readGroup(settings, String(data.id)) }; }
    if (operation === "tool/state") return { tools: settings.tools, runs: toolRuns, home: store.home };
    if (operation === "tool/run") {
      const tool = settings.tools.find(t => t.id === data.id);
      if (!tool) throw new Error("Tool not found.");
      if (toolRuns[tool.id]?.pending) throw new Error("This tool command is already running. Reopen its results to follow it.");
      const command = data.update === true ? tool.update || tool.install : tool.install;
      const current: { pending: boolean; output: string; code?: number; warnings?: string[] } = { pending: true, output: "Running…" };
      toolRuns[tool.id] = current;
      const stream = (text: string): void => { current.output = ((current.output === "Running…" ? "" : current.output) + text).slice(-TOOL_OUTPUT_LIMIT); };
      try {
        const finish = await trackToolRun(store, tool);
        const result = await finish(await runTool(process.env.SHELL || "/bin/sh", ["-c", command], store.home, this.lifecycle.signal, stream));
        toolRuns[tool.id] = { pending: false, ...result }; return result;
      } catch (error) {
        toolRuns[tool.id] = { pending: false, code: 1, output: error instanceof Error ? error.message : "Command could not start." }; throw error;
      }
    }
    throw new Error("Unknown operation.");
  }
}
