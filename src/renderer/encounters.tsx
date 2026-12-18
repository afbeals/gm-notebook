import { getOptionalRouteChoices } from '../shared/scene-order';
import { useState } from 'react';

import type { Campaign, Character, EncounterPlan, EncounterProgress, GameplayCommand, Scene, Session } from '../shared/model';
import { Button, Field } from './ui';
import './encounters.css';

type Play = (command: GameplayCommand) => Promise<Campaign | undefined>;
type Phase = EncounterPlan['phases'][number];
type Track = EncounterPlan['tracks'][number];

const emptyPlan: EncounterPlan = { phases: [], tracks: [], trackTurnOrder: false };

function own<T>(record: Record<string, T> | undefined, key: string): T | undefined {
  return record && Object.hasOwn(record, key) ? record[key] : undefined;
}

function move<T>(items: T[], index: number, offset: number): T[] {
  const next = [...items];
  [next[index], next[index + offset]] = [next[index + offset], next[index]];
  return next;
}

export function RouteSettings({ optional, onChange }: { optional?: boolean; onChange: (optional: boolean) => void }) {
  return <label className="route-setting">
    <input type="checkbox" checked={Boolean(optional)} onChange={event => onChange(event.target.checked)} />
    <span><strong>Optional route scene</strong><small className="muted">Next Scene skips it. A prepared choice can still lead here.</small></span>
  </label>;
}

export function EncounterEditor({ value, onChange }: { value?: EncounterPlan; onChange: (value?: EncounterPlan) => void }) {
  if (!value) return <div className="btn-row">
    <Button onClick={() => onChange({ ...emptyPlan })}>Add encounter tools</Button>
  </div>;

  function updatePhase(id: string, update: (phase: Phase) => Phase) {
    if (value) onChange({ ...value, phases: value.phases.map(phase => phase.id === id ? update(phase) : phase) });
  }

  function updateTrack(id: string, update: (track: Track) => Track) {
    if (value) onChange({ ...value, tracks: value.tracks.map(track => track.id === id ? update(track) : track) });
  }

  return <section className="card card--raised stack" aria-label="Encounter tools setup">
    <div className="stack encounter-head">
      <div className="row row--wrap row--spread"><h3>Encounter tools</h3><Button tone="danger" onClick={() => onChange(undefined)}>Remove tools</Button></div>
      <p className="muted">Add phases, progress tracks, or a persistent turn order for this scene.</p>
    </div>
    <details open={value.phases.length > 0} className="editor-item">
      <summary>Phases <span className="tag">{value.phases.length}</span></summary>
      <div className="editor-item-body">
        {value.phases.map((phase, index) => <div className="stack live-step" key={phase.id}>
          <Field label={`Phase ${index + 1} name`}>
            <input required maxLength={120} value={phase.name} onChange={event => updatePhase(phase.id, current => ({ ...current, name: event.target.value }))} />
          </Field>
          <Field label="GM notes">
            <textarea value={phase.notes} onChange={event => updatePhase(phase.id, current => ({ ...current, notes: event.target.value }))} />
          </Field>
          <div className="btn-row">
            <Button disabled={index === 0} aria-label={`Move ${phase.name} earlier`}
              onClick={() => onChange({ ...value, phases: move(value.phases, index, -1) })}>Move earlier</Button>
            <Button disabled={index >= value.phases.length - 1} aria-label={`Move ${phase.name} later`}
              onClick={() => onChange({ ...value, phases: move(value.phases, index, 1) })}>Move later</Button>
            <Button tone="danger" aria-label={`Remove phase ${phase.name}`}
              onClick={() => onChange({ ...value, phases: value.phases.filter(({ id }) => id !== phase.id) })}>Remove phase</Button>
          </div>
        </div>)}
        <div className="btn-row"><Button onClick={() => onChange({
          ...value, phases: [...value.phases, { id: crypto.randomUUID(), name: `Phase ${value.phases.length + 1}`, notes: '' }],
        })}>Add phase</Button></div>
      </div>
    </details>
    <details open={value.tracks.length > 0} className="editor-item">
      <summary>Progress tracks <span className="tag">{value.tracks.length}</span></summary>
      <div className="editor-item-body">
        {value.tracks.map((track, index) => <div className="stack live-step" key={track.id}>
          <div className="grid grid--2">
            <Field label={`Track ${index + 1} label`}>
              <input required maxLength={120} value={track.name} onChange={event => updateTrack(track.id, current => ({ ...current, name: event.target.value }))} />
            </Field>
            <Field label="Target">
              <input required type="number" min={1} max={Number.MAX_SAFE_INTEGER} step={1} value={Number.isFinite(track.target) ? track.target : ''}
                onChange={event => updateTrack(track.id, current => ({ ...current, target: event.target.valueAsNumber }))} />
            </Field>
          </div>
          <div className="btn-row"><Button tone="danger" aria-label={`Remove track ${track.name}`}
            onClick={() => onChange({ ...value, tracks: value.tracks.filter(({ id }) => id !== track.id) })}>Remove track</Button></div>
        </div>)}
        <div className="btn-row"><Button onClick={() => onChange({
          ...value, tracks: [...value.tracks, { id: crypto.randomUUID(), name: `Track ${value.tracks.length + 1}`, target: 4 }],
        })}>Add track</Button></div>
      </div>
    </details>
    <label className="route-setting">
      <input type="checkbox" checked={value.trackTurnOrder} onChange={event => onChange({ ...value, trackTurnOrder: event.target.checked })} />
      <span><strong>Track turn order</strong><small className="muted">Record the lineup by hand and advance each turn during play.</small></span>
    </label>
  </section>;
}

export function EncounterPanel({ scene, session, characters, play, busy, onCapture }: {
  scene: Scene;
  session: Session;
  characters: Character[];
  play: Play;
  busy: boolean;
  onCapture?: () => void;
}) {
  const plan = scene.encounter;
  const progress = own(session.encounters, scene.id);
  const activePhase = plan?.phases.find(({ id }) => id === progress?.phaseId) ?? plan?.phases[0];
  const activeIndex = activePhase ? plan?.phases.indexOf(activePhase) ?? -1 : -1;
  const nextPhase = plan?.phases[activeIndex + 1];

  return <div className="stack encounter-panel">
    <div>
      <h2>Encounter</h2>
      <p className="muted">{scene.name}</p>
    </div>
    {(!plan || (!plan.phases.length && !plan.tracks.length && !plan.trackTurnOrder)) &&
      <p className="muted">Add phases, progress tracks, or an order in Adventure setup.</p>}
    {activePhase && plan && <section className="card card--raised stack" aria-label="Encounter phases">
      <div className="row row--wrap row--spread">
        <h3>{activePhase.name}</h3>
        <span className="tag tag--active">Phase {activeIndex + 1} of {plan.phases.length}</span>
      </div>
      {activePhase.notes && <p className="preserve-lines">{activePhase.notes}</p>}
      <div className="btn-row">
        {nextPhase && <Button tone="primary" disabled={busy}
          onClick={() => void play({ type: 'encounter', action: 'phase', phaseId: nextPhase.id })}>Next phase · {nextPhase.name}</Button>}
        <details className="encounter-phase-list">
          <summary>View phases</summary>
          <ul className="encounter-rows">
            {plan.phases.map(phase => <li key={phase.id} className="row row--wrap row--spread">
              <span>{phase.name}</span>
              {phase.id === activePhase.id ? <span className="tag tag--active">Current</span>
                : <Button disabled={busy} aria-label={`Activate phase ${phase.name}`}
                  onClick={() => void play({ type: 'encounter', action: 'phase', phaseId: phase.id })}>Activate</Button>}
            </li>)}
          </ul>
        </details>
      </div>
    </section>}
    {plan && plan.tracks.length > 0 && <section className="card stack" aria-label="Progress tracks">
      <h3>Progress tracks</h3>
      {plan.tracks.map(track => <ProgressTrack key={`${scene.id}:${track.id}`} track={track}
        value={own(progress?.values, track.id) ?? 0} busy={busy}
        save={value => play({ type: 'encounter', action: 'track', trackId: track.id, value })} />)}
    </section>}
    {plan?.trackTurnOrder
      ? <TurnOrder key={scene.id} characters={characters} progress={progress} play={play} busy={busy} />
      : onCapture && <section className="card stack" aria-label="One-off order">
        <div><h3>One-off order</h3><p className="muted">Record the result of a table roll in the journal.</p></div>
        <div className="btn-row"><Button onClick={onCapture}>Capture a note</Button></div>
      </section>}
  </div>;
}

function ProgressTrack({ track, value, save, busy }: {
  track: Track;
  value: number;
  save: (value: number) => Promise<Campaign | undefined>;
  busy: boolean;
}) {
  const [draft, setDraft] = useState<string>();
  const entered = Number(draft);
  const valid = draft !== undefined && draft.trim() !== '' && Number.isSafeInteger(entered) && entered >= 0;

  async function commit(next: number) {
    if (await save(next)) setDraft(undefined);
  }

  return <div className="stack encounter-track">
    <div className="row row--spread row--wrap">
      <strong>{track.name}</strong>
      <span className={`tag ${value >= track.target ? 'tag--active' : ''}`} aria-live="polite">
        {value} / {track.target}{value >= track.target ? ' · Target reached' : ''}
      </span>
    </div>
    <progress value={Math.min(value, track.target)} max={track.target} aria-label={track.name} />
    <div className="btn-row">
      <Button disabled={busy || value <= 0} aria-label={`Decrease ${track.name} by one`} onClick={() => void commit(value - 1)}>−1</Button>
      <Button disabled={busy || !Number.isSafeInteger(value + 1)} aria-label={`Increase ${track.name} by one`} onClick={() => void commit(value + 1)}>+1</Button>
      {draft === undefined && <Button disabled={busy} onClick={() => setDraft(String(value))}>Set value</Button>}
    </div>
    {draft !== undefined && <div className="stack">
      <Field label={`Set ${track.name}`}><input autoFocus type="number" min={0} step={1}
        max={Number.MAX_SAFE_INTEGER} value={draft} onChange={event => setDraft(event.target.value)} /></Field>
      <div className="btn-row">
        <Button tone="primary" disabled={busy || !valid || entered === value} onClick={() => void commit(entered)}>Save value</Button>
        <Button disabled={busy} onClick={() => setDraft(undefined)}>Cancel</Button>
      </div>
    </div>}
  </div>;
}

function TurnOrder({ characters, progress, play, busy }: {
  characters: Character[];
  progress?: EncounterProgress;
  play: Play;
  busy: boolean;
}) {
  const order = progress?.turnOrder ?? [];
  const currentIndex = progress?.turnIndex ?? 0;
  const [draft, setDraft] = useState<string[]>();
  const [participantId, setParticipantId] = useState('');
  const name = (id: string) => characters.find(character => character.id === id)?.name ?? 'Missing character';
  const available = characters.filter(({ id }) => !draft?.includes(id));
  const canSave = draft && (draft.length !== order.length || draft.some((id, index) => id !== order[index]));
  const canClear = draft && draft.length === 0 && order.length > 0;

  return <section className="card stack" aria-label="Turn order">
    <div className="row row--wrap row--spread">
      <h3>Turn order</h3>
      {draft === undefined && <Button disabled={busy || !characters.length} onClick={() => setDraft([...order])}>{order.length ? 'Edit order' : 'Set order'}</Button>}
    </div>
    {draft ? <>
      {draft.length > 0 && <ol className="encounter-rows encounter-order">
        {draft.map((id, index) => <li key={id} className="row row--wrap row--spread">
          <span>{index + 1}. {name(id)}</span>
          <div className="btn-row">
            <Button disabled={busy || index === 0} aria-label={`Move ${name(id)} earlier`} onClick={() => setDraft(move(draft, index, -1))}>↑</Button>
            <Button disabled={busy || index === draft.length - 1} aria-label={`Move ${name(id)} later`} onClick={() => setDraft(move(draft, index, 1))}>↓</Button>
            <Button disabled={busy} aria-label={`Remove ${name(id)} from turn order`} onClick={() => setDraft(draft.filter(item => item !== id))}>Remove</Button>
          </div>
        </li>)}
      </ol>}
      {available.length > 0 && <>
        <Field label="Participant">
          <select value={participantId} onChange={event => setParticipantId(event.target.value)}>
            <option value="">Choose participant</option>
            {available.map(character => <option key={character.id} value={character.id}>{character.name}</option>)}
          </select>
        </Field>
        <div className="btn-row"><Button disabled={busy || !participantId} onClick={() => {
          if (!available.some(({ id }) => id === participantId)) return;
          setDraft([...draft, participantId]);
          setParticipantId('');
        }}>Add to order</Button></div>
      </>}
      <div className="btn-row">
        <Button tone="primary" disabled={busy || !canSave} onClick={async () => {
          if (await play({ type: 'encounter', action: 'saveOrder', participantIds: draft })) {
            setDraft(undefined);
            setParticipantId('');
          }
        }}>{canClear ? 'Clear turn order' : 'Save turn order'}</Button>
        <Button disabled={busy} onClick={() => { setDraft(undefined); setParticipantId(''); }}>Cancel</Button>
      </div>
    </> : order.length ? <>
      <ol className="encounter-rows encounter-order">
        {order.map((id, index) => <li key={id} className="row row--wrap row--spread" aria-current={index === currentIndex ? 'true' : undefined}>
          <span>{index + 1}. {name(id)}</span>{index === currentIndex && <span className="tag tag--active">Acting</span>}
        </li>)}
      </ol>
      {order.length > 1 && <div className="btn-row">
        <Button tone="primary" disabled={busy} onClick={() => void play({ type: 'encounter', action: 'advanceOrder' })}>Next turn</Button>
        <small className="muted">Up next: {name(order[(currentIndex + 1) % order.length])}</small>
      </div>}
    </> : <p className="muted">{characters.length ? 'Add participants in the order they should act.' : 'Prepare characters to build an order.'}</p>}
  </section>;
}

export function RouteProgress({ scenes, session, play, busy }: {
  scenes: Scene[];
  session: Session;
  play: Play;
  busy: boolean;
}) {
  const routes = scenes.filter(scene => scene.optional);
  const sceneIndex = scenes.findIndex(item => item.id === session.sceneId);
  const scene = scenes[sceneIndex];
  const nearbyChoices = getOptionalRouteChoices(scenes, sceneIndex, session.choiceIds);
  const activeGroup = session.groups?.find(item => item.id === session.activeGroupId);
  const fallback = session.groups?.length
    ? session.groups.map(group => ({ name: group.name, sceneIds: [...Object.keys(group.revealed ?? {}), group.sceneId] }))
    : [{ name: 'Party', sceneIds: [...Object.keys(session.revealed ?? {}), session.sceneId] }];
  const visits = session.routeVisits ? Object.values(session.routeVisits) : fallback;
  const [destination, setDestination] = useState('');
  const [confirm, setConfirm] = useState(false);
  const convergence = scenes.find(item => item.id === destination);

  return <div className="stack encounter-panel">
    <div><h2>Route progress</h2><p className="muted">Spotlight: {activeGroup?.name ?? 'Party'}</p></div>
    {routes.length ? <ol className="encounter-rows encounter-routes">
      {routes.map(route => {
        const here = route.id === session.sceneId;
        const visitors = visits.filter(item => item.sceneIds.includes(route.id)).map(item => item.name);
        const nearbyChoice = nearbyChoices.find(item => item.targetSceneId === route.id);
        const choice = nearbyChoice ?? scene?.choices?.find(item => item.targetSceneId === route.id
          && (!item.requiresChoiceId || session.choiceIds?.includes(item.requiresChoiceId)));
        return <li key={route.id} className="card stack">
          <div className="row row--wrap row--spread">
            <h3>{route.name}</h3>
            <span className={`tag ${here || visitors.length ? 'tag--active' : ''}`}>{here ? 'Here now' : visitors.length ? 'Visited' : 'Unvisited'}</span>
          </div>
          {visitors.length > 0 && <p className="muted">Visited by {visitors.join(', ')}</p>}
          {!here && choice && <div className="btn-row">
            <Button disabled={busy} aria-label={`Follow route to ${route.name}`}
              title={choice.label} onClick={() => void play(nearbyChoice
                ? { type: 'followRoute', choiceId: choice.id }
                : { type: 'choose', choiceId: choice.id, goToTarget: true })}>Follow route</Button>
          </div>}
        </li>;
      })}
    </ol> : <p className="muted">Mark a scene as an optional route in Adventure setup to track visits here.</p>}
    {session.groups && session.groups.length > 1 && <section className="card stack" aria-label="Bring groups together">
      <div>
        <h3>Bring groups together</h3>
        <ul className="encounter-rows muted">
          {session.groups.map(group => <li key={group.id}>{group.name} · {scenes.find(item => item.id === group.sceneId)?.name ?? 'Unknown scene'}</li>)}
        </ul>
      </div>
      <Field label="Meet at">
        <select value={destination} disabled={busy} onChange={event => { setDestination(event.target.value); setConfirm(false); }}>
          <option value="">Choose a scene</option>
          {scenes.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </Field>
      {confirm && convergence && <p>Bring all {session.groups.length} groups together in {convergence.name}?</p>}
      <div className="btn-row">
        {confirm && <Button disabled={busy} onClick={() => setConfirm(false)}>Cancel</Button>}
        <Button tone="primary" disabled={busy || !convergence} onClick={async () => {
          if (!convergence) return;
          if (!confirm) { setConfirm(true); return; }
          if (await play({ type: 'converge', sceneId: convergence.id })) {
            setConfirm(false);
            setDestination('');
          }
        }}>{confirm ? 'Confirm reunion' : 'Preview reunion'}</Button>
      </div>
    </section>}
  </div>;
}
