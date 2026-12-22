import type { Character, CharacterFieldDefinition } from './model';

const legacyExecutioner: CharacterFieldDefinition = { id: 'legacy-executioner', name: 'Executioner', kind: 'npc' };
const legacyTaoMove: CharacterFieldDefinition = { id: 'legacy-tao-move', name: 'Tao signature move', kind: 'text' };

export function resolveCharacterFields(
  fields: CharacterFieldDefinition[] | undefined,
  roster: readonly Character[],
): CharacterFieldDefinition[] {
  if (fields) return fields;
  // Older campaigns and run snapshots had dedicated keys for these two fields.
  return [legacyExecutioner, legacyTaoMove].filter(field =>
    roster.some(character => character.kind === 'player' && getCharacterFieldValue(character, field)?.trim()));
}

export function getCharacterFieldValue(character: Character, field: CharacterFieldDefinition): string | undefined {
  const setup = character.setup;
  if (!setup) return undefined;
  const saved = setup.custom?.[field.id];
  if (saved !== undefined) return saved;
  if (field.id === legacyExecutioner.id) return setup.executionerId;
  if (field.id === legacyTaoMove.id) return setup.taoMove;
  return undefined;
}

export function removeCharacterFieldAnswer(character: Character, id: string): Character {
  if (!character.setup) return character;
  const setup = { ...character.setup };
  if (id === legacyExecutioner.id) delete setup.executionerId;
  if (id === legacyTaoMove.id) delete setup.taoMove;
  if (setup.custom && Object.hasOwn(setup.custom, id)) {
    const custom = { ...setup.custom };
    delete custom[id];
    setup.custom = custom;
  }
  return { ...character, setup };
}
