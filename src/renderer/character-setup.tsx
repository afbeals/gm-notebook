import type { Character } from '../shared/model';
import { Field } from './ui';
import './character-setup.css';

type CharacterSetupProps = {
  character: Character;
  roster: readonly Character[];
};

type CharacterSetupEditorProps = CharacterSetupProps & {
  onChange: (character: Character) => void;
};

type Claim = 'motivation' | 'vice';

function normalizeClaim(value?: string) {
  return value?.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase() ?? '';
}

function claimHint(claim: Claim, character: Character, roster: readonly Character[]) {
  const value = normalizeClaim(character.setup?.[claim]);
  if (!value) return undefined;

  const names = roster
    .filter(item => item.kind === 'player' && item.id !== character.id && normalizeClaim(item.setup?.[claim]) === value)
    .map(item => item.name);
  return names.length ? `Also claimed by ${names.join(', ')}. You can keep this claim.` : undefined;
}

export function CharacterSetupEditor({ character, roster, onChange }: CharacterSetupEditorProps) {
  if (character.kind !== 'player') return null;
  const setup = character.setup ?? {};
  const executioners = roster.filter(item => item.kind === 'npc' && item.id !== character.id);
  const missingExecutioner = setup.executionerId && !executioners.some(item => item.id === setup.executionerId);

  function setValue(key: keyof NonNullable<Character['setup']>, value: string) {
    onChange({ ...character, setup: { ...setup, [key]: value || undefined } });
  }

  return (
    <section className="card card--raised stack" aria-label="Character setup">
      <h3>Character setup</h3>
      <div className="grid grid--2">
        <Field label="Clan or Order">
          <input maxLength={20000} value={setup.clan ?? ''} onChange={event => setValue('clan', event.target.value)} />
        </Field>
        <Field label="Executioner" hint={executioners.length ? 'Choose the NPC assigned to watch this character.' : 'Add an NPC to assign an Executioner.'}>
          <select value={setup.executionerId ?? ''} onChange={event => setValue('executionerId', event.target.value)}>
            <option value="">Unassigned</option>
            {missingExecutioner && <option value={setup.executionerId}>Assigned NPC unavailable</option>}
            {executioners.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
          </select>
        </Field>
        <Field label="Motivation" hint={claimHint('motivation', character, roster)}>
          <input maxLength={20000} value={setup.motivation ?? ''} onChange={event => setValue('motivation', event.target.value)} />
        </Field>
        <Field label="Vice" hint={claimHint('vice', character, roster)}>
          <input maxLength={20000} value={setup.vice ?? ''} onChange={event => setValue('vice', event.target.value)} />
        </Field>
      </div>
      <Field label="Past">
        <textarea maxLength={20000} value={setup.past ?? ''} onChange={event => setValue('past', event.target.value)} />
      </Field>
      <Field label="Tao signature move">
        <textarea maxLength={20000} value={setup.taoMove ?? ''} onChange={event => setValue('taoMove', event.target.value)} />
      </Field>
    </section>
  );
}

export function CharacterSetupSummary({ character, roster }: CharacterSetupProps) {
  const { setup } = character;
  if (character.kind !== 'player' || !setup || !Object.values(setup).some(value => value?.trim())) return null;

  const executioner = roster.find(item => item.kind === 'npc' && item.id === setup.executionerId);
  const details = [
    { label: 'Clan or Order', value: setup.clan },
    { label: 'Motivation', value: setup.motivation },
    { label: 'Vice', value: setup.vice },
    { label: 'Past', value: setup.past },
    { label: 'Tao signature move', value: setup.taoMove },
    { label: 'Executioner', value: executioner?.name ?? (setup.executionerId ? 'Assigned NPC unavailable' : 'Unassigned') },
  ];

  return (
    <section className="stack" aria-label="Character setup">
      <h3>Character setup</h3>
      <dl className="character-setup-summary">
        {details.filter(({ value }) => value?.trim()).map(({ label, value }) => (
          <div key={label}>
            <dt className="eyebrow">{label}</dt>
            <dd className="preserve-lines">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
