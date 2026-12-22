import type { Character, CharacterFieldDefinition } from '../shared/model';
import { getCharacterFieldValue, resolveCharacterFields } from '../shared/character-fields';
import { Field } from './ui';
import './character-setup.css';

type CharacterSetupProps = {
  character: Character;
  roster: readonly Character[];
  fields?: CharacterFieldDefinition[];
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

export function CharacterSetupEditor({ character, roster, fields, onChange }: CharacterSetupEditorProps) {
  if (character.kind !== 'player') return null;
  const setup = character.setup ?? {};
  const customFields = resolveCharacterFields(fields, roster);
  const npcs = roster.filter(item => item.kind === 'npc');

  function setValue(key: 'clan' | 'motivation' | 'vice' | 'past', value: string) {
    onChange({ ...character, setup: { ...setup, [key]: value || undefined } });
  }

  return (
    <section className="card card--raised stack" aria-label="Character setup">
      <h3>Character setup</h3>
      <div className="grid grid--2">
        <Field label="Clan or Order">
          <input maxLength={20000} value={setup.clan ?? ''} onChange={event => setValue('clan', event.target.value)} />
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
      {customFields.map(field => {
        const value = getCharacterFieldValue(character, field) ?? '';
        const missingNpc = value && !npcs.some(npc => npc.id === value);
        const update = (next: string) => onChange({
          ...character, setup: { ...setup, custom: { ...setup.custom, [field.id]: next } },
        });
        return <Field key={field.id} label={field.name}>
          {field.kind === 'npc' ? <select value={value} onChange={event => update(event.target.value)}>
            <option value="">Unassigned</option>
            {missingNpc && <option value={value}>Assigned NPC unavailable</option>}
            {npcs.map(npc => <option value={npc.id} key={npc.id}>{npc.name}</option>)}
          </select> : <textarea maxLength={20000} value={value} onChange={event => update(event.target.value)} />}
        </Field>;
      })}
    </section>
  );
}

export function CharacterSetupSummary({ character, roster, fields }: CharacterSetupProps) {
  const { setup } = character;
  if (character.kind !== 'player' || !setup) return null;

  const customFields = resolveCharacterFields(fields, roster);
  const details = [
    { id: 'clan', label: 'Clan or Order', value: setup.clan },
    { id: 'motivation', label: 'Motivation', value: setup.motivation },
    { id: 'vice', label: 'Vice', value: setup.vice },
    { id: 'past', label: 'Past', value: setup.past },
    ...customFields.map(field => {
      const saved = getCharacterFieldValue(character, field);
      const value = field.kind === 'npc' && saved
        ? roster.find(item => item.kind === 'npc' && item.id === saved)?.name ?? 'Assigned NPC unavailable'
        : saved;
      return { id: `custom-${field.id}`, label: field.name, value };
    }),
  ].filter(({ value }) => value?.trim());
  if (!details.length) return null;

  return (
    <section className="stack" aria-label="Character setup">
      <h3>Character setup</h3>
      <dl className="character-setup-summary">
        {details.map(({ id, label, value }) => (
          <div key={id}>
            <dt className="eyebrow">{label}</dt>
            <dd className="preserve-lines">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
