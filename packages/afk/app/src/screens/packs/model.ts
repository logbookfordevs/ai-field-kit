import type { PackState, Profile, ProfileGroup, SkillEntry } from "@/screens/packs/types";
import { shortSource, UPLOADED_SOURCE } from "@/text/format";

const LOCAL_SOURCE = "Local skill selection";
const PROJECT_PREFIX = "Project: ";

function projectOf(source: string): string | undefined {
  return source.startsWith(PROJECT_PREFIX) ? source.slice(PROJECT_PREFIX.length) : undefined;
}

export const GLOBAL = "Global";

export interface Member {
  name: string;
  /** Where the skill comes from, in words. */
  origin: string;
  /** Ready to link: downloaded, or present in the project it comes from. */
  here: boolean;
  /** The configured project whose own folder this member links to; it never downloads. */
  project?: string;
  /** Why a project member can't be found on this machine. */
  missing?: string;
}

export interface PackView {
  profile: Profile;
  members: Member[];
  hereCount: number;
  /** Members that download when the pack turns on. */
  awayCount: number;
  /** Project members whose folders are missing here; the pack can't turn on until they are back. */
  missingCount: number;
  /** Projects the pack links members from. */
  projects: string[];
  /** Scopes the pack is on in; Global is the one the switch controls. */
  scopes: string[];
  on: boolean;
  /** Why the manifest can't be exported, or null when it can. */
  exportBlock: string | null;
  /** The project whose skill folders are the members, when the pack follows one. */
  follows?: string;
  /** Project skills a following pack leaves out, with why. */
  skipped: { name: string; reason: string }[];
}

export function groupsOf(profile: Pick<Profile, "source" | "skills" | "groups">): ProfileGroup[] {
  return profile.groups ?? [{ source: profile.source, skills: profile.skills }];
}

export function originLabel(profile: Pick<Profile, "sourceNames">, source: string): string {
  if (source === LOCAL_SOURCE) return "This machine";
  const project = projectOf(source);
  if (project !== undefined) return profile.sourceNames?.[source] ?? project;
  if (source === UPLOADED_SOURCE) return "Uploaded";
  return profile.sourceNames?.[source] ?? shortSource(source);
}

function exportBlock(profile: Profile): string | null {
  const sources = groupsOf(profile).map(group => group.source);
  if (sources.includes(UPLOADED_SOURCE)) return "It includes uploaded skills, which have no repository to publish.";
  if (sources.includes(LOCAL_SOURCE)) return "It uses skills from this machine, which have no repository to publish.";
  const project = sources.map(projectOf).find(name => name !== undefined);
  if (project !== undefined) return `It links to the ${project} project's own skills, which have no repository to publish.`;
  return null;
}

export function viewPack(profile: Profile, inventory: readonly SkillEntry[], missing: readonly { name: string; reason: string }[] = [], skipped: readonly { name: string; reason: string }[] = []): PackView {
  const follows = profile.follow ? projectOf(profile.source) : undefined;
  const installed = new Set(inventory.map(entry => entry.name));
  const reasons = new Map(missing.map(item => [item.name, item.reason]));
  const members: Member[] = groupsOf(profile).flatMap(group => {
    const project = projectOf(group.source), origin = originLabel(profile, group.source);
    return group.skills.map(name => {
      if (project === undefined) return { name, origin, here: installed.has(name) };
      const reason = reasons.get(name);
      return { name, origin, here: reason === undefined, project, ...(reason !== undefined ? { missing: reason } : {}) };
    });
  });
  const hereCount = members.filter(member => member.here).length;
  const missingCount = members.filter(member => member.missing !== undefined).length;
  return {
    profile, members, hereCount, awayCount: members.length - hereCount - missingCount, missingCount,
    projects: [...new Set(members.flatMap(member => member.project ?? []))],
    scopes: profile.enabled, on: profile.enabled.includes(GLOBAL), exportBlock: exportBlock(profile),
    ...(follows !== undefined ? { follows } : {}), skipped: [...skipped],
  };
}

export function viewPacks(state: PackState): PackView[] {
  const inventory = state.inventories[GLOBAL] ?? [];
  return state.settings.profiles.map(profile => viewPack(profile, inventory, state.packMembersMissing?.[profile.id], state.packFollowSkipped?.[profile.id]));
}

export interface Candidate {
  name: string;
  description: string;
  source: string;
  here: boolean;
}

export interface FoundRepository {
  source: string;
  name: string;
  skills: { name: string; description: string }[];
}

/**
 * Skills a pack can hold: everything on this machine except tool-written skills, members it already has
 * that are not downloaded, and skills found in repositories. A name keeps its first match, so a pack never
 * holds two skills with the same name.
 */
export function candidatesFor(inventory: readonly SkillEntry[], members: readonly Member[], found: readonly FoundRepository[] = []): Candidate[] {
  const byName = new Map<string, Candidate>();
  for (const entry of inventory) {
    if (entry.tool) continue;
    byName.set(entry.name, { name: entry.name, description: entry.description, source: entry.source ?? LOCAL_SOURCE, here: true });
  }
  for (const member of members) {
    if (!byName.has(member.name)) byName.set(member.name, { name: member.name, description: "", source: "", here: false });
  }
  for (const repository of found) {
    for (const skill of repository.skills) {
      if (!byName.has(skill.name)) byName.set(skill.name, { name: skill.name, description: skill.description, source: repository.source, here: false });
    }
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** Groups for pack/save: kept members stay in their saved source, newly chosen skills go with the source they were installed from. */
export function groupsFor(existing: Profile | null, selected: ReadonlySet<string>, candidates: readonly Candidate[]): ProfileGroup[] {
  const saved = existing ? groupsOf(existing) : [];
  const groups = saved.map(group => ({ source: group.source, skills: group.skills.filter(name => selected.has(name)) }));
  const placed = new Set(groups.flatMap(group => group.skills));
  for (const candidate of candidates) {
    if (!selected.has(candidate.name) || placed.has(candidate.name)) continue;
    const group = groups.find(item => item.source === candidate.source);
    if (group) group.skills.push(candidate.name);
    else groups.push({ source: candidate.source, skills: [candidate.name] });
  }
  return groups.filter(group => group.skills.length);
}
