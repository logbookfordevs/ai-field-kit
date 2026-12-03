import { readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseDocument, type Document } from "yaml";

/** The note beside a stored skill that holds the user's own description, which survives updates and reinstalls. */
export const PIN_FILE = ".afk-description.json";

export const MAX_DESCRIPTION = 1024;

export interface DescriptionPin {
  description: string;
  /** The repository's description the last time AFK saw it; null when it had none. */
  upstream: string | null;
  /** Set when an update brought a different upstream description than the one the user last saw. */
  upstreamChanged?: true;
}

function frontmatter(skill: string): { document: Document; body: string } | undefined {
  const match = /^(---\r?\n)([\s\S]*?)(\r?\n---(?:\r?\n|$))/.exec(skill);
  if (!match) return undefined;
  const document = parseDocument(match[2]!);
  if (document.errors.length) return undefined;
  return { document, body: skill.slice(match[0].length) };
}

export function descriptionOf(skill: string): string | null {
  const value = frontmatter(skill)?.document.get("description");
  return typeof value === "string" ? value : null;
}

/** The skill text with only its description replaced (or removed for null); undefined when the frontmatter can't be parsed. */
export function withDescription(skill: string, description: string | null): string | undefined {
  const parsed = frontmatter(skill);
  if (!parsed) return undefined;
  if (description === null) parsed.document.delete("description");
  else parsed.document.set("description", description);
  return `---\n${parsed.document.toString({ lineWidth: 0 })}---\n${parsed.body}`;
}

export function checkDescription(description: unknown): string {
  if (typeof description !== "string" || !description.trim()) throw new Error("Write a description, or reset to the repository's.");
  const trimmed = description.trim();
  if (trimmed.length > MAX_DESCRIPTION) throw new Error(`Keep the description within ${MAX_DESCRIPTION} characters; agents cut longer ones.`);
  return trimmed;
}

export async function readPin(folder: string): Promise<DescriptionPin | undefined> {
  let note: Record<string, unknown>;
  try { note = JSON.parse(await readFile(join(folder, PIN_FILE), "utf8")) as Record<string, unknown>; }
  catch { return undefined; }
  if (typeof note.description !== "string" || !note.description) return undefined;
  const upstream = typeof note.upstream === "string" ? note.upstream : null;
  return { description: note.description, upstream, ...(note.upstreamChanged === true ? { upstreamChanged: true as const } : {}) };
}

export async function writePin(folder: string, pin: DescriptionPin): Promise<void> {
  await writeFile(join(folder, PIN_FILE), `${JSON.stringify(pin, null, 2)}\n`);
}

export async function removePin(folder: string): Promise<void> {
  await rm(join(folder, PIN_FILE), { force: true });
}

/**
 * Puts the user's description into a copy that may hold the repository's files, such as an update or a reinstall.
 * A description that is neither the user's nor the last upstream one is a new upstream description, kept and flagged for review.
 * Files already matching are left byte for byte, so an unchanged skill still compares equal.
 */
export async function applyPin(folder: string, pin: DescriptionPin): Promise<void> {
  const path = join(folder, "SKILL.md");
  const skill = await readFile(path, "utf8");
  const current = descriptionOf(skill);
  let next = pin;
  if (current !== pin.description && current !== pin.upstream) next = { description: pin.description, upstream: current, upstreamChanged: true };
  if (current !== pin.description) {
    const pinned = withDescription(skill, pin.description);
    if (pinned === undefined) throw new Error(`${folder} has SKILL.md frontmatter AFK can't read, so your description wasn't put back.`);
    await writeFile(path, pinned);
  }
  if (!isSamePin(await readPin(folder), next)) await writePin(folder, next);
}

function isSamePin(first: DescriptionPin | undefined, second: DescriptionPin): boolean {
  return first !== undefined && first.description === second.description && first.upstream === second.upstream && first.upstreamChanged === second.upstreamChanged;
}

/** SKILL.md text as the repository would have it, so a pinned copy and a fresh install of the same files compare equal. */
export function comparableSkill(skill: string, pin: DescriptionPin | undefined): string {
  if (!pin) return skill;
  const current = descriptionOf(skill);
  if (current !== pin.description && current !== pin.upstream) return skill;
  return withDescription(skill, pin.upstream) ?? skill;
}
