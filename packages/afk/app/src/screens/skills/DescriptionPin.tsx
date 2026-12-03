import { useId, useState } from "react";
import type { DescriptionState } from "@/screens/skills/api";
import { useRun } from "@/screens/skills/useRun";
import { useToast } from "@/components/Toast";

const MAX = 1024;

export interface DescriptionPinProps {
  name: string;
  state: DescriptionState;
  /** Why the description can't be changed right now, such as an unsaved file edit. */
  blocked: string;
  onSaved: () => void;
}

/**
 * The description agents read to decide when to start a skill. The user's own is kept through updates and reinstalls
 * via `skill/description`, so shortening it never stops the rest of the skill from updating.
 */
export function DescriptionPin({ name, state, blocked, onSaved }: DescriptionPinProps) {
  const run = useRun();
  const toast = useToast();
  const headingId = useId();
  const countId = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  const pinned = state.pinned !== undefined;
  const editing = draft !== null;
  const trimmed = draft?.trim() ?? "";
  const tooLong = trimmed.length > MAX;
  const canSave = editing && trimmed.length > 0 && !tooLong && !pending;

  const save = async (input: { description: string } | { reset: true }, message: string) => {
    setPending(true);
    const result = await run("skill/description", { name, ...input }, { quiet: true });
    setPending(false);
    if (!result.ok) { setError(result.error.message); return; }
    setDraft(null);
    setError("");
    toast.show(message);
    onSaved();
  };

  const startEditing = () => {
    if (blocked) { setError(blocked); return; }
    setDraft(state.pinned ?? state.current ?? "");
  };

  const renderNotice = () => {
    if (state.drifted) return (
      <div className="note" role="note">
        <p>SKILL.md no longer has your description, probably because it was updated outside AFK.</p>
        <div className="editor-acts">
          <button type="button" disabled={pending} onClick={() => void save({ description: state.pinned! }, `Put back ${name}’s description.`)}>Put mine back</button>
          <button type="button" className="text" disabled={pending} onClick={() => void save({ reset: true }, `${name} uses its repository’s description.`)}>Keep the new one</button>
        </div>
      </div>
    );
    if (state.upstreamChanged) return (
      <div className="note" role="note">
        <p>An update changed the repository’s description. Yours was kept. The repository now says:</p>
        <blockquote className="description-upstream">{state.upstream ?? "(no description)"}</blockquote>
        <div className="editor-acts">
          <button type="button" disabled={pending} onClick={() => void save({ description: state.pinned! }, `Kept your description for ${name}.`)}>Keep mine</button>
          <button type="button" className="text" disabled={pending} onClick={() => void save({ reset: true }, `${name} uses its repository’s description.`)}>Use the repository’s</button>
        </div>
      </div>
    );
    return null;
  };

  return (
    <section className="description-pin" aria-labelledby={headingId}>
      <div className="editor-head">
        <h3 id={headingId}>Description</h3>
        <span className="meta">{pinned ? "Yours, kept through updates" : "From the skill’s author"}</span>
      </div>
      {editing ? (
        <>
          <textarea aria-labelledby={headingId} aria-describedby={countId} rows={4} value={draft} onChange={event => { setDraft(event.target.value); setError(""); }} />
          <p className={tooLong ? "field-error" : "meta"} id={countId}>{trimmed.length} / {MAX} characters. Updates replace the rest of the skill and keep this.</p>
          <div className="editor-acts">
            <button type="button" disabled={!canSave} onClick={() => void save({ description: trimmed }, `Saved your description for ${name}.`)}>{pending ? "Saving…" : "Save description"}</button>
            <button type="button" className="text" disabled={pending} onClick={() => { setDraft(null); setError(""); }}>Cancel</button>
          </div>
        </>
      ) : (
        <>
          <p className="description-text">{state.current ?? "This skill has no description."}</p>
          <div className="editor-acts">
            <button type="button" className="text" onClick={startEditing}>{pinned ? "Edit your description" : "Write your own"}</button>
            {pinned ? <button type="button" className="text" disabled={pending} onClick={() => void save({ reset: true }, `${name} uses its repository’s description.`)}>Use the repository’s</button> : null}
          </div>
        </>
      )}
      {renderNotice()}
      <p className="field-error" role="alert">{error}</p>
    </section>
  );
}
