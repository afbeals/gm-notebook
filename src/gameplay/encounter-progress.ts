import type { EncounterProgress, GameplayCommand, Session } from '../shared/model';
import { withEntry, type GameplayContext } from './runtime';

type EncounterCommand = Extract<GameplayCommand, { type: 'encounter' }>;
type SessionPrep = NonNullable<Session['prep']>;
type Visit = NonNullable<Session['routeVisits']>[string];

function own<T>(record: Record<string, T> | undefined, key: string): T | undefined {
  return record && Object.hasOwn(record, key) ? record[key] : undefined;
}

export function trackRouteVisit(session: Session): Session {
  const groups = session.groups?.length
    ? session.groups
    : [{ id: session.activeGroupId ?? 'party', name: 'Party', sceneId: session.sceneId, revealed: session.revealed }];
  const visits = session.routeVisits ?? {};
  const changed: [string, Visit][] = [];

  for (const group of groups) {
    const prior = own(visits, group.id);
    const ids = new Set([...(prior?.sceneIds ?? []), ...Object.keys(group.revealed ?? {}), group.sceneId]);
    if (!prior || prior.name !== group.name || prior.sceneIds.length !== ids.size) {
      changed.push([group.id, { name: group.name, sceneIds: [...ids] }]);
    }
  }

  if (!changed.length) return session;
  return { ...session, routeVisits: { ...visits, ...Object.fromEntries(changed) } };
}

export function updateEncounter(
  prep: SessionPrep,
  session: Session,
  command: EncounterCommand,
  context: GameplayContext,
): Session {
  const scene = prep.scenes.find(({ id }) => id === session.sceneId);
  const plan = scene?.encounter;
  if (!scene || !plan) throw new Error('Prepare encounter tools for this scene first.');
  const current = own(session.encounters, scene.id) ?? { values: {} };

  function save(next: EncounterProgress, text: string, kind: 'resource' | 'scene' = 'scene') {
    return withEntry({
      ...session,
      encounters: { ...session.encounters, [session.sceneId]: next },
    }, { kind, text, sceneId: session.sceneId }, context);
  }

  switch (command.action) {
    case 'phase': {
      const phase = plan.phases.find(({ id }) => id === command.phaseId);
      if (!phase) throw new Error('That phase is missing from this encounter.');
      if (phase.id === (current.phaseId ?? plan.phases[0]?.id)) return session;
      return save({ ...current, phaseId: phase.id }, `${scene.name} · Moved to encounter phase ${phase.name}.`);
    }
    case 'track': {
      const track = plan.tracks.find(({ id }) => id === command.trackId);
      if (!track) throw new Error('That progress track is missing from this encounter.');
      if (!Number.isSafeInteger(command.value) || command.value < 0) {
        throw new Error('Encounter progress must be a nonnegative whole number.');
      }
      const previous = own(current.values, track.id) ?? 0;
      if (command.value === previous) return session;
      return save(
        { ...current, values: { ...current.values, [track.id]: command.value } },
        `${scene.name} · ${track.name} changed from ${previous} to ${command.value} (target ${track.target}).`,
        'resource',
      );
    }
    case 'saveOrder': {
      if (!plan.trackTurnOrder) throw new Error('Turn order is disabled for this encounter.');
      const participantIds = new Set(command.participantIds);
      const names = new Map(prep.characters.map(({ id, name }) => [id, name]));
      if (participantIds.size !== command.participantIds.length || command.participantIds.some((id) => !names.has(id))) {
        throw new Error('Choose each participant once from the prepared characters.');
      }
      const previous = current.turnOrder ?? [];
      if (previous.length === command.participantIds.length && previous.every((id, index) => id === command.participantIds[index])) {
        return session;
      }
      const acting = previous[current.turnIndex ?? 0];
      const resumedAt = acting ? command.participantIds.indexOf(acting) : -1;
      const turnOrder = [...command.participantIds];
      const labels = turnOrder.map((id) => names.get(id)).join(' → ');
      return save({
        ...current,
        turnOrder,
        turnIndex: Math.max(0, resumedAt),
      }, `${scene.name} · ${labels ? `Saved turn order: ${labels}.` : 'Cleared turn order.'}`);
    }
    case 'advanceOrder': {
      if (!plan.trackTurnOrder) throw new Error('Turn order is disabled for this encounter.');
      const order = current.turnOrder ?? [];
      if (order.length < 2) throw new Error('Save at least two participants to advance the turn order.');
      const turnIndex = ((current.turnIndex ?? 0) + 1) % order.length;
      const character = prep.characters.find(({ id }) => id === order[turnIndex]);
      if (!character) throw new Error('That participant is missing from this encounter.');
      return save({ ...current, turnIndex }, `${scene.name} · ${character.name} is up next.`);
    }
  }
}
