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

/** The description agents read, and whether it is the user's own, kept through updates. */
export interface DescriptionState {
  current: string | null;
  /** The user's own description; absent while the skill uses the repository's. */
  pinned?: string;
  /** The repository's description, when the user pinned their own. */
  upstream?: string | null;
  /** An update brought a new upstream description since the user last saved theirs. */
  upstreamChanged?: boolean;
  /** SKILL.md no longer carries the pinned description, for example after an update outside AFK. */
  drifted?: boolean;
}

export function descriptionState(current: string | null, pin: DescriptionPin | undefined): DescriptionState {
  if (!pin) return { current };
  return { current, pinned: pin.description, upstream: pin.upstream, ...(pin.upstreamChanged ? { upstreamChanged: true } : {}), ...(current !== pin.description ? { drifted: true } : {}) };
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

const UNREADABLE = "SKILL.md must start with valid YAML frontmatter between --- lines.";

/** SKILL.md with the user's description, and the pin to keep: upstream is what the file says, unless it already carries the user's last description. */
export function pinnedText(skill: string, previous: DescriptionPin | undefined, description: string): { skill: string; pin: DescriptionPin } {
  const current = descriptionOf(skill);
  const upstream = previous && current === previous.description ? previous.upstream : current;
  const pinned = withDescription(skill, description);
  if (pinned === undefined) throw new Error(UNREADABLE);
  return { skill: pinned, pin: { description, upstream } };
}

/** SKILL.md with the repository's description back, unless something other than the user's description replaced it since. */
export function resetText(skill: string, pin: DescriptionPin): string {
  const current = descriptionOf(skill);
  const restored = withDescription(skill, current === pin.description ? pin.upstream : current);
  if (restored === undefined) throw new Error(UNREADABLE);
  return restored;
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
 * The user's description put into SKILL.md text that may hold the repository's, and the pin updated with what that text says about upstream.
 * A description that is neither the user's nor the last upstream one is a new upstream description, kept and flagged for review.
 * `skill` is undefined when the text already carries the user's description, so an unchanged skill still compares equal byte for byte.
 */
export function reconcilePin(skill: string, pin: DescriptionPin, folder: string): { skill?: string; pin: DescriptionPin } {
  const current = descriptionOf(skill);
  const next = current !== pin.description && current !== pin.upstream ? { description: pin.description, upstream: current, upstreamChanged: true as const } : pin;
  if (current === pin.description) return { pin: next };
  const pinned = withDescription(skill, pin.description);
  if (pinned === undefined) throw new Error(`${folder} has SKILL.md frontmatter AFK can't read, so your description wasn't put back.`);
  return { skill: pinned, pin: next };
}

/** Puts the user's description into a stored copy, such as an update or a reinstall, keeping the pin beside it. */
export async function applyPin(folder: string, pin: DescriptionPin): Promise<void> {
  const next = await applyPinText(folder, pin);
  if (!isSamePin(await readPin(folder), next)) await writePin(folder, next);
}

/** Puts the user's description into SKILL.md only, for a project copy whose pin AFK keeps outside the project; returns the pin to keep. */
export async function applyPinText(folder: string, pin: DescriptionPin): Promise<DescriptionPin> {
  const path = join(folder, "SKILL.md");
  const result = reconcilePin(await readFile(path, "utf8"), pin, folder);
  if (result.skill !== undefined) await writeFile(path, result.skill);
  return result.pin;
}

export function isSamePin(first: DescriptionPin | undefined, second: DescriptionPin): boolean {
  return first !== undefined && first.description === second.description && first.upstream === second.upstream && first.upstreamChanged === second.upstreamChanged;
}

/** SKILL.md text as the repository would have it, so a pinned copy and a fresh install of the same files compare equal. */
export function comparableSkill(skill: string, pin: DescriptionPin | undefined): string {
  if (!pin) return skill;
  const current = descriptionOf(skill);
  if (current !== pin.description && current !== pin.upstream) return skill;
  return withDescription(skill, pin.upstream) ?? skill;
}

export function isPin(value: unknown): value is DescriptionPin {
  const pin = value as Partial<DescriptionPin> | null;
  return Boolean(pin) && typeof pin === "object" && typeof pin!.description === "string" && pin!.description.trim().length > 0 && pin!.description.length <= MAX_DESCRIPTION
    && (pin!.upstream === null || typeof pin!.upstream === "string") && (pin!.upstreamChanged === undefined || pin!.upstreamChanged === true)
    && Object.keys(pin!).every(key => ["description", "upstream", "upstreamChanged"].includes(key));
}
