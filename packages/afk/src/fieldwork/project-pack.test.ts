import { createHash } from "node:crypto";
import { lstat, mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { doctor } from "./doctor.js";
import { Library } from "./library.js";
import { FieldworkOperations } from "./operations.js";
import { updateSkills, type UpdateRunner } from "./skill-update.js";
import { emptySettings, SettingsStore } from "./settings.js";
import type { SkillEntry } from "./skills.js";

let home: string;
let store: SettingsStore;
let operations: FieldworkOperations;

const project = (): string => join(home, "studio");
const own = (name: string): string => join(project(), ".agents/skills", name);
const live = (name: string): string => join(home, ".agents/skills", name);
const claude = (name: string): string => join(home, ".claude/skills", name);
const skillText = (name: string, description = `${name} handle.`, body = "Body."): string => `---\nname: ${name}\ndescription: ${description}\n---\n${body}\n`;
const run = (operation: string, input: Record<string, unknown> = {}): Promise<unknown> => operations.run(operation as never, input);
const save = (skills = ["kami", "quill"], extra: Record<string, unknown> = {}) => run("pack/save", { name: "Studio", source: "Project: Studio", skills, ...extra }) as Promise<{ id: string }>;
const turn = (id: string, enabled: boolean) => run("activation", { id, scope: "Global", enabled });
const globalEntry = async (name: string): Promise<SkillEntry | undefined> => ((await run("state")) as { inventories: Record<string, SkillEntry[]> }).inventories.Global!.find(entry => entry.name === name);

async function fingerprint(folder: string): Promise<string> {
  const hash = createHash("sha256");
  const walk = async (path: string): Promise<void> => {
    for (const name of (await readdir(path)).sort()) {
      const file = join(path, name), info = await lstat(file);
      hash.update(name);
      if (info.isDirectory()) await walk(file); else hash.update(await readFile(file));
    }
  };
  await walk(folder);
  return hash.digest("hex");
}

async function writeOwn(name: string, body = "Body."): Promise<void> {
  await mkdir(own(name), { recursive: true });
  await writeFile(join(own(name), "SKILL.md"), skillText(name, undefined, body));
}

async function start(withLibrary: boolean): Promise<void> {
  if (withLibrary) await new Library(home).create("Start the library", async () => undefined);
  store = new SettingsStore(home);
  await store.initialize();
  await store.save({ ...emptySettings(), projects: [{ name: "Studio", path: project() }] });
  operations = new FieldworkOperations(store);
}

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), "afk-project-pack-"));
  await writeOwn("kami");
  await writeOwn("quill");
  const entry = (name: string) => ({ source: "owner/repo", sourceType: "github", skillPath: `skills/${name}/SKILL.md`, skillFolderHash: "old" });
  await writeFile(join(project(), "skills-lock.json"), JSON.stringify({ version: 1, skills: { kami: entry("kami"), quill: entry("quill") } }));
});

afterEach(async () => {
  await operations.close();
  await rm(home, { recursive: true, force: true });
});

describe("a pack from a project's own skills", () => {
  beforeEach(() => start(true));

  it("links Global to the project's folders without copying or changing them", async () => {
    const before = await fingerprint(join(project(), ".agents/skills"));
    const { id } = await save();
    await turn(id, true);

    for (const name of ["kami", "quill"]) {
      expect((await lstat(live(name))).isSymbolicLink()).toBe(true);
      expect(await realpath(live(name))).toBe(await realpath(own(name)));
      expect(await realpath(claude(name))).toBe(await realpath(own(name)));
    }
    expect((await store.read()).managedLinks[live("kami")]).toBe(own("kami"));
    expect(await readdir(join(home, ".afk/library/skills")).catch(() => [])).toEqual([]);
    expect(await fingerprint(join(project(), ".agents/skills"))).toBe(before);
    expect(await globalEntry("kami")).toMatchObject({ source: "Project: Studio", readOnly: true, available: true });
  });

  it("shows changes made through the project scope at once, and turning off removes only the links", async () => {
    const { id } = await save();
    await turn(id, true);

    await run("skill/description", { name: "kami", scope: "Studio", description: "Short handle." });
    expect(await readFile(join(live("kami"), "SKILL.md"), "utf8")).toContain("description: Short handle.");

    await turn(id, false);
    await expect(lstat(live("kami"))).rejects.toThrow();
    await expect(lstat(claude("kami"))).rejects.toThrow();
    expect(await readFile(join(own("kami"), "SKILL.md"), "utf8")).toContain("description: Short handle.");
    expect((await store.read()).managedLinks).toEqual({});
  });

  it("refuses every Global change that would write through the link into the project", async () => {
    const { id } = await save();
    await turn(id, true);
    const before = await fingerprint(join(project(), ".agents/skills"));

    await expect(run("invocation", { name: "kami", scope: "Global", mode: "Manual only" })).rejects.toThrow('scope "Studio"');
    await expect(run("skill/description", { name: "kami", description: "Global handle." })).rejects.toThrow("Studio project");
    await expect(run("skill/edit", { name: "kami", file: "SKILL.md", content: skillText("kami", "Edited.") })).rejects.toThrow("Studio project");
    await expect(run("skill/toggle", { name: "kami", scope: "Global" })).rejects.toThrow();
    const preview = run("skill/delete-preview", { name: "kami", scope: "Global" });
    await expect(preview).rejects.toThrow();
    expect(await fingerprint(join(project(), ".agents/skills"))).toBe(before);
  });

  it("turns one member on or off alone through AFK's own Global link, leaving the project alone", async () => {
    await save();
    const before = await fingerprint(join(project(), ".agents/skills"));

    await run("skill/toggle", { name: "kami", scope: "Global" });
    expect(await realpath(live("kami"))).toBe(await realpath(own("kami")));
    expect((await store.read()).independentSkills.Global).toEqual(["kami"]);

    await run("skill/toggle", { name: "kami", scope: "Global" });
    await expect(lstat(live("kami"))).rejects.toThrow();
    await expect(lstat(claude("kami"))).rejects.toThrow();
    expect((await store.read()).independentSkills.Global).toEqual([]);
    expect(await fingerprint(join(project(), ".agents/skills"))).toBe(before);
  });

  it("skips its members when Global invocation choices are reapplied", async () => {
    const { id } = await save();
    await turn(id, true);
    const settings = await store.read();
    settings.preferences["Global|kami"] = "Manual only";
    await store.save(settings);

    expect(await run("skills/reapply", { scope: "Global" })).toEqual({ invocations: { restored: [], failed: [] }, descriptions: { restored: [], failed: [] } });
    expect(await readFile(join(own("kami"), "SKILL.md"), "utf8")).toBe(skillText("kami"));
  });

  it("is not ready when the project folder is missing, and says why", async () => {
    const { id } = await save();
    await turn(id, true);
    await rename(own("kami"), join(home, "moved-kami"));

    const state = await run("state") as { packMembersMissing: Record<string, { name: string; reason: string }[]>; settings: { profiles: { id: string; ready: boolean }[] } };
    expect(state.settings.profiles.find(profile => profile.id === id)?.ready).toBe(false);
    expect(state.packMembersMissing[id]).toEqual([{ name: "kami", reason: `kami comes from the Studio project, but ${own("kami")} is missing on this machine.` }]);
    expect((await doctor(store)).issues.map(issue => issue.message).join("\n")).toContain("missing on this machine");

    await turn(id, false);
    await expect(turn(id, true)).rejects.toThrow("missing on this machine");
  });

  it("refuses members that are links, that Global already has, or that another pack takes from elsewhere", async () => {
    await rm(own("quill"), { recursive: true });
    await mkdir(join(home, "elsewhere/quill"), { recursive: true });
    await writeFile(join(home, "elsewhere/quill/SKILL.md"), skillText("quill"));
    await symlink(join(home, "elsewhere/quill"), own("quill"), "dir");
    await expect(save()).rejects.toThrow("is a link");

    await mkdir(live("kami"), { recursive: true });
    await writeFile(join(live("kami"), "SKILL.md"), skillText("kami"));
    await expect(save(["kami"])).rejects.toThrow("already has a Global copy");
    await rm(live("kami"), { recursive: true });

    await expect(run("pack/save", { name: "Studio", source: "Project: Elsewhere", skills: ["kami"] })).rejects.toThrow("not configured");
    await run("pack/save", { name: "Other", source: "owner/repo", skills: ["kami"] });
    await expect(save(["kami"])).rejects.toThrow("also in the Other pack");
  });

  it("can't be exported as a manifest", async () => {
    const { id } = await save();
    await expect(run("pack/manifest", { id })).rejects.toThrow("no repository to publish");
  });

  it("follows a project rename and keeps the project until the pack lets go of it", async () => {
    const { id } = await save();
    await run("project/save", { previous: "Studio", name: "Atelier", path: project() });
    expect((await store.read()).profiles.find(profile => profile.id === id)?.source).toBe("Project: Atelier");

    await expect(run("project/remove", { name: "Atelier" })).rejects.toThrow("Studio pack takes skills from this project");
  });

  it("is updated only through the project, never by a Global update", async () => {
    const { id } = await save();
    await turn(id, true);
    await expect(updateSkills(store, await store.read(), "Global", () => undefined, async () => 0, undefined, ["kami"])).rejects.toThrow('afk skills update -p "Studio"');

    const upstream: UpdateRunner = async cwd => {
      for (const name of await readdir(join(cwd, ".agents/skills"))) await writeFile(join(cwd, ".agents/skills", name, "SKILL.md"), skillText(name, undefined, "Updated."));
      return 0;
    };
    expect(await updateSkills(store, await store.read(), "Studio", () => undefined, upstream)).toMatchObject({ code: 0, updated: 2 });
    expect(await readFile(join(live("kami"), "SKILL.md"), "utf8")).toContain("Updated.");
  });
});

describe("a pack that follows a project", () => {
  beforeEach(() => start(true));
  const follow = () => run("pack/save", { name: "Studio", source: "Project: Studio", follow: true }) as Promise<{ id: string }>;
  const members = async (id: string): Promise<string[]> => (await store.read()).profiles.find(profile => profile.id === id)!.skills;

  it("takes every skill the project has and keeps step as skills are added or removed there, staying on", async () => {
    const { id } = await follow();
    expect(await members(id)).toEqual(["kami", "quill"]);
    await turn(id, true);

    await writeOwn("brush");
    await rm(own("quill"), { recursive: true });
    await run("state");

    expect(await members(id)).toEqual(["brush", "kami"]);
    expect((await store.read()).profiles.find(profile => profile.id === id)!.enabled).toEqual(["Global"]);
    expect(await realpath(live("brush"))).toBe(await realpath(own("brush")));
    await expect(lstat(live("quill"))).rejects.toThrow();
    expect(await realpath(live("kami"))).toBe(await realpath(own("kami")));
  });

  it("leaves out a project skill that Global already has, and says why", async () => {
    await mkdir(live("quill"), { recursive: true });
    await writeFile(join(live("quill"), "SKILL.md"), skillText("quill"));
    const { id } = await follow();

    expect(await members(id)).toEqual(["kami"]);
    const state = await run("state") as { packFollowSkipped: Record<string, { name: string; reason: string }[]> };
    expect(state.packFollowSkipped[id]).toEqual([expect.objectContaining({ name: "quill", reason: expect.stringContaining("already has a Global copy") })]);
  });

  it("takes members only from the project, so hand edits are refused until it stops following", async () => {
    const { id } = await follow();
    await expect(run("kit/drop", { name: "kami", from: id })).rejects.toThrow("Add or remove them in the project");

    await run("pack/save", { id, source: "Project: Studio", skills: ["kami"] });
    await writeOwn("brush");
    await run("state");
    expect(await members(id)).toEqual(["kami"]);
  });
});

describe("a project-source pack without a library", () => {
  beforeEach(() => start(false));

  it("is skipped by a Global update even when the Global receipt names the same skill", async () => {
    const { id } = await save();
    await turn(id, true);
    const entry = { source: "owner/repo", sourceType: "github", skillPath: "skills/kami/SKILL.md", skillFolderHash: "old" };
    await mkdir(join(home, ".agents"), { recursive: true });
    await writeFile(join(home, ".agents/.skill-lock.json"), JSON.stringify({ version: 3, skills: { kami: entry } }));
    const before = await fingerprint(join(project(), ".agents/skills"));
    const staged: string[] = [];

    const result = await updateSkills(store, await store.read(), "Global", () => undefined, async (_cwd, env) => {
      const root = join(String(env.HOME), ".agents/skills");
      for (const name of await readdir(root).catch(() => [])) { staged.push(name); await writeFile(join(root, name, "SKILL.md"), skillText(name, undefined, "Replaced.")); }
      return 0;
    });

    expect(result).toMatchObject({ code: 0, updated: 0 });
    expect(staged).toEqual([]);
    expect(await fingerprint(join(project(), ".agents/skills"))).toBe(before);
  });
});
