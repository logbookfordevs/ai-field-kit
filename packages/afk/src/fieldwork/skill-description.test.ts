import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "./command-runner.js";
import { resolveDuplicate } from "./duplicates.js";
import { Library } from "./library.js";
import type { DescriptionState, SkillEditorView } from "./skill-editor.js";
import { updateSkills, type UpdateRunner } from "./skill-update.js";
import { FieldworkOperations } from "./operations.js";
import { emptySettings, SettingsStore } from "./settings.js";
import { SkillLibrary } from "./skills.js";

let home: string;
let library: Library;
let store: SettingsStore;
let operations: FieldworkOperations;

const quiet = { GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1", GIT_AUTHOR_NAME: "T", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "T", GIT_COMMITTER_EMAIL: "t@t" };

async function git(...args: string[]): Promise<string> {
  const result = await runCommand({ command: "git", args, step: "test git", cwd: library.root, env: { ...process.env, ...quiet, HOME: home } });
  if (result.code !== 0) throw new Error(result.output);
  return result.output.trim();
}

const LONG = "Use when the user asks for anything at all about planning, scoping, estimating, sequencing or reviewing changes of any size.";
const MINE = "Plan a change before coding.";
const skillText = (description: string, body = "Body."): string => `---\nname: kami\ndescription: ${description}\n---\n${body}\n`;
const skillFile = (): Promise<string> => readFile(join(library.skillPath("kami"), "SKILL.md"), "utf8");

async function storeKami(): Promise<void> {
  await library.change("Add kami", async () => {
    await mkdir(library.skillPath("kami"), { recursive: true });
    await writeFile(join(library.skillPath("kami"), "SKILL.md"), skillText(LONG));
    await library.writeRecord("kami", { source: "owner/repo", skillPath: "skills/kami/SKILL.md", invocation: "" });
  });
  await library.link("kami");
}

/** Skills CLI as the repository would answer it: every staged skill gets the given upstream files. */
const upstream = (description: string, body = "Body."): UpdateRunner => async (_cwd, env) => {
  const root = join(String(env.HOME), ".agents/skills");
  for (const name of await readdir(root)) await writeFile(join(root, name, "SKILL.md"), skillText(description, body));
  return 0;
};

const update = async (runner: UpdateRunner) => updateSkills(store, await store.read(), "Global", () => undefined, runner);
const open = (): Promise<SkillEditorView> => operations.run("skill/editor", { name: "kami" }) as Promise<SkillEditorView>;
const pin = (description: string): Promise<DescriptionState> => operations.run("skill/description", { name: "kami", description }) as Promise<DescriptionState>;
const reset = (): Promise<DescriptionState> => operations.run("skill/description", { name: "kami", reset: true }) as Promise<DescriptionState>;

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), "afk-description-"));
  library = new Library(home);
  await library.create("Start the library", async () => undefined);
  store = new SettingsStore(home);
  await store.initialize();
  await store.save(emptySettings());
  operations = new FieldworkOperations(store);
  await storeKami();
});

afterEach(async () => {
  await operations.close();
  await rm(home, { recursive: true, force: true });
});

describe("your own description", () => {
  it("is saved as one commit without stopping the skill's updates", async () => {
    const state = await pin(MINE);

    expect(state).toEqual({ current: MINE, pinned: MINE, upstream: LONG });
    expect(await skillFile()).toContain(`description: ${MINE}`);
    expect((await git("log", "--format=%s")).split("\n")[0]).toBe("Set kami description");
    expect(await git("status", "--porcelain")).toBe("");
    expect((await open()).updates).toBe("ask");
    expect((await library.record("kami"))?.updates).toBeUndefined();
  });

  it("survives an update that changes the rest of the skill", async () => {
    await pin(MINE);

    const result = await update(upstream(LONG, "New upstream body."));

    expect(result.updated).toBe(1);
    expect(await skillFile()).toContain("New upstream body.");
    expect(await skillFile()).toContain(`description: ${MINE}`);
    expect((await open()).description).toEqual({ current: MINE, pinned: MINE, upstream: LONG });
  });

  it("does not count as an update when the repository has nothing new", async () => {
    await pin(MINE);
    const before = await skillFile();

    const result = await update(upstream(LONG));

    expect(result.updated).toBe(0);
    expect(await skillFile()).toBe(before);
  });

  it("is kept when the repository changes its description, which is flagged until you choose", async () => {
    await pin(MINE);

    await update(upstream("A different upstream description."));

    expect(await skillFile()).toContain(`description: ${MINE}`);
    expect((await open()).description).toEqual({ current: MINE, pinned: MINE, upstream: "A different upstream description.", upstreamChanged: true });
    expect(await pin(MINE)).toEqual({ current: MINE, pinned: MINE, upstream: "A different upstream description." });
  });

  it("resets to the repository's description, which later updates then replace", async () => {
    await pin(MINE);

    expect(await reset()).toEqual({ current: LONG });
    expect(await skillFile()).toContain(`description: ${LONG}`);

    await update(upstream("Newer upstream."));
    expect(await skillFile()).toContain("description: Newer upstream.");
  });

  it("follows a description edited in SKILL.md itself", async () => {
    await pin(MINE);

    await operations.run("skill/edit", { name: "kami", file: "SKILL.md", content: skillText("Edited by hand."), updates: "replace" });
    await update(upstream(LONG, "New upstream body."));

    expect(await skillFile()).toContain("description: Edited by hand.");
    expect(await skillFile()).toContain("New upstream body.");
  });

  it("survives a reinstall written over the agent folder, which counts as the same skill", async () => {
    await pin(MINE);
    const live = join(home, ".agents/skills/kami");
    await rm(live);
    await mkdir(live);
    await writeFile(join(live, "SKILL.md"), skillText(LONG));
    const settings = await store.read();

    expect((await new SkillLibrary(store).duplicate(settings, "kami", "Global"))?.identical).toBe(true);
    await resolveDuplicate(store, settings, "kami", "Global", "installed");

    expect(await skillFile()).toContain(`description: ${MINE}`);
  });

  it("is reported as drifted when SKILL.md was rewritten outside AFK", async () => {
    await pin(MINE);
    await writeFile(join(library.skillPath("kami"), "SKILL.md"), skillText(LONG));

    expect((await open()).description).toMatchObject({ current: LONG, pinned: MINE, drifted: true });
  });

  it("refuses an empty or overlong description and leaves the skill as it was", async () => {
    await expect(pin("   ")).rejects.toThrow(/Write a description/);
    await expect(pin("x".repeat(1025))).rejects.toThrow(/1024 characters/);
    expect(await skillFile()).toBe(skillText(LONG));
  });
});
