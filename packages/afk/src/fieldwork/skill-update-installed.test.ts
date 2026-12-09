import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { Library } from "./library.js";
import { updateSkills, type UpdateRunner } from "./skill-update.js";
import { emptySettings, SettingsStore } from "./settings.js";

let home: string;
let library: Library;
let store: SettingsStore;

const skillText = (name: string, body: string): string => `---\nname: ${name}\ndescription: ${name} skill\n---\n${body}\n`;
const live = (name: string): string => join(home, ".agents/skills", name);

/** Skills CLI answering with a new body for every staged skill, whichever home it was given. */
const upstream: UpdateRunner = async (_cwd, env) => {
  const root = join(String(env.HOME), ".agents/skills");
  for (const name of await readdir(root)) await writeFile(join(root, name, "SKILL.md"), skillText(name, "Upstream."));
  return 0;
};

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), "afk-installed-update-"));
  library = new Library(home);
  await library.create("Start the library", async () => undefined);
  store = new SettingsStore(home);
  await store.initialize();
  await store.save({ ...emptySettings(), machineOnly: ["afk-cli"] });

  await library.change("Add kami", async () => {
    await mkdir(library.skillPath("kami"), { recursive: true });
    await writeFile(join(library.skillPath("kami"), "SKILL.md"), skillText("kami", "Stored."));
    await library.writeRecord("kami", { source: "owner/repo", skillPath: "skills/kami/SKILL.md", invocation: "" });
  });
  await library.link("kami");

  await mkdir(live("afk-cli"), { recursive: true });
  await writeFile(join(live("afk-cli"), "SKILL.md"), skillText("afk-cli", "Installed."));
  const entry = { source: "logbookfordevs/ai-field-kit", sourceType: "github", skillPath: "skills/afk-cli/SKILL.md", skillFolderHash: "old" };
  await writeFile(join(home, ".agents/.skill-lock.json"), JSON.stringify({ version: 3, skills: { "afk-cli": entry } }));
});

afterEach(async () => {
  await rm(home, { recursive: true, force: true });
});

it("updates a skill Skills CLI installed in place, kept on this machine but not stored by AFK", async () => {
  const result = await updateSkills(store, await store.read(), "Global", () => undefined, upstream, undefined, ["afk-cli"]);

  expect(result.code).toBe(0);
  expect(result.updated).toBe(1);
  expect(await readFile(join(live("afk-cli"), "SKILL.md"), "utf8")).toContain("Upstream.");
  expect(await readFile(join(library.skillPath("kami"), "SKILL.md"), "utf8")).toContain("Stored.");
});

it("updates stored and installed skills together when updating everything", async () => {
  const result = await updateSkills(store, await store.read(), "Global", () => undefined, upstream);

  expect(result.code).toBe(0);
  expect(result.updated).toBe(2);
  expect(await readFile(join(live("afk-cli"), "SKILL.md"), "utf8")).toContain("Upstream.");
  expect(await readFile(join(library.skillPath("kami"), "SKILL.md"), "utf8")).toContain("Upstream.");
});
