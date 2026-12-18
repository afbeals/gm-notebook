import { useEffect, useState, type FormEvent } from 'react';

import type {
  Campaign,
  Character,
  GameplayCommand,
  PhaseTimerSettings,
  ResourceDefinition,
  Session,
} from '../shared/model';
import { Button, Field } from './ui';

interface LiveToolsProps {
  campaign: Campaign;
  session: Session;
  play: (command: GameplayCommand) => Promise<Campaign | undefined>;
  busy: boolean;
}

type SessionToolProps = Omit<LiveToolsProps, 'campaign'>;

function elapsedLabel(milliseconds: number): string {
  const totalSeconds = Math.floor(Math.max(0, milliseconds) / 1_000);
  const hours = Math.floor(totalSeconds / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds].map((part) => String(part).padStart(2, '0')).join(':');
}

function PhaseTimer({ session, play, busy }: SessionToolProps) {
  const clock = session.sceneClock;
  const [now, setNow] = useState(Date.now);
  const [countdown, setCountdown] = useState(clock?.durationMs !== undefined);
  const [seconds, setSeconds] = useState(String((clock?.durationMs ?? 300_000) / 1_000));

  useEffect(() => {
    if (!clock?.runningSince) return;
    const interval = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(interval);
  }, [clock?.runningSince]);

  const since = clock?.runningSince;
  const elapsed = (clock?.accruedMs ?? 0) + (since ? Math.max(0, now - Date.parse(since)) : 0);
  const remaining = clock?.durationMs === undefined ? undefined : clock.durationMs - elapsed;
  const configuredMs = Number(seconds) * 1_000;
  const validDuration =
    !countdown ||
    (Number.isSafeInteger(configuredMs) && configuredMs >= 1_000 && configuredMs <= 86_400_000);
  const durationMs = countdown ? configuredMs : null;

  return (
    <section className="card stack">
      <div className="row row--spread row--wrap">
        <h3>Phase timer</h3>
        <span className="tag">{since ? 'Running' : 'Paused'}</span>
      </div>
      <strong className="inline-text">
        {elapsedLabel(remaining === undefined ? elapsed : remaining + 999)}
      </strong>
      {remaining !== undefined && remaining <= 0 && (
        <p role="status">Time’s up. The scene is still open.</p>
      )}
      <div className="grid grid--2">
        <Field label="Timer mode">
          <select
            value={countdown ? 'countdown' : 'elapsed'}
            onChange={(event) => setCountdown(event.currentTarget.value === 'countdown')}
            disabled={busy}
          >
            <option value="elapsed">Elapsed</option>
            <option value="countdown">Countdown</option>
          </select>
        </Field>
        {countdown && (
          <Field label="Duration in seconds">
            <input
              type="number"
              min="1"
              max="86400"
              value={seconds}
              onChange={(event) => setSeconds(event.currentTarget.value)}
              disabled={busy}
            />
          </Field>
        )}
      </div>
      <div className="btn-row">
        {since ? (
          <Button disabled={busy} onClick={() => void play({ type: 'phaseTimer', action: 'pause' })}>
            Pause
          </Button>
        ) : (
          <Button
            tone="primary"
            disabled={busy || !validDuration}
            onClick={() => void play({ type: 'phaseTimer', action: 'start', durationMs })}
          >
            {elapsed > 0 ? 'Resume' : 'Start'}
          </Button>
        )}
        <Button
          tone="ghost"
          disabled={busy || !validDuration}
          onClick={() => void play({ type: 'phaseTimer', action: 'reset', durationMs })}
        >
          Reset
        </Button>
      </div>
    </section>
  );
}

function GroupTools({
  session,
  characters,
  play,
  busy,
}: SessionToolProps & { characters: Character[] }) {
  const groups = session.groups ?? [];
  const activeGroup = groups.find(({ id }) => id === session.activeGroupId);
  const [name, setName] = useState('');
  const [members, setMembers] = useState<string[]>([]);
  const [reminder, setReminder] = useState(activeGroup?.reminder ?? '');
  const activeCharacters = characters.filter(({ id, kind }) =>
    activeGroup ? activeGroup.characterIds.includes(id) : kind === 'player',
  );
  const selected = members.filter((id) => activeCharacters.some((character) => character.id === id));
  const canSplit =
    name.trim().length > 0 && selected.length > 0 && selected.length < activeCharacters.length;

  async function split(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSplit || busy) return;
    if (await play({ type: 'splitGroup', name, characterIds: selected })) {
      setName('');
      setMembers([]);
    }
  }

  return (
    <section className="card stack">
      <div className="row row--spread row--wrap">
        <h3>Party groups</h3>
        <span className="tag">{activeGroup?.name ?? 'Party'} has the spotlight</span>
      </div>
      <p className="muted">
        {activeCharacters.map(({ name }) => name).join(', ') || 'No player characters in this group.'}
      </p>
      {groups
        .filter(({ id }) => id !== session.activeGroupId)
        .map((group) => {
          const roster = characters.filter(({ id }) => group.characterIds.includes(id));
          return (
            <div className="stack" key={group.id}>
              <strong>{group.name}</strong>
              <span className="muted">{roster.map(({ name }) => name).join(', ')}</span>
              {group.reminder && <p className="preserve-lines">{group.reminder}</p>}
              <div className="btn-row">
                <Button
                  disabled={busy}
                  onClick={() => void play({ type: 'switchGroup', groupId: group.id })}
                >
                  Switch to {group.name}
                </Button>
                <Button
                  tone="ghost"
                  disabled={busy}
                  onClick={() => void play({ type: 'mergeGroup', groupId: group.id })}
                >
                  Reunite with {group.name}
                </Button>
              </div>
            </div>
          );
        })}
      {activeGroup && (
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            void play({ type: 'groupReminder', groupId: activeGroup.id, text: reminder });
          }}
        >
          <Field label="Reminder for this group">
            <textarea
              rows={2}
              value={reminder}
              onChange={(event) => setReminder(event.currentTarget.value)}
              disabled={busy}
            />
          </Field>
          <div className="btn-row">
            <Button type="submit" disabled={busy || reminder.trim() === (activeGroup.reminder ?? '')}>
              Save reminder
            </Button>
          </div>
        </form>
      )}
      {activeCharacters.length > 1 && (
        <details>
          <summary>Split the party</summary>
          <form className="stack" onSubmit={(event) => void split(event)}>
            <Field label="New group name">
              <input
                value={name}
                onChange={(event) => setName(event.currentTarget.value)}
                disabled={busy}
              />
            </Field>
            <fieldset disabled={busy}>
              <legend>Characters moving to this group</legend>
              <div className="btn-row">
                {activeCharacters.map((character) => (
                  <label key={character.id}>
                    <input
                      type="checkbox"
                      checked={members.includes(character.id)}
                      onChange={(event) => {
                        const checked = event.currentTarget.checked;
                        setMembers((previous) =>
                          checked
                            ? [...previous, character.id]
                            : previous.filter((id) => id !== character.id),
                        );
                      }}
                    />
                    {character.name}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="btn-row">
              <Button type="submit" disabled={busy || !canSplit}>
                Create group
              </Button>
            </div>
          </form>
        </details>
      )}
    </section>
  );
}

function WorldTime({ session, play, busy }: SessionToolProps) {
  const [minutes, setMinutes] = useState('30');
  const [reason, setReason] = useState('');
  const increment = Number(minutes);
  const valid = Number.isSafeInteger(increment) && increment > 0;
  const elapsed = session.worldMinutes ?? 0;
  const hours = Math.floor(elapsed / 60);
  const remainder = elapsed % 60;

  async function advance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid || busy) return;
    if (await play({ type: 'advanceWorldTime', minutes: increment, reason })) setReason('');
  }

  return (
    <section className="card stack">
      <div className="row row--spread row--wrap">
        <h3>In-world time</h3>
        <span className="tag">
          {hours ? `${hours}h ` : ''}
          {remainder}m passed
        </span>
      </div>
      <form className="stack" onSubmit={(event) => void advance(event)}>
        <div className="grid grid--2">
          <Field label="Minutes to advance">
            <input
              type="number"
              min="1"
              step="1"
              value={minutes}
              onChange={(event) => setMinutes(event.currentTarget.value)}
              disabled={busy}
            />
          </Field>
          <Field label="Reason (optional)">
            <input
              value={reason}
              onChange={(event) => setReason(event.currentTarget.value)}
              disabled={busy}
            />
          </Field>
        </div>
        <div className="btn-row">
          <Button type="submit" disabled={busy || !valid}>
            Advance story time
          </Button>
        </div>
      </form>
    </section>
  );
}

interface ResourceValueProps {
  character: Character;
  definition: ResourceDefinition;
  current: number;
  play: SessionToolProps['play'];
  busy: boolean;
}

function ResourceValue({ character, definition, current, play, busy }: ResourceValueProps) {
  const [value, setValue] = useState(String(current));
  const [note, setNote] = useState('');
  const numeric = Number(value);
  const valid =
    value.trim().length > 0 &&
    Number.isFinite(numeric) &&
    numeric !== current &&
    numeric >= (definition.minimum ?? -Infinity) &&
    numeric <= (definition.maximum ?? Infinity);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid || busy) return;
    if (
      await play({
        type: 'setResource',
        characterId: character.id,
        resourceId: definition.id,
        value: numeric,
        note: note.trim() || undefined,
      })
    ) {
      setNote('');
    }
  }

  return (
    <form className="stack" onSubmit={(event) => void save(event)}>
      <div className="grid grid--2">
        <Field label={`New ${definition.name} value`}>
          <input
            type="number"
            step="any"
            min={definition.minimum}
            max={definition.maximum}
            value={value}
            disabled={busy}
            onChange={(event) => setValue(event.currentTarget.value)}
          />
        </Field>
        <Field label="Reason (optional)">
          <input value={note} disabled={busy} onChange={(event) => setNote(event.currentTarget.value)} />
        </Field>
      </div>
      <div className="btn-row">
        <Button type="submit" disabled={busy || !valid}>
          Record adjustment
        </Button>
        <span className="muted">Current value {current}</span>
      </div>
    </form>
  );
}

function ResourceTools({ campaign, session, play, busy }: LiveToolsProps) {
  const characters = session.prep?.characters ?? campaign.characters;
  const definitions = session.prep ? (session.prep.resources ?? []) : (campaign.resources ?? []);
  const eligible = characters.filter(({ kind }) =>
    definitions.some(({ ownerKinds }) => ownerKinds.includes(kind)),
  );
  const [characterId, setCharacterId] = useState('');
  const [resourceId, setResourceId] = useState('');
  const character = eligible.find(({ id }) => id === characterId) ?? eligible[0];
  const resources = character
    ? definitions.filter(({ ownerKinds }) => ownerKinds.includes(character.kind))
    : [];
  const definition = resources.find(({ id }) => id === resourceId) ?? resources[0];

  if (!character || !definition) {
    return (
      <section className="card stack">
        <h3>Resources</h3>
        <p className="muted">Set up resources in campaign prep to use them in a new session.</p>
      </section>
    );
  }

  const current = session.resourceValues?.[character.id]?.[definition.id] ?? definition.initial;
  return (
    <section className="card stack">
      <h3>Resources</h3>
      <div className="grid grid--2">
        <Field label="Character">
          <select
            value={character.id}
            onChange={(event) => setCharacterId(event.currentTarget.value)}
            disabled={busy}
          >
            {eligible.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Resource">
          <select
            value={definition.id}
            onChange={(event) => setResourceId(event.currentTarget.value)}
            disabled={busy}
          >
            {resources.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <ResourceValue
        key={`${character.id}:${definition.id}:${current}`}
        character={character}
        definition={definition}
        current={current}
        play={play}
        busy={busy}
      />
    </section>
  );
}

export function AdvancedPlay(props: LiveToolsProps) {
  const { campaign, session } = props;
  const characters = session.prep?.characters ?? campaign.characters;
  const spotlightKey = `${session.id}:${session.activeGroupId ?? 'party'}`;
  const timerKey = `${spotlightKey}:${session.sceneId}:${session.step}`;

  return (
    <div className="stack">
      <GroupTools key={spotlightKey} {...props} characters={characters} />
      <PhaseTimer key={timerKey} {...props} />
      <WorldTime key={session.id} {...props} />
      <ResourceTools key={session.id} {...props} />
    </div>
  );
}

const ownerLabels: Record<Character['kind'], string> = {
  player: 'Player characters',
  npc: 'NPCs',
  enemy: 'Enemies',
};

interface ResourcesEditorProps {
  definitions: ResourceDefinition[];
  onChange: (next: ResourceDefinition[]) => void;
}

export function ResourcesEditor({ definitions, onChange }: ResourcesEditorProps) {
  function update(id: string, details: Partial<ResourceDefinition>) {
    onChange(
      definitions.map((definition) =>
        definition.id === id ? { ...definition, ...details } : definition,
      ),
    );
  }

  function addDefinition() {
    onChange([
      ...definitions,
      { id: window.crypto.randomUUID(), name: '', ownerKinds: ['player'], initial: 0, minimum: 0 },
    ]);
  }

  return (
    <section className="stack">
      <div className="row row--spread row--wrap">
        <h3>Resource tracks</h3>
        <Button type="button" tone="ghost" onClick={addDefinition}>
          Add resource
        </Button>
      </div>
      {!definitions.length && (
        <p className="muted">Add a track for health, stress, progress, or another resource.</p>
      )}
      {definitions.map((definition) => (
        <div className="card stack" key={definition.id}>
          <Field label="Resource name">
            <input
              value={definition.name}
              onChange={(event) => update(definition.id, { name: event.currentTarget.value })}
            />
          </Field>
          <div className="grid grid--3">
            <Field label="Starting value">
              <input
                type="number"
                step="any"
                value={definition.initial}
                onChange={(event) =>
                  update(definition.id, { initial: Number(event.currentTarget.value) })
                }
              />
            </Field>
            <Field label="Minimum">
              <input
                type="number"
                step="any"
                value={definition.minimum ?? ''}
                onChange={(event) =>
                  update(definition.id, {
                    minimum:
                      event.currentTarget.value === '' ? undefined : Number(event.currentTarget.value),
                  })
                }
              />
            </Field>
            <Field label="Maximum">
              <input
                type="number"
                step="any"
                value={definition.maximum ?? ''}
                onChange={(event) =>
                  update(definition.id, {
                    maximum:
                      event.currentTarget.value === '' ? undefined : Number(event.currentTarget.value),
                  })
                }
              />
            </Field>
          </div>
          <fieldset>
            <legend>Who can use this resource</legend>
            <div className="btn-row">
              {Object.entries(ownerLabels).map(([rawKind, label]) => {
                const kind = rawKind as Character['kind'];
                const selected = definition.ownerKinds.includes(kind);
                return (
                  <label key={kind}>
                    <input
                      type="checkbox"
                      checked={selected}
                      disabled={selected && definition.ownerKinds.length === 1}
                      onChange={() =>
                        update(definition.id, {
                          ownerKinds: selected
                            ? definition.ownerKinds.filter((owner) => owner !== kind)
                            : [...definition.ownerKinds, kind],
                        })
                      }
                    />
                    {label}
                  </label>
                );
              })}
            </div>
          </fieldset>
          <div className="btn-row">
            <Button
              type="button"
              tone="ghost"
              onClick={() => onChange(definitions.filter(({ id }) => id !== definition.id))}
            >
              Remove resource
            </Button>
          </div>
        </div>
      ))}
    </section>
  );
}

interface TimerSettingsEditorProps {
  settings?: PhaseTimerSettings;
  onChange: (next: PhaseTimerSettings) => void;
}

export function TimerSettingsEditor({ settings, onChange }: TimerSettingsEditorProps) {
  const start = settings?.start ?? 'manual';
  const countdown = settings?.durationMs !== undefined;

  return (
    <section className="card stack">
      <h3>Phase timer defaults</h3>
      <div className="grid grid--2">
        <Field label="When to start">
          <select
            value={start}
            onChange={(event) =>
              onChange({
                ...settings,
                start: event.currentTarget.value === 'automatic' ? 'automatic' : 'manual',
              })
            }
          >
            <option value="manual">Start manually</option>
            <option value="automatic">Start on a new beat</option>
          </select>
        </Field>
        <Field label="Phase timer display">
          <select
            value={countdown ? 'countdown' : 'elapsed'}
            onChange={(event) => {
              const next = event.currentTarget.value === 'countdown';
              onChange({ start, durationMs: next ? (settings?.durationMs ?? 300_000) : undefined });
            }}
          >
            <option value="elapsed">Elapsed</option>
            <option value="countdown">Countdown</option>
          </select>
        </Field>
        {countdown && (
          <Field label="Countdown duration in seconds">
            <input
              required
              type="number"
              min="1"
              max="86400"
              value={settings?.durationMs ? settings.durationMs / 1_000 : ''}
              onChange={(event) =>
                onChange({
                  start,
                  durationMs:
                    event.currentTarget.value === '' ? 0 : event.currentTarget.valueAsNumber * 1_000,
                })
              }
            />
          </Field>
        )}
      </div>
      <p className="muted">
        Applies when you start a new session. Overall session pacing always shows elapsed time.
      </p>
    </section>
  );
}
