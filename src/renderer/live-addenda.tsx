import { useRef, useState } from 'react';
import type { AddendumTarget, Campaign, GameplayCommand } from '../shared/model';
import { Button, Field } from './ui';

type LiveAddendaProps = {
  campaign: Campaign;
  busy: boolean;
  play: (command: GameplayCommand) => Promise<Campaign | undefined>;
};

export function LiveAddenda({ campaign, busy, play }: LiveAddendaProps) {
  const [selection, setSelection] = useState('scene');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const isSaving = useRef(false);

  const { session } = campaign;
  if (!session || session.endedAt) return null;

  const prep = session.prep ?? campaign;
  const scene = prep.scenes.find(item => item.id === session.sceneId);
  const selectedRule = prep.rules.find(item => selection === `rule:${item.id}`);
  const rule = selectedRule ?? (scene ? undefined : prep.rules[0]);
  const target: AddendumTarget | undefined = rule
    ? { kind: 'rule', id: rule.id }
    : scene ? { kind: 'scene', id: scene.id } : undefined;

  if (!target) {
    return <div className="stack">
      <h2>Session addenda</h2>
      <p className="muted">Prepare a scene or rule to attach an addendum.</p>
    </div>;
  }

  const draftKey = `${session.id}:${target.kind}:${target.id}`;
  const text = drafts[draftKey] ?? '';
  const hasSteps = scene?.steps.some(step => step.trim()) ?? false;
  const entries = session.journal.filter(entry =>
    entry.kind === 'addendum' && entry.target?.kind === target.kind && entry.target.id === target.id,
  );

  return <div className="stack">
    <h2>Session addenda</h2>
    <Field label="Addendum applies to">
      <select value={rule ? `rule:${rule.id}` : 'scene'} onChange={event => setSelection(event.target.value)} disabled={busy}>
        {scene && <option value="scene">Current scene · {scene.name}</option>}
        {prep.rules.length > 0 && <optgroup label="Prepared rules">
          {prep.rules.map(item => <option key={item.id} value={`rule:${item.id}`}>{item.name}</option>)}
        </optgroup>}
      </select>
    </Field>
    <section className="card card--raised stack" aria-label="Prepared version">
      <div>
        <p className="eyebrow">{session.prep ? 'Prepared at session start' : 'Prepared version'}</p>
        <h3>{rule?.name ?? scene?.name}</h3>
      </div>
      {rule ? (
        <p className="preserve-lines">{rule.text.trim() || 'This rule has no prepared text.'}</p>
      ) : scene && (
        <>
          {scene.description.trim() && <div>
            <p className="eyebrow">GM notes</p>
            <p className="preserve-lines">{scene.description}</p>
          </div>}
          {scene.cue.trim() && <div>
            <p className="eyebrow">Read aloud</p>
            <p className="preserve-lines">{scene.cue}</p>
          </div>}
          {hasSteps && <details>
            <summary>Prepared scene steps</summary>
            <ol>
              {scene.steps.map((step, index) => <li key={index} className="preserve-lines">{step}</li>)}
            </ol>
          </details>}
          {!scene.description.trim() && !scene.cue.trim() && !hasSteps &&
            <p className="muted">This scene has no prepared notes or cues.</p>}
        </>
      )}
    </section>
    <section className="stack" aria-label="Saved addenda">
      <h3>Added during this session</h3>
      {entries.length > 0 ? (
        <ol className="journal" aria-live="polite" aria-relevant="additions">
          {entries.map(entry => <li key={entry.id}>
            <time dateTime={entry.at}>{new Date(entry.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time>
            <p className="preserve-lines">{entry.text}</p>
          </li>)}
        </ol>
      ) : <p className="muted">No addenda for this {target.kind} yet.</p>}
    </section>
    <form className="stack" onSubmit={async event => {
      event.preventDefault();
      if (busy || isSaving.current || !text.trim()) return;
      isSaving.current = true;
      try {
        if (await play({ type: 'addendum', target, text: text.trim() })) {
          setDrafts(current => {
            if (current[draftKey] !== text) return current;
            const next = { ...current };
            delete next[draftKey];
            return next;
          });
        }
      } finally {
        isSaving.current = false;
      }
    }}>
      <Field label="GM addendum" hint="Saved to the session journal alongside the prepared version.">
        <textarea required maxLength={20000} value={text} disabled={busy}
          onChange={event => setDrafts(current => ({ ...current, [draftKey]: event.target.value }))} />
      </Field>
      <div className="btn-row">
        <Button type="submit" tone="primary" disabled={busy || !text.trim()}>Save addendum</Button>
      </div>
    </form>
  </div>;
}
