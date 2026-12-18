import type { GameplayCommand, Session } from '../shared/model';

import { isWholeNumber } from './dice';
import { withEntry, type GameplayContext } from './runtime';

type SessionPrep = NonNullable<Session['prep']>;
type Group = NonNullable<Session['groups']>[number];
type SceneClock = NonNullable<Session['sceneClock']>;
type GroupCommand = Extract<
  GameplayCommand,
  {
    type: 'splitGroup' | 'switchGroup' | 'mergeGroup' | 'groupReminder';
  }
>;
type TimerCommand = Extract<GameplayCommand, { type: 'phaseTimer' }>;
type ResourceCommand = Extract<GameplayCommand, { type: 'setResource' }>;
type WorldTimeCommand = Extract<GameplayCommand, { type: 'advanceWorldTime' }>;

const dayMs = 24 * 60 * 60 * 1000;

export function initialGroup(
  session: Pick<Session, 'sceneId' | 'step'>,
  prep: SessionPrep,
  context: GameplayContext,
): Group {
  return {
    id: context.newId(),
    name: 'Party',
    characterIds: prep.characters.filter((character) => character.kind === 'player').map(({ id }) => id),
    sceneId: session.sceneId,
    step: session.step,
  };
}

export function newPhaseClock(prep: SessionPrep, context: GameplayContext): SceneClock | undefined {
  const policy = prep.phaseTimerSettings;
  if (!policy) return undefined;
  if (policy.durationMs !== undefined && !isWholeNumber(policy.durationMs, 1000, dayMs)) {
    throw new Error('Set a timer between one second and twenty-four hours.');
  }
  return {
    accruedMs: 0,
    durationMs: policy.durationMs,
    runningSince: policy.start === 'automatic' ? new Date(context.now()).toISOString() : undefined,
  };
}

export function accrueClock(clock: SceneClock, now: number): SceneClock {
  if (clock.runningSince === undefined) return clock;
  const started = Date.parse(clock.runningSince);
  const elapsed = Number.isFinite(started) ? Math.max(0, now - started) : 0;
  return { ...clock, accruedMs: clock.accruedMs + elapsed, runningSince: undefined };
}

export function changeTimer(session: Session, command: TimerCommand, context: GameplayContext): Session {
  const clock = session.sceneClock ?? { accruedMs: 0 };
  const configured = command.durationMs;
  if (configured !== undefined && configured !== null && !isWholeNumber(configured, 1000, dayMs)) {
    throw new Error('Set a timer between one second and twenty-four hours.');
  }
  const durationMs = configured === undefined ? clock.durationMs : (configured ?? undefined);
  const now = context.now();

  switch (command.action) {
    case 'pause':
      return { ...session, sceneClock: { ...accrueClock(clock, now), durationMs } };
    case 'reset':
      return { ...session, sceneClock: { accruedMs: 0, durationMs } };
    case 'start':
      return {
        ...session,
        sceneClock: {
          ...clock,
          durationMs,
          runningSince: clock.runningSince ?? new Date(now).toISOString(),
        },
      };
  }
}

export function syncActiveGroup(session: Session): Session {
  if (!session.groups || !session.activeGroupId) return session;
  const groups = session.groups.map((group) =>
    group.id === session.activeGroupId
      ? {
          ...group,
          sceneId: session.sceneId,
          step: session.step,
          revealed: session.revealed,
          sceneClock: session.sceneClock,
        }
      : group,
  );
  return { ...session, groups };
}

export function changeGroups(
  prep: SessionPrep,
  session: Session,
  command: GroupCommand,
  context: GameplayContext,
): Session {
  const groups = session.groups ?? [initialGroup(session, prep, context)];
  const active = groups.find(({ id }) => id === session.activeGroupId) ?? groups[0];
  if (!active) throw new Error('This session has no active group.');

  if (command.type === 'splitGroup') {
    const name = command.name.trim();
    const selected = new Set(command.characterIds);
    if (!name) throw new Error('Give the new group a name.');
    if (
      !selected.size ||
      selected.size >= active.characterIds.length ||
      [...selected].some((id) => !active.characterIds.includes(id))
    ) {
      throw new Error('Choose at least one character to move and leave someone in the current group.');
    }
    const moved = active.characterIds.filter((id) => selected.has(id));
    const groupsAfterSplit = groups.map((group) =>
      group.id === active.id
        ? { ...group, characterIds: group.characterIds.filter((id) => !selected.has(id)) }
        : group,
    );
    groupsAfterSplit.push({
      id: context.newId(),
      name,
      characterIds: moved,
      sceneId: session.sceneId,
      step: session.step,
      revealed: session.revealed,
    });
    return withEntry(
      { ...session, groups: groupsAfterSplit, activeGroupId: active.id },
      { kind: 'scene', text: `Split ${name} off from ${active.name}.`, sceneId: session.sceneId },
      context,
    );
  }

  const target = groups.find(({ id }) => id === command.groupId);
  if (!target) throw new Error('That group is missing from this session.');
  if (command.type === 'groupReminder') {
    const reminder = command.text.trim() || undefined;
    return {
      ...session,
      activeGroupId: active.id,
      groups: groups.map((group) => (group.id === target.id ? { ...group, reminder } : group)),
    };
  }

  if (target.id === active.id) return session;
  if (command.type === 'mergeGroup') {
    const reunited = {
      ...active,
      characterIds: [...new Set([...active.characterIds, ...target.characterIds])],
    };
    return withEntry(
      {
        ...session,
        activeGroupId: active.id,
        groups: groups
          .filter(({ id }) => id !== target.id)
          .map((group) => (group.id === active.id ? reunited : group)),
      },
      { kind: 'scene', text: `${target.name} reunited with ${active.name}.`, sceneId: session.sceneId },
      context,
    );
  }

  const now = context.now();
  const outgoing = {
    ...active,
    sceneId: session.sceneId,
    step: session.step,
    revealed: session.revealed,
    sceneClock: session.sceneClock ? accrueClock(session.sceneClock, now) : undefined,
  };
  const switched = {
    ...session,
    sceneId: target.sceneId,
    step: target.step,
    revealed: target.revealed ?? { [target.sceneId]: target.step },
    sceneClock: target.sceneClock ? accrueClock(target.sceneClock, now) : undefined,
    activeGroupId: target.id,
    groups: groups.map((group) => (group.id === active.id ? outgoing : group)),
  };
  return withEntry(
    switched,
    { kind: 'scene', text: `Switched to ${target.name}.`, sceneId: target.sceneId },
    context,
  );
}

export function advanceWorldTime(
  session: Session,
  command: WorldTimeCommand,
  context: GameplayContext,
): Session {
  const { minutes, reason } = command;
  const worldMinutes = (session.worldMinutes ?? 0) + minutes;
  if (!isWholeNumber(minutes, 1, Number.MAX_SAFE_INTEGER) || !Number.isSafeInteger(worldMinutes)) {
    throw new Error('Advance the story by a positive whole number of minutes.');
  }
  const note = reason?.trim();
  const label = minutes === 1 ? 'minute' : 'minutes';
  return withEntry(
    { ...session, worldMinutes },
    {
      kind: 'note',
      text: `Advanced in-world time by ${minutes} ${label}.${note ? ` ${note}` : ''}`,
      sceneId: session.sceneId,
    },
    context,
  );
}

export function adjustResource(
  prep: SessionPrep,
  session: Session,
  command: ResourceCommand,
  context: GameplayContext,
): Session {
  const { characterId, resourceId, value, note } = command;
  const character = prep.characters.find(({ id }) => id === characterId);
  const resource = prep.resources?.find(({ id }) => id === resourceId);
  if (!character || !resource || !resource.ownerKinds.includes(character.kind)) {
    throw new Error('That resource is unavailable to the selected character.');
  }
  if (
    !Number.isFinite(value) ||
    value < (resource.minimum ?? -Number.MAX_SAFE_INTEGER) ||
    value > (resource.maximum ?? Number.MAX_SAFE_INTEGER)
  ) {
    throw new Error(`Enter a value within the configured range for ${resource.name}.`);
  }
  const values = session.resourceValues ?? {};
  const characterValues = Object.hasOwn(values, characterId) ? values[characterId] : {};
  const previous = Object.hasOwn(characterValues, resourceId)
    ? characterValues[resourceId]
    : resource.initial;
  if (previous === value) return session;
  const explanation = note?.trim();

  return withEntry(
    {
      ...session,
      resourceValues: { ...values, [characterId]: { ...characterValues, [resourceId]: value } },
    },
    {
      kind: 'resource',
      text: `${character.name} · ${resource.name}: ${previous} → ${value}.${explanation ? ` ${explanation}` : ''}`,
      sceneId: session.sceneId,
      characterId,
    },
    context,
  );
}
