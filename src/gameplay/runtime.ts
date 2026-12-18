import { randomInt, randomUUID } from 'node:crypto';

import type { JournalEntry, Session } from '../shared/model';

export interface GameplayContext {
  now: () => number;
  newId: () => string;
  nextFace: (sides: number) => number;
}

export type EntryDetails = Omit<JournalEntry, 'id' | 'at'>;

export function createGameplayContext(overrides?: Partial<GameplayContext>): GameplayContext {
  const time = overrides?.now?.() ?? Date.now();
  return {
    now: () => time,
    newId: overrides?.newId ?? randomUUID,
    nextFace: overrides?.nextFace ?? ((sides) => randomInt(1, sides + 1)),
  };
}

export function journalEntry(details: EntryDetails, context: GameplayContext): JournalEntry {
  return { ...details, id: context.newId(), at: new Date(context.now()).toISOString() };
}

export function withEntry(session: Session, details: EntryDetails, context: GameplayContext): Session {
  return { ...session, journal: [...session.journal, journalEntry(details, context)] };
}
