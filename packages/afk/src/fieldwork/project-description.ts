import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { projectSkillFolder } from "./invocation.js";
import { checkDescription, descriptionOf, descriptionState, isSamePin, pinnedText, reconcilePin, resetText, type DescriptionState } from "./skill-description.js";
import { SkillLibrary } from "./skills.js";
import type { Settings, SettingsStore } from "./settings.js";

// A project's files belong to the project, so its skills' pins live in this machine's settings, like their invocation choices, and only SKILL.md changes.

export interface DescriptionRestore { restored: string[]; failed: { name: string; error: string }[] }

async function folderOf(store: SettingsStore, settings: Settings, name: string, scope: string): Promise<string> {
  if (!(await new SkillLibrary(store).inventory(settings, scope)).some(entry => entry.name === name)) throw new Error(`${name} is not one of ${scope}'s skills.`);
  return projectSkillFolder(store, settings, name, scope, ["SKILL.md"], "description");
}

export async function saveProjectDescription(store: SettingsStore, settings: Settings, edit: { name: string; scope: string; description?: string; reset?: boolean }): Promise<DescriptionState> {
  const description = edit.reset ? undefined : checkDescription(edit.description);
  const folder = await folderOf(store, settings, edit.name, edit.scope);
  const path = join(folder, "SKILL.md"), key = `${edit.scope}|${edit.name}`;
  const skill = await readFile(path, "utf8"), pin = settings.descriptions[key];
  if (description === undefined && !pin) return descriptionState(descriptionOf(skill), undefined);

  const next = description === undefined ? { skill: resetText(skill, pin!), pin: undefined } : pinnedText(skill, pin, description);
  try {
    await writeFile(path, next.skill);
    if (next.pin) settings.descriptions[key] = next.pin;
    else delete settings.descriptions[key];
    await store.save(settings);
  } catch (error) {
    await writeFile(path, skill);
    if (pin) settings.descriptions[key] = pin;
    else delete settings.descriptions[key];
    throw error;
  }
  return descriptionState(descriptionOf(next.skill), next.pin);
}

/** Puts each saved project description back into SKILL.md after its files were replaced, flagging a new upstream description for review. */
export async function restoreDescriptions(store: SettingsStore, settings: Settings, scope: string): Promise<DescriptionRestore> {
  const result: DescriptionRestore = { restored: [], failed: [] };
  if (scope === "Global") return result;
  const available = new Set((await new SkillLibrary(store).inventory(settings, scope)).filter(entry => entry.available).map(entry => entry.name));
  let learned = false;
  for (const [key, pin] of Object.entries(settings.descriptions)) {
    const name = key.slice(scope.length + 1);
    if (!key.startsWith(scope + "|") || !available.has(name)) continue;
    try {
      const folder = await projectSkillFolder(store, settings, name, scope, ["SKILL.md"], "description");
      const path = join(folder, "SKILL.md");
      const next = reconcilePin(await readFile(path, "utf8"), pin, folder);
      if (next.skill !== undefined) { await writeFile(path, next.skill); result.restored.push(name); }
      if (!isSamePin(pin, next.pin)) { settings.descriptions[key] = next.pin; learned = true; }
    } catch (error) { result.failed.push({ name, error: error instanceof Error ? error.message : "Unknown error." }); }
  }
  if (learned) await store.save(settings);
  return result;
}
