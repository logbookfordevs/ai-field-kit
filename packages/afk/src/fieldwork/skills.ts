import type { Dirent } from "node:fs";
import { cp, lstat, mkdir, readdir, readFile, readlink, realpath, rename, rm, stat, symlink } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import { homedir } from "node:os";
import { dirname, resolve, join, sep } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { expandPath, PROJECT_SOURCE_PREFIX, projectOf, skillName, sourceProject, type Settings, type SettingsStore } from "./settings.js";
import { Library, machineRoot, packCacheRoot, type Storage } from "./library.js";
import { toolOwner } from "./kit.js";
import { offFolder, ToolSkills } from "./tool-skills.js";
import { writeInvocationChoice } from "./invocation.js";
import { readSourceNote, writeSourceNote } from "./skill-origin.js";
import { withoutInvocationFields } from "./invocation-fields.js";
import { applyPin, comparableSkill, readPin, type DescriptionPin } from "./skill-description.js";
import { readNativeMetadata, readOriginalInvocation, unknownInvocation, type SkillInvocation } from "./skill-metadata.js";

/** A Global skill is on when the user turned it on alone or an enabled pack owns it. */
export function globalSkillOn(settings: Settings, name: string): boolean {
  return Boolean(settings.independentSkills.Global?.includes(name)) || settings.profiles.some(profile => profile.enabled.includes("Global") && profile.skills.includes(name));
}

export function resolveProfile(settings: Settings, reference: string): Settings["profiles"][number] {
  const byId = settings.profiles.find(profile => profile.id === reference);
  if (byId) return byId;
  const matches = settings.profiles.filter(profile => profile.name.toLowerCase() === reference.trim().toLowerCase());
  if (matches.length > 1) throw new Error(`Multiple packs are named "${reference}". Use a pack ID: ${matches.map(profile => profile.id).join(", ")}.`);
  if (!matches[0]) throw new Error("Pack not found. Use a pack name or ID.");
  return matches[0];
}

export interface SkillEntry {
  name: string;
  path: string;
  owners: string[];
  stored: boolean;
  independent: boolean;
  available: boolean;
  shared: boolean;
  description: string;
  source?: string;
  invocation: SkillInvocation;
  defaultInvocation: SkillInvocation;
  invocationInherited: boolean;
  /** Where AFK keeps a Global skill's one copy; absent for skills AFK does not store. */
  storage?: Storage;
  /** The user edited this library skill and chose to keep their version, so updates skip it. */
  updatesStopped?: boolean;
  /** Set for skills a tool writes; they open read-only in the editor. */
  tool?: string;
  readOnly?: boolean;
  duplicate?: { identical: boolean };
}

export interface DuplicateCopy { name: string; live: string; stored: string; identical: boolean }
export type DuplicateKeep = "installed" | "stored";

export class DuplicateCopyError extends Error {
  readonly code = "duplicate-copy";
  constructor(readonly skill: string, readonly scope: string) {
    super(`Two different copies of ${skill} exist in ${scope}: the installed one and an older stored one. Choose which one to keep.`);
  }
}

export interface NestedSkillEntry {
  name: string;
  folder: string;
  path: string;
  description: string;
  invocation: SkillInvocation;
}

const nestedSkillDepth = 4;

async function exists(path: string): Promise<boolean> {
  try { await lstat(path); return true; } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT" || code === "ENOTDIR") return false;
    throw error;
  }
}

// AFK's own bookkeeping files, invocation edits and a pinned description don't make two copies of a skill different.
async function comparableFiles(path: string, pin?: DescriptionPin): Promise<Map<string, string>> {
  const files = new Map<string, string>();
  const hash = (content: string | Buffer): string => createHash("sha256").update(content).digest("hex");
  const walk = async (folder: string, prefix = ""): Promise<void> => {
    for (const entry of await readdir(folder, { withFileTypes: true })) {
      if (entry.name.startsWith(".afk-")) continue;
      const file = join(folder, entry.name), key = prefix + entry.name;
      if (entry.isDirectory()) await walk(file, key + "/");
      else if (entry.isSymbolicLink()) files.set(key, "link:" + await readlink(file));
      else files.set(key, hash(await readFile(file)));
    }
  };
  await walk(path);
  const regular = (key: string): boolean => files.get(key)?.startsWith("link:") === false;
  if (regular("SKILL.md")) {
    const metadata = regular("agents/openai.yaml") ? await readFile(join(path, "agents/openai.yaml"), "utf8") : null;
    const comparable = withoutInvocationFields(comparableSkill(await readFile(join(path, "SKILL.md"), "utf8"), pin), metadata);
    files.set("SKILL.md", hash(comparable.skill));
    if (metadata !== null) {
      if (comparable.metadata === null) files.delete("agents/openai.yaml");
      else files.set("agents/openai.yaml", hash(comparable.metadata));
    }
  }
  return files;
}

export async function sameSkillFiles(first: string, second: string): Promise<boolean> {
  return isDeepStrictEqual(await comparableFiles(first), await comparableFiles(second));
}

async function sharedDiscoveryFolder(root: string): Promise<boolean> {
  try { return await realpath(root) === await realpath(join(root, "../../.claude/skills")); }
  catch (error) {
    if (["ENOENT", "ENOTDIR"].includes((error as NodeJS.ErrnoException).code ?? "")) return false;
    throw error;
  }
}

async function installedSources(path: string): Promise<Record<string, string>> {
  try {
    const receipt = JSON.parse(await readFile(path, "utf8")) as { skills?: Record<string, { source?: unknown }> };
    return Object.fromEntries(Object.entries(receipt.skills ?? {}).flatMap(([name, entry]) =>
      typeof entry?.source === "string" ? [[name, entry.source]] : []));
  } catch { return {}; }
}

async function lockReceipts(path: string): Promise<Record<string, { skillPath?: unknown; skillFolderHash?: unknown }>> {
  try { return (JSON.parse(await readFile(path, "utf8")) as { skills?: Record<string, { skillPath?: unknown; skillFolderHash?: unknown }> }).skills ?? {}; }
  catch { return {}; }
}

/** Skills CLI's global lock: under XDG state for the real home, otherwise inside the given home. */
export function globalLockPath(home: string): string {
  const stateHome = home === homedir() ? process.env.XDG_STATE_HOME : undefined;
  return stateHome ? join(stateHome, "skills/.skill-lock.json") : join(home, ".agents/.skill-lock.json");
}

export class SkillLibrary {
  readonly library: Library;
  private readonly toolSkills: ToolSkills;

  constructor(readonly store: SettingsStore) {
    this.library = new Library(store.home);
    this.toolSkills = new ToolSkills(store);
  }

  root(settings: Settings, scope: string): string {
    if (scope === "Global") return join(this.store.home, ".agents/skills");
    const project = settings.projects.find(p => p.name === scope);
    if (!project) throw new Error("Choose a configured project.");
    return join(expandPath(project.path, this.store.home), ".agents/skills");
  }

  // A project lists only the skills it keeps in its own folder; links to Global storage and AFK's retired parking folders are not its own.
  private async projectInventory(settings: Settings, scope: string): Promise<SkillEntry[]> {
    const root = this.root(settings, scope);
    const sources = await installedSources(join(root, "../../skills-lock.json"));
    const foreign = [this.root(settings, "Global"), join(root, ".disabled"), join(root, ".afk-overrides")];
    const linksToForeign = async (path: string): Promise<boolean> => {
      if (!(await lstat(path)).isSymbolicLink()) return false;
      const target = resolve(dirname(path), await readlink(path));
      return foreign.some(folder => target === folder || target.startsWith(folder + sep));
    };
    let names: string[];
    try { names = await readdir(root); } catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return []; throw error; }
    const entries = await Promise.all(names.filter(name => skillName(name) && !name.startsWith(".")).map(async (name): Promise<SkillEntry | undefined> => {
      const path = join(root, name);
      if (!(await exists(join(path, "SKILL.md"))) || await linksToForeign(path)) return undefined;
      const metadata = await readNativeMetadata(path);
      return { name, path, ...(sources[name] ? { source: sources[name] } : {}), owners: [], stored: false, independent: true, available: true, shared: false, ...metadata, defaultInvocation: metadata.invocation, invocationInherited: false };
    }));
    return entries.filter((entry): entry is SkillEntry => entry !== undefined).sort((a, b) => a.name.localeCompare(b.name));
  }

  async inventory(settings: Settings, scope: string): Promise<SkillEntry[]> {
    if (scope !== "Global") return this.projectInventory(settings, scope);
    const root = this.root(settings, scope);
    const result: SkillEntry[] = [];
    const globalReceipt = globalLockPath(this.store.home);
    const sources = await installedSources(scope === "Global" ? globalReceipt : join(root, "../../skills-lock.json"));
    const globalSources = scope === "Global" ? sources : await installedSources(globalReceipt);
    const librarySources: Record<string, string> = {};
    const stopped = new Set<string>();
    if (scope === "Global") for (const name of await this.library.names()) {
      const record = await this.library.record(name);
      if (record?.source) librarySources[name] = record.source;
      if (record?.updates === "stopped") stopped.add(name);
    }
    const folders = [{ directory: root, disabled: false }, ...(scope === "Global" ? [join(this.library.root, "skills"), packCacheRoot(this.store.home), machineRoot(this.store.home)].map(directory => ({ directory, disabled: true })) : []), { directory: join(root, ".disabled"), disabled: true }, ...(scope === "Global" ? [{ directory: offFolder(this.store.home), disabled: true }] : [])];
    for (const { directory, disabled } of folders) {
      let names: string[];
      try { names = await readdir(directory); } catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") continue; throw error; }
      const entries = await Promise.all(names.filter(name => skillName(name) && !name.startsWith(".") && !result.some(entry => entry.name === name)).map(async name => {
        const path = join(directory, name);
        if (!(await exists(join(path, "SKILL.md")))) return undefined;
        const owners = settings.profiles.filter(p => p.enabled.includes(scope) && p.skills.includes(name)).map(p => p.name);
        let globalPath: string | undefined;
        let invocationInherited = false;
        if (scope !== "Global") {
          try {
            globalPath = await this.locate(settings, name);
            invocationInherited = await realpath(path) === await realpath(globalPath);
          } catch { /* A project skill can exist without a Global copy. */ }
        }
        const shared = scope === "Global" || Object.prototype.hasOwnProperty.call(settings.managedLinks, path) || invocationInherited;
        const metadata = await readNativeMetadata(path);
        const resetsToGlobal = scope !== "Global" && (await lstat(path)).isSymbolicLink();
        const defaultInvocation = resetsToGlobal
          ? globalPath ? (await readNativeMetadata(globalPath)).invocation : unknownInvocation()
          : await readOriginalInvocation(path, metadata.invocation);
        const preparedSource = (await readSourceNote(path))?.source;
        const source = librarySources[name] ?? preparedSource ?? sources[name] ?? (invocationInherited ? globalSources[name] : undefined);
        const tool = scope === "Global" ? toolOwner(settings, name) : undefined;
        const storage = scope === "Global" ? await this.library.storage(name) : undefined;
        const project = scope === "Global" && !storage ? projectOf(settings, name) : undefined;
        if (project !== undefined) return { name, path, source: PROJECT_SOURCE_PREFIX + project, owners, stored: disabled, independent: owners.length === 0, available: !disabled, shared, ...metadata, defaultInvocation, invocationInherited, readOnly: true };
        return { name, path, ...(source ? { source } : {}), ...(storage ? { storage } : {}), ...(stopped.has(name) ? { updatesStopped: true } : {}), owners, stored: disabled, independent: owners.length === 0, available: !disabled, shared, ...metadata, defaultInvocation, invocationInherited, ...(tool ? { tool: tool.name, readOnly: true } : {}) };
      }));
      for (const entry of entries) if (entry) result.push(entry);
    }
    for (const copy of await this.duplicates(settings, scope)) {
      const entry = result.find(item => item.name === copy.name);
      if (entry) entry.duplicate = { identical: copy.identical };
    }
    return result.sort((a, b) => a.name.localeCompare(b.name));
  }

  // Subfolders belong to whichever tool created them, so their skills are listed without joining name-keyed management.
  async nested(settings: Settings, scope: string): Promise<NestedSkillEntry[]> {
    const root = this.root(settings, scope);
    const result: NestedSkillEntry[] = [];
    const walk = async (segments: string[]): Promise<void> => {
      let children: Dirent[];
      try { children = await readdir(join(root, ...segments), { withFileTypes: true }); }
      catch (error) { if (["ENOENT", "ENOTDIR", "EACCES"].includes((error as NodeJS.ErrnoException).code ?? "")) return; throw error; }
      for (const child of children) {
        if (!child.isDirectory() || child.name.startsWith(".") || child.name === "node_modules") continue;
        const path = join(root, ...segments, child.name);
        if (await exists(join(path, "SKILL.md"))) {
          if (segments.length) result.push({ name: child.name, folder: segments.join("/"), path, ...await readNativeMetadata(path) });
        } else if (segments.length < nestedSkillDepth) await walk([...segments, child.name]);
      }
    };
    await walk([]);
    return result.sort((a, b) => a.folder.localeCompare(b.folder) || a.name.localeCompare(b.name));
  }

  async locate(settings: Settings, name: string, scope = "Global"): Promise<string> {
    if (!skillName(name)) throw new Error("Invalid skill name.");
    const project = scope === "Global" ? projectOf(settings, name) : undefined;
    if (project !== undefined) return this.projectFolder(settings, project, name);
    const root = this.root(settings, scope);
    const stored = scope === "Global" ? await this.library.location(name) : undefined;
    if (stored) return stored;
    for (const directory of scope === "Global" ? [join(root, ".disabled", name), join(root, name), join(offFolder(this.store.home), name)] : [join(root, name)]) {
      if (await exists(join(directory, "SKILL.md"))) return directory;
    }
    throw new Error(`Skill ${name} is not prepared in ${scope}.`);
  }

  /** A pack member from a project source: that project's own real folder, never a link, since Global links to it. */
  async projectFolder(settings: Settings, project: string, name: string): Promise<string> {
    if (!skillName(name)) throw new Error("Invalid skill name.");
    if (!settings.projects.some(candidate => candidate.name === project)) throw new Error(`${name} comes from the ${project} project, which is not configured on this machine.`);
    const path = join(this.root(settings, project), name);
    const info = await lstat(path).catch(() => undefined);
    if (!info || !await exists(join(path, "SKILL.md"))) throw new Error(`${name} comes from the ${project} project, but ${path} is missing on this machine.`);
    if (info.isSymbolicLink()) throw new Error(`${path} is a link. A pack links Global only to ${project}'s own skill folders.`);
    return path;
  }

  /** Where a pack member resolves for a group that may not be saved yet. */
  async locateMember(settings: Settings, name: string, source: string): Promise<string> {
    const project = sourceProject(source);
    return project === undefined ? this.locate(settings, name) : this.projectFolder(settings, project, name);
  }

  /** A Global copy of a skill other than a link to the project folder, which would compete with a project-source pack member. */
  async globalCopy(settings: Settings, name: string, projectPath: string): Promise<string | undefined> {
    const stored = await this.library.location(name);
    if (stored) return stored;
    const root = this.root(settings, "Global"), target = await realpath(projectPath);
    for (const path of [join(root, name), join(root, ".disabled", name), join(root, "../../.claude/skills", name), join(offFolder(this.store.home), name)]) {
      if (!(await lstat(path).catch(() => undefined))) continue;
      if (await realpath(path).catch(() => undefined) !== target) return path;
    }
    return undefined;
  }

  // An installer can write a real folder where AFK expects its link, leaving an older stored copy of the same skill behind.
  async duplicate(settings: Settings, name: string, scope: string): Promise<DuplicateCopy | undefined> {
    if (!skillName(name)) return undefined;
    const root = this.root(settings, scope), live = join(root, name);
    const stored = (scope === "Global" ? await this.library.location(name) : undefined) ?? join(root, ".disabled", name);
    if (!await exists(join(live, "SKILL.md")) || !await exists(join(stored, "SKILL.md"))) return undefined;
    if ((await lstat(live)).isSymbolicLink() || (await lstat(stored)).isSymbolicLink()) return undefined;
    const pin = await readPin(stored);
    return { name, live, stored, identical: isDeepStrictEqual(await comparableFiles(live, pin), await comparableFiles(stored, pin)) };
  }

  async duplicates(settings: Settings, scope: string): Promise<DuplicateCopy[]> {
    if (scope !== "Global") return [];
    const list = async (folder: string): Promise<string[]> => {
      try { return await readdir(folder); }
      catch (error) { if (["ENOENT", "ENOTDIR"].includes((error as NodeJS.ErrnoException).code ?? "")) return []; throw error; }
    };
    const root = this.root(settings, scope);
    const stored = await this.library.exists() ? await list(root) : [];
    const names = [...new Set([...await list(join(root, ".disabled")), ...stored])];
    const copies = await Promise.all(names.map(name => this.duplicate(settings, name, scope)));
    return copies.filter((copy): copy is DuplicateCopy => copy !== undefined);
  }

  // Keeps one copy in stored storage and links the live path to it, so links from packs and projects stay valid.
  async consolidate(settings: Settings, name: string, scope: string, keep: DuplicateKeep): Promise<void> {
    const copy = await this.duplicate(settings, name, scope);
    if (!copy) throw new Error(`${name} has no second copy in ${scope}.`);
    const storage = scope === "Global" ? await this.library.storage(name) : undefined;
    if (storage) return this.consolidateStored(settings, copy, storage, keep);
    const parked = join(this.root(settings, scope), ".disabled", `.afk-replaced-${randomUUID()}`);
    const outgoing = keep === "installed" ? copy.stored : copy.live;
    const originalLinks = { ...settings.managedLinks };
    const originalIndividuals = [...(settings.independentSkills[scope] ?? [])];
    const revert = async (): Promise<void> => {
      if (await exists(copy.live) && (await lstat(copy.live)).isSymbolicLink()) await rm(copy.live);
      if (keep === "installed" && await exists(copy.stored)) await rename(copy.stored, copy.live);
      await rename(parked, outgoing);
      settings.managedLinks = originalLinks;
      settings.independentSkills[scope] = originalIndividuals;
    };
    await rename(outgoing, parked);
    try {
      if (keep === "installed") await rename(copy.live, copy.stored);
      await symlink(copy.stored, copy.live, "dir");
      const packOwned = settings.profiles.some(profile => profile.enabled.includes(scope) && profile.skills.includes(name));
      if (packOwned) settings.managedLinks[copy.live] = copy.stored;
      else settings.independentSkills[scope] = [...new Set([...originalIndividuals, name])];
      await this.store.save(settings);
    } catch (error) {
      await revert();
      throw error;
    }
    await rm(parked, { recursive: true, force: true });
  }

  // AFK keeps one stored copy: a reinstall replaces it, and the installed folder becomes a link again.
  private async consolidateStored(settings: Settings, copy: DuplicateCopy, storage: Storage, keep: DuplicateKeep): Promise<void> {
    const { name, live, stored } = copy;
    const parked = join(this.root(settings, "Global"), `.afk-replaced-${randomUUID()}`);
    const packOwned = settings.profiles.some(profile => profile.enabled.includes("Global") && profile.skills.includes(name));
    const replace = async (): Promise<void> => {
      if (keep === "installed") {
        const pin = await readPin(stored);
        await rm(stored, { recursive: true, force: true });
        await cp(live, stored, { recursive: true, verbatimSymlinks: true });
        if (pin) await applyPin(stored, pin);
        if (storage === "library") {
          const receipt = (await lockReceipts(globalLockPath(this.store.home)))[name];
          const record = await this.library.record(name);
          await this.library.writeRecord(name, { ...record, ...(typeof receipt?.skillPath === "string" ? { skillPath: receipt.skillPath } : {}), ...(typeof receipt?.skillFolderHash === "string" ? { revision: receipt.skillFolderHash } : {}), invocation: record?.invocation ?? "" });
        }
      }
      await rename(live, parked);
      await this.library.link(name);
      if (packOwned) for (const path of await this.library.links(name)) settings.managedLinks[path] = stored;
      else settings.independentSkills.Global = [...new Set([...(settings.independentSkills.Global ?? []), name])];
      await this.store.save(settings);
    };
    try {
      if (storage === "library" && keep === "installed") await this.library.change(`Reinstall ${name}`, replace);
      else await replace();
    } catch (error) {
      if (await exists(parked)) { await this.library.unlink(name); await rename(parked, live); }
      throw error;
    }
    await rm(parked, { recursive: true, force: true });
  }

  // Agents load the top-level entry; a physical install there can coexist with an older stored copy of the same name.
  async locateLoaded(settings: Settings, name: string, scope = "Global"): Promise<string> {
    const loaded = join(this.root(settings, scope), name);
    if (skillName(name) && await exists(join(loaded, "SKILL.md"))) return loaded;
    return this.locate(settings, name, scope);
  }

  async readGroup(settings: Settings, id: string): Promise<string> {
    const profile = resolveProfile(settings, id);
    const groups = await Promise.all(profile.skills.map(async name => {
      const path = await this.locate(settings, name);
      return `## ${name}\n\nSupporting files: ${path}\n\n${await readFile(join(path, "SKILL.md"), "utf8")}`;
    }));
    return `# ${profile.name}\n\n${groups.join("\n\n")}`;
  }

  async activate(settings: Settings, id: string, scope: string, enabled: boolean): Promise<void> {
    const profile = resolveProfile(settings, id);
    const root = this.root(settings, scope);
    if (enabled && scope !== "Global") throw new Error("Packs are Global only. A project keeps its own skills.");
    const operations: { path: string; source: string; create: boolean }[] = [];
    for (const name of profile.skills) {
      const shared = enabled ? await this.locate(settings, name) : join(this.root(settings, "Global"), ".disabled", name);
      const override = join(root, ".afk-overrides", name);
      const source = scope !== "Global" && await exists(join(override, "SKILL.md")) ? override : shared;
      const stored = scope === "Global" ? await this.library.location(name) : undefined;
      const destinations = stored ? await this.library.links(name)
        : await sharedDiscoveryFolder(root) ? [join(root, name)]
        : [join(root, name), join(root, "../../.claude/skills", name)];
      for (const destination of destinations) {
        if (enabled) {
        if (await exists(destination)) {
          if (await realpath(destination) !== await realpath(source)) {
            const copy = destination === join(root, name) && source === join(root, ".disabled", name) ? await this.duplicate(settings, name, scope) : undefined;
            if (!copy) throw new Error(`${name} already exists in ${scope}. Existing files were preserved.`);
            if (!copy.identical) throw new DuplicateCopyError(name, scope);
            await this.consolidate(settings, name, scope, "stored");
          }
          continue;
        }
        operations.push({ path: destination, source, create: true });
      } else {
        const otherOwner = settings.profiles.some(p => p.id !== profile.id && p.enabled.includes(scope) && p.skills.includes(name));
        if (otherOwner || settings.independentSkills[scope]?.includes(name) || (!stored && !settings.managedLinks[destination]) || !(await exists(destination))) continue;
        const stat = await lstat(destination);
        if (!stat.isSymbolicLink()) continue;
        const target = resolve(destination, "..", await readlink(destination));
        if (target !== (stored ?? settings.managedLinks[destination])) continue;
        operations.push({ path: destination, source: target, create: false });
      }
    }
    }
    if (enabled) await mkdir(root, { recursive: true });
    const completed: typeof operations = [];
    const original = [...profile.enabled];
    const originalLinks = { ...settings.managedLinks };
    try {
      for (const operation of operations) {
        if (operation.create) { await mkdir(resolve(operation.path, ".."), { recursive: true }); await symlink(operation.source, operation.path, "dir"); }
        else await rm(operation.path);
        completed.push(operation);
        if (operation.create) settings.managedLinks[operation.path] = operation.source;
        else delete settings.managedLinks[operation.path];
      }
      profile.enabled = enabled ? [...new Set([...profile.enabled, scope])] : profile.enabled.filter(s => s !== scope);
      await this.store.save(settings);
    } catch (error) {
      profile.enabled = original;
      settings.managedLinks = originalLinks;
      for (const operation of completed.reverse()) {
        if (operation.create) await rm(operation.path);
        else await symlink(operation.source, operation.path, "dir");
      }
      throw error;
    }
  }

  async toggle(settings: Settings, name: string, scope: string): Promise<void> {
    if (settings.profiles.some(p => p.enabled.includes(scope) && p.skills.includes(name))) throw new Error("Turn the owning packs off first.");
    const project = scope === "Global" ? projectOf(settings, name) : undefined;
    if (project !== undefined) return this.toggleProjectLink(settings, name, project);
    if (scope === "Global" && toolOwner(settings, name)) return this.toolSkills.toggle(settings, name);
    if (scope === "Global" && await this.library.storage(name)) return this.toggleStored(settings, name);
    const root = this.root(settings, scope);
    const active = join(root, name);
    const disabled = join(root, ".disabled", name);
    await mkdir(join(root, ".disabled"), { recursive: true });
    const enabled = await exists(active);
    const copy = enabled ? await this.duplicate(settings, name, scope) : undefined;
    if (copy && !copy.identical) throw new DuplicateCopyError(name, scope);
    if (copy) await this.consolidate(settings, name, scope, "stored");
    if (!enabled) {
      const source = await this.locate(settings, name, scope);
      const alias = join(root, "../../.claude/skills", name);
      const hasAlias = await exists(alias);
      if (hasAlias) {
        const target = (await lstat(alias)).isSymbolicLink() ? resolve(alias, "..", await readlink(alias)) : undefined;
        const matches = target === active || await realpath(alias) === await realpath(source);
        if (!matches) throw new Error("A different Claude skill already occupies this name.");
      }
      const originalLinks = { ...settings.managedLinks };
      const originalIndividuals = [...(settings.independentSkills[scope] ?? [])];
      let createdAlias = false;
      await symlink(source, active, "dir");
      try {
        if (!hasAlias && !await sharedDiscoveryFolder(root)) {
          await mkdir(resolve(alias, ".."), { recursive: true }); await symlink(source, alias, "dir");
          createdAlias = true; settings.managedLinks[alias] = source;
        }
        settings.independentSkills[scope] = [...new Set([...originalIndividuals, name])];
        await this.store.save(settings);
      } catch (error) {
        await rm(active); if (createdAlias) await rm(alias);
        settings.managedLinks = originalLinks; settings.independentSkills[scope] = originalIndividuals;
        throw error;
      }
      return;
    }
    const stat = await lstat(active);
    if (stat.isSymbolicLink() && await exists(disabled) && await realpath(active) === await realpath(disabled)) {
      const alias = join(root, "../../.claude/skills", name);
      const removesAlias = !await sharedDiscoveryFolder(root) && settings.managedLinks[alias] === disabled && await exists(alias) && (await lstat(alias)).isSymbolicLink() && resolve(alias, "..", await readlink(alias)) === disabled;
      await rm(active);
      if (removesAlias) { await rm(alias); delete settings.managedLinks[alias]; }
      settings.independentSkills[scope] = (settings.independentSkills[scope] ?? []).filter(member => member !== name);
      try { await this.store.save(settings); } catch (error) { await symlink(disabled, active, "dir"); if (removesAlias) await symlink(disabled, alias, "dir"); throw error; }
      return;
    }
    if (await exists(disabled)) throw new Error("Another copy already occupies disabled storage. No files changed.");
    const dependentLinks = Object.entries(settings.managedLinks).filter(([, target]) => target === active);
    const movedLinks: string[] = [];
    const originalLinks = { ...settings.managedLinks };
    const alias = join(root, "../../.claude/skills", name);
    const ownedTarget = originalLinks[active];
    const removesAlias = Boolean(ownedTarget && originalLinks[alias] === ownedTarget && await exists(alias) && (await lstat(alias)).isSymbolicLink() && resolve(alias, "..", await readlink(alias)) === ownedTarget);
    await rename(active, disabled);
    try {
      delete settings.managedLinks[active];
      if (removesAlias) { await rm(alias); delete settings.managedLinks[alias]; }
      for (const [path] of dependentLinks) {
        if (!(await exists(path)) || !(await lstat(path)).isSymbolicLink()) continue;
        if (resolve(path, "..", await readlink(path)) !== active) continue;
        await rm(path); await symlink(disabled, path, "dir");
        movedLinks.push(path); settings.managedLinks[path] = disabled;
      }
      settings.independentSkills[scope] = (settings.independentSkills[scope] ?? []).filter(member => member !== name);
      await this.store.save(settings);
    } catch (error) {
      await rename(disabled, active);
      if (removesAlias) await symlink(ownedTarget!, alias, "dir");
      for (const path of movedLinks) { await rm(path); await symlink(active, path, "dir"); }
      settings.managedLinks = originalLinks;
      throw error;
    }
  }

  // A skill linked from a project is on while AFK's own Global links to its folder exist; nothing in the project moves.
  private async toggleProjectLink(settings: Settings, name: string, project: string): Promise<void> {
    const root = this.root(settings, "Global"), active = join(root, name), alias = join(root, "../../.claude/skills", name);
    const shared = await sharedDiscoveryFolder(root);
    const originalLinks = { ...settings.managedLinks }, originalIndividuals = [...(settings.independentSkills.Global ?? [])];
    if (await lstat(active).catch(() => undefined)) {
      if (originalLinks[active] === undefined || !(await lstat(active)).isSymbolicLink()) throw new Error(`${active} is not a link AFK made, so AFK left it alone. ${name} comes from the ${project} project.`);
      const removesAlias = !shared && originalLinks[alias] === originalLinks[active] && (await lstat(alias).catch(() => undefined))?.isSymbolicLink() === true;
      await rm(active);
      if (removesAlias) await rm(alias);
      delete settings.managedLinks[active];
      if (removesAlias) delete settings.managedLinks[alias];
      settings.independentSkills.Global = originalIndividuals.filter(member => member !== name);
      try { await this.store.save(settings); }
      catch (error) {
        settings.managedLinks = originalLinks; settings.independentSkills.Global = originalIndividuals;
        await symlink(originalLinks[active]!, active, "dir");
        if (removesAlias) await symlink(originalLinks[alias]!, alias, "dir");
        throw error;
      }
      return;
    }
    const target = await this.projectFolder(settings, project, name);
    const addsAlias = !shared && !(await lstat(alias).catch(() => undefined));
    await mkdir(root, { recursive: true });
    await symlink(target, active, "dir");
    try {
      if (addsAlias) { await mkdir(resolve(alias, ".."), { recursive: true }); await symlink(target, alias, "dir"); settings.managedLinks[alias] = target; }
      settings.managedLinks[active] = target;
      settings.independentSkills.Global = [...new Set([...originalIndividuals, name])];
      await this.store.save(settings);
    } catch (error) {
      await rm(active, { force: true });
      if (addsAlias) await rm(alias, { force: true });
      settings.managedLinks = originalLinks; settings.independentSkills.Global = originalIndividuals;
      throw error;
    }
  }

  // A stored skill is on while AFK's links to it exist; turning it off removes them and moves no files.
  private async toggleStored(settings: Settings, name: string): Promise<void> {
    const on = await this.library.linked(name);
    const original = [...(settings.independentSkills.Global ?? [])];
    if (on) await this.library.unlink(name);
    else await this.library.link(name);
    settings.independentSkills.Global = on ? original.filter(member => member !== name) : [...new Set([...original, name])];
    try { await this.store.save(settings); }
    catch (error) {
      settings.independentSkills.Global = original;
      if (on) await this.library.link(name); else await this.library.unlink(name);
      throw error;
    }
  }

  async storePrepared(settings: Settings, source: string, names: string[], reference?: string, skillPaths: Record<string, string> = {}): Promise<void> {
    const root = this.root(settings, "Global");
    const cached = await this.library.exists();
    for (const name of names) {
      if (!skillName(name)) throw new Error("Invalid skill name.");
      try { await this.locate(settings, name); continue; } catch { /* A missing member needs preparation. */ }
      const destination = cached ? this.library.storagePath(name, "pack") : join(root, ".disabled", name);
      if (await exists(destination)) throw new Error(`${name} has an incomplete stored copy. Inspect it before retrying.`);
      const from = join(source, name);
      if (!(await exists(join(from, "SKILL.md")))) throw new Error(`Installer did not prepare ${name}${reference ? ` from ${reference}` : ""}.`);
      await mkdir(resolve(destination, ".."), { recursive: true });
      await cp(await realpath(from), destination, { recursive: true, dereference: true, errorOnExist: true, force: false });
      if (reference) await writeSourceNote(destination, { source: reference, skillPath: skillPaths[name] });
      const mode = settings.preferences[`Global|${name}`];
      if (cached && (mode === "Manual only" || mode === "Automatic allowed")) await writeInvocationChoice(destination, mode);
    }
  }
}
