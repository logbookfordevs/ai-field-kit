import { useId, useState } from "react";
import { Icon } from "@/components/Icon";
import { Menu, MenuItem, MenuSeparator } from "@/components/Menu";
import { Progress } from "@/components/Progress";
import { Switch } from "@/components/Switch";
import type { PackView } from "@/screens/packs/model";
import { plural } from "@/text/format";
import type { InstallProgress } from "@/screens/packs/types";

export interface PackItemProps {
  pack: PackView;
  /** This pack is being turned on or off. */
  switching: boolean;
  /** Some pack is being switched; only one can run at a time. */
  locked: boolean;
  progress: InstallProgress | null;
  notice: string | null;
  onToggle: (enabled: boolean) => void;
  onCancel: () => void;
  onEdit: () => void;
  onExport: () => void;
  onRemove: () => void;
}

function joined(names: readonly string[]): string {
  return names.join(" and ");
}

/** Where a pack's members are: linked from a project, already on this machine, or still to download. */
function availability({ members, projects }: PackView): string {
  const fromProjects = members.filter(member => member.project !== undefined).length;
  const onMachine = members.filter(member => member.project === undefined && member.here).length;
  const parts = [
    ...(fromProjects ? [`${fromProjects === members.length ? "all" : fromProjects} from ${joined(projects)}`] : []),
    ...(onMachine ? [`${onMachine} on this machine`] : []),
  ];
  return parts.length ? parts.join(" · ") : "none downloaded yet";
}

function memberNote(member: PackView["members"][number]): string {
  if (member.missing !== undefined) return "missing on this machine";
  return member.here ? "" : "not downloaded yet";
}

export function PackItem({ pack, switching, locked, progress, notice, onToggle, onCancel, onEdit, onExport, onRemove }: PackItemProps) {
  const { profile, members, hereCount, awayCount, missingCount, projects, on } = pack;
  const blockedByMissing = !on && missingCount > 0;
  const linksProjects = projects.length > 0;
  const offSummary = blockedByMissing
    ? `Off. ${plural(missingCount, "skill")} from ${joined(projects)} ${missingCount === 1 ? "is" : "are"} missing on this machine, so it can't turn on yet.`
    : `Off. Turning it on links ${plural(hereCount, "skill")}${awayCount ? ` and downloads ${awayCount}` : ""}.`;
  const onSummary = missingCount
    ? `On for every agent, but ${plural(missingCount, "skill")} from ${joined(projects)} ${missingCount === 1 ? "is" : "are"} missing on this machine, so agents can't load ${missingCount === 1 ? "it" : "them"}.`
    : `On for every agent. ${plural(members.length, "skill")} linked.`;
  const showsDownload = switching && awayCount > 0 && !on;
  const [showMembers, setShowMembers] = useState(false);
  const membersId = useId();
  const progressLabel = progress ? `${progress.phase} · ${progress.completed} of ${plural(progress.total, "source")}` : "Starting the download…";

  return (
    <li className="pack" aria-labelledby={`pack-${profile.id}`}>
      <div className="pack-main">
        <div className="pack-title">
          <h2 id={`pack-${profile.id}`}>{profile.name}</h2>
          <Menu label={`More for ${profile.name}`}>
            <MenuItem onSelect={onExport} {...(pack.exportBlock ? { disabledReason: pack.exportBlock } : {})}>Export manifest</MenuItem>
            <MenuSeparator />
            <MenuItem danger onSelect={onRemove} {...(profile.enabled.length ? { disabledReason: "Turn it off first." } : {})}>Remove pack…</MenuItem>
          </Menu>
        </div>
        {profile.description ? <p className="sub">{profile.description}</p> : null}
        <p className="meta">{plural(members.length, "skill")} · {availability(pack)}</p>
        {pack.follows !== undefined ? <p className="meta">Follows {pack.follows}: skills added to or removed from the project join or leave this pack.</p> : null}
        <div className="pack-links">
        <button type="button" className="text members-toggle" aria-expanded={showMembers} aria-controls={membersId} onClick={() => setShowMembers(shown => !shown)}>
          <Icon name="chev" size="sm" className="chev" />
          {showMembers ? "Hide members" : "Show members"}
        </button>
        {pack.follows === undefined ? <button type="button" className="text" onClick={onEdit}>Edit members</button> : null}
        </div>
        {showMembers ? (
          <div id={membersId} className="members">
            <ul className="member-list" aria-label={`Members of ${profile.name}`}>
              {members.map(member => (
                <li key={member.name} className={member.here ? undefined : "away"}>
                  <span className="sname">{member.name}</span>
                  <span className="meta">{member.origin}</span>
                  <span className="meta away-note" title={member.missing}>{memberNote(member)}</span>
                </li>
              ))}
            </ul>
            {awayCount ? <p className="legend">Not downloaded yet: they download when the pack turns on.</p> : null}
            {pack.skipped.length ? <p className="legend">Left out: {pack.skipped.map(item => item.name).join(", ")}. {pack.skipped[0]!.reason}</p> : null}
            {linksProjects ? <p className="legend">Skills from {joined(projects)} stay in that project. The pack links to its folders, so nothing downloads or copies, and you update or change them from the project.</p> : null}
          </div>
        ) : null}
      </div>
      <div className="pack-side">
        <Switch label={profile.name} checked={on} disabled={locked || blockedByMissing} onChange={onToggle} />
        {showsDownload ? (
          <div role="status" className="pack-progress">
            <Progress label={progressLabel} {...(progress ? { value: progress.completed, max: progress.total } : {})} />
            <button type="button" onClick={onCancel}>Cancel download</button>
          </div>
        ) : (
          <p className="meta">{on ? onSummary : offSummary}</p>
        )}
        {notice ? <p className="field-error" role="alert">{notice}</p> : null}
      </div>
    </li>
  );
}
