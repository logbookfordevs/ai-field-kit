import { mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FieldworkOperations } from "./operations.js";
import type { DescriptionState } from "./skill-description.js";
import { installSkills } from "./skill-install.js";
import { updateSkills, type UpdateRunner } from "./skill-update.js";
import { emptySettings, SettingsStore } from "./settings.js";

let home: string;
let store: SettingsStore;
let operations: FieldworkOperations;

const LONG = "Use when the user asks for anything at all about planning, scoping, estimating, sequencing or reviewing changes of any size.";
const NEWER = "Use for plans, scopes and sequencing.";
const MINE = "Plan a change before coding.";
const project = (): string => join(home, "studio");
const folder = (): string => join(project(), ".agents/skills/kami");
const skillText = (description: string, body = "Body."): string => `---\nname: kami\ndescription: ${description}\n---\n${body}\n`;
const skillFile = (): Promise<string> => readFile(join(folder(), "SKILL.md"), "utf8");

// Skills CLI empties a skill's folder before writing the repository's files, so nothing AFK kept beside SKILL.md survives it.
async function replaceFolder(root: string, description: string, body = "Body."): Promise<void> {
  await rm(join(root, "kami"), { recursive: true, force: true });
  await mkdir(join(root, "kami"), { recursive: true });
  await writeFile(join(root, "kami/SKILL.md"), skillText(description, body));
}

const upstream = (description: string, body = "Body."): UpdateRunner => async cwd => { await replaceFolder(join(cwd, ".agents/skills"), description, body); return 0; };
const update = async (runner: UpdateRunner) => updateSkills(store, await store.read(), "Studio", () => undefined, runner);
const describe_ = (input: Record<string, unknown>): Promise<DescriptionState> => operations.run("skill/description", { name: "kami", scope: "Studio", ...input }) as Promise<DescriptionState>;
const pin = (description: string): Promise<DescriptionState> => describe_({ description });
const saved = async () => (await store.read()).descriptions["Studio|kami"];

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), "afk-project-description-"));
  store = new SettingsStore(home);
  await store.initialize();
  await store.save({ ...emptySettings(), projects: [{ name: "Studio", path: project() }] });
  await replaceFolder(join(project(), ".agents/skills"), LONG);
  const entry = { source: "owner/repo", sourceType: "github", skillPath: "skills/kami/SKILL.md", skillFolderHash: "old" };
  await writeFile(join(project(), "skills-lock.json"), JSON.stringify({ version: 1, skills: { kami: entry } }));
  operations = new FieldworkOperations(store);
});

afterEach(async () => {
  await operations.close();
  await rm(home, { recursive: true, force: true });
});

describe("your own description for a project skill", () => {
  it("is kept in this machine's settings, so only SKILL.md changes in the project", async () => {
    const state = await pin(MINE);

    expect(state).toEqual({ current: MINE, pinned: MINE, upstream: LONG });
    expect(await skillFile()).toBe(skillText(MINE));
    expect(await readdir(folder())).toEqual(["SKILL.md"]);
    expect(await saved()).toEqual({ description: MINE, upstream: LONG });
  });

  it("survives an AFK project update together with the invocation choice while the rest updates", async () => {
    await operations.run("invocation", { name: "kami", scope: "Studio", mode: "Manual only" });
    await pin(MINE);

    expect(await update(upstream(LONG, "New body."))).toMatchObject({ code: 0, updated: 1 });

    const skill = await skillFile();
    expect(skill).toContain(`description: ${MINE}`);
    expect(skill).toContain("disable-model-invocation: true");
    expect(skill).toContain("New body.");
    expect(await readdir(folder())).not.toContain(".afk-description.json");
    expect(await saved()).toEqual({ description: MINE, upstream: LONG });
  });

  it("flags a new upstream description from a project update and keeps yours until you choose", async () => {
    await pin(MINE);

    await update(upstream(NEWER));

    expect(await skillFile()).toBe(skillText(MINE));
    expect(await saved()).toEqual({ description: MINE, upstream: NEWER, upstreamChanged: true });
    expect(await pin(MINE)).toEqual({ current: MINE, pinned: MINE, upstream: NEWER });
  });

  it("comes back with skills/reapply after Skills CLI replaced the folder outside AFK, with the invocation choice", async () => {
    await operations.run("invocation", { name: "kami", scope: "Studio", mode: "Manual only" });
    await pin(MINE);
    await replaceFolder(join(project(), ".agents/skills"), NEWER);

    const result = await operations.run("skills/reapply", { scope: "Studio" });

    expect(result).toEqual({ invocations: { restored: ["kami"], failed: [] }, descriptions: { restored: ["kami"], failed: [] } });
    const skill = await skillFile();
    expect(skill).toContain(`description: ${MINE}`);
    expect(skill).toContain("disable-model-invocation: true");
    expect(await saved()).toEqual({ description: MINE, upstream: NEWER, upstreamChanged: true });
    expect(await operations.run("skills/reapply", { scope: "Studio" })).toEqual({ invocations: { restored: [], failed: [] }, descriptions: { restored: [], failed: [] } });
  });

  it("comes back after an AFK install into the project", async () => {
    await pin(MINE);

    const result = await installSkills(store, await store.read(), [{ source: "owner/repo", skills: ["kami"] }], "Studio", "universal", "Test", () => undefined, undefined, async cwd => {
      await replaceFolder(join(cwd, ".agents/skills"), LONG, "Reinstalled.");
      return 0;
    });

    expect(result.output).toContain("Restored your description for kami.");
    expect(await skillFile()).toBe(skillText(MINE, "Reinstalled."));
  });

  it("resets to the repository's description, or keeps a newer one that replaced yours", async () => {
    await pin(MINE);
    expect(await describe_({ reset: true })).toEqual({ current: LONG });
    expect(await skillFile()).toBe(skillText(LONG));
    expect(await saved()).toBeUndefined();

    await pin(MINE);
    await replaceFolder(join(project(), ".agents/skills"), NEWER);
    expect(await describe_({ reset: true })).toEqual({ current: NEWER });
    expect(await skillFile()).toBe(skillText(NEWER));
  });

  it("follows a project rename and is forgotten with the skill or the project", async () => {
    await pin(MINE);
    await operations.run("project/save", { previous: "Studio", name: "Atelier", path: project() });
    expect((await store.read()).descriptions).toEqual({ "Atelier|kami": { description: MINE, upstream: LONG } });

    const expected = await operations.run("skill/delete-preview", { name: "kami", scope: "Atelier" });
    await operations.run("skill/delete", { name: "kami", scope: "Atelier", expected, confirmed: true });
    expect((await store.read()).descriptions).toEqual({});

    await replaceFolder(join(project(), ".agents/skills"), LONG);
    await operations.run("skill/description", { name: "kami", scope: "Atelier", description: MINE });
    await operations.run("project/remove", { name: "Atelier" });
    expect((await store.read()).descriptions).toEqual({});
  });

  it("changes only through skill/description, never through a settings edit", async () => {
    const settings = await store.read();
    settings.descriptions["Studio|kami"] = { description: MINE, upstream: LONG };

    await expect(operations.run("settings", { settings })).rejects.toThrow("skill/description");
  });

  it("is not written through a skill folder that links elsewhere", async () => {
    const elsewhere = join(home, "elsewhere/kami");
    await mkdir(elsewhere, { recursive: true });
    await writeFile(join(elsewhere, "SKILL.md"), skillText(LONG));
    await rm(folder(), { recursive: true });
    await symlink(elsewhere, folder(), "dir");

    await expect(pin(MINE)).rejects.toThrow("is a link");
    expect(await readFile(join(elsewhere, "SKILL.md"), "utf8")).toBe(skillText(LONG));
  });
});
