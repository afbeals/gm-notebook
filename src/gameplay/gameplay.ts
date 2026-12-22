import { getFirstScene, getNeighborScene, getOptionalRouteChoices } from '../shared/scene-order';
import { getPacingClock, pacingElapsedMs } from '../shared/pacing-clock';
import type { Campaign, GameplayCommand, Session } from '../shared/model';

import { isWholeNumber, resolveDice, type DiceBatch } from './dice';
import { trackRouteVisit, updateEncounter } from './encounter-progress';
import { adjustPool, commitPoolAction, recordClash, undoPoolAction } from './pool-actions';
import { createGameplayContext, journalEntry, withEntry, type GameplayContext } from './runtime';
import {
  accrueClock,
  adjustResource,
  advanceWorldTime,
  changeGroups,
  changeTimer,
  initialGroup,
  newPhaseClock,
  syncActiveGroup,
} from './session-controls';

const sharedPoolId = 'shared';

type RollCommand = Extract<GameplayCommand, { type: 'roll' }>;
type SessionPrep = NonNullable<Session['prep']>;
function sessionPrep(campaign: Campaign, session?: Session): SessionPrep {
  return (
    session?.prep ?? {
      scenes: campaign.scenes,
      rules: campaign.rules,
      characters: campaign.characters,
      dice: campaign.dice,
      resources: campaign.resources,
      phaseTimerSettings: campaign.phaseTimerSettings,
      characterFields: campaign.characterFields,
    }
  );
}

function requireSession(campaign: Campaign): Session {
  if (!campaign.session || campaign.session.endedAt) {
    throw new Error('Start a session before changing live play.');
  }
  return campaign.session;
}

function startSession(campaign: Campaign, context: GameplayContext): Campaign {
  if (campaign.session && !campaign.session.endedAt) {
    throw new Error('End the current session before starting a new one.');
  }
  const prep = structuredClone(sessionPrep(campaign));
  const firstScene = getFirstScene(prep.scenes);
  if (!firstScene) throw new Error('Add at least one scene before starting a session.');

  const { startingDice, mode, sides, successFaces } = prep.dice;
  if (!isWholeNumber(startingDice, 0, 1000)) {
    throw new Error('Starting dice must be a whole number between 0 and 1,000.');
  }
  if (!isWholeNumber(sides, 2, 1000) || successFaces.some((face) => !isWholeNumber(face, 1, sides))) {
    throw new Error('Set the die size and success faces before starting a session.');
  }

  const owners =
    mode === 'shared'
      ? [sharedPoolId]
      : prep.characters.filter((character) => character.kind === 'player').map(({ id }) => id);
  const position = { sceneId: firstScene.id, step: 0 };
  const group = initialGroup(position, prep, context);
  const started = journalEntry(
    { kind: 'session', text: 'Session started.', sceneId: firstScene.id },
    context,
  );
  const session = syncActiveGroup({
    id: context.newId(),
    startedAt: started.at,
    pacingClock: { accruedMs: 0, runningSince: started.at },
    ...position,
    activeGroupId: group.id,
    groups: [group],
    sceneClock: newPhaseClock(prep, context),
    revealed: { [firstScene.id]: 0 },
    pools: Object.fromEntries(owners.map((owner) => [owner, startingDice])),
    journal: [started],
    prep,
  });
  return {
    ...campaign,
    history: campaign.session ? [...campaign.history, campaign.session] : campaign.history,
    session: trackRouteVisit(session),
  };
}

function endSession(campaign: Campaign, session: Session, context: GameplayContext): Campaign {
  const ended = journalEntry(
    { kind: 'session', text: 'Session ended.', sceneId: session.sceneId },
    context,
  );
  const archived = syncActiveGroup({
    ...session,
    sceneClock: session.sceneClock ? accrueClock(session.sceneClock, context.now()) : undefined,
    endedAt: ended.at,
    pacingClock: { accruedMs: pacingElapsedMs(getPacingClock(session), Date.parse(ended.at)) },
    journal: [...session.journal, ended],
  });
  const { session: _session, ...authored } = campaign;
  return { ...authored, history: [...campaign.history, archived] };
}

function goTo(
  prep: SessionPrep,
  session: Session,
  sceneId: string,
  step: number,
  recordProgress: boolean,
  context: GameplayContext,
): Session {
  const scene = prep.scenes.find(({ id }) => id === sceneId);
  if (!scene) throw new Error('That scene is missing from this session.');
  const lastStep = Math.max(0, scene.steps.length - 1);
  if (!isWholeNumber(step, 0, lastStep)) {
    throw new Error('That story step is missing from this scene.');
  }
  if (session.sceneId === sceneId && session.step === step) return session;
  const known = session.revealed ?? { [session.sceneId]: session.step };
  const reached = Object.hasOwn(known, sceneId) ? known[sceneId] : -1;
  const navigated = { ...session, sceneId, step, revealed: known };
  if (!recordProgress || step <= reached) return navigated;
  navigated.revealed = { ...known, [sceneId]: step };
  navigated.sceneClock = newPhaseClock(prep, context) ?? session.sceneClock;
  const text =
    scene.id === session.sceneId
      ? `Revealed step ${step + 1} in ${scene.name}.`
      : `Opened ${scene.name}.`;
  return withEntry(navigated, { kind: 'scene', text, sceneId }, context);
}

function advance(
  prep: SessionPrep,
  session: Session,
  direction: 1 | -1,
  context: GameplayContext,
): Session {
  const index = prep.scenes.findIndex(({ id }) => id === session.sceneId);
  const scene = prep.scenes[index];
  if (!scene) throw new Error('The active scene is missing from this session.');
  const step = session.step + direction;
  if (step >= 0 && step <= Math.max(0, scene.steps.length - 1)) {
    return goTo(prep, session, scene.id, step, direction === 1, context);
  }
  if (direction === 1 && getOptionalRouteChoices(prep.scenes, index, session.choiceIds).length) {
    throw new Error('Choose an optional route or skip the routes explicitly.');
  }
  const neighbor = getNeighborScene(prep.scenes, index, direction, session.revealed);
  if (!neighbor) return session;
  const previousReveal = session.revealed?.[neighbor.id] ?? 0;
  const neighborStep = direction === 1 ? 0 : previousReveal;
  return goTo(prep, session, neighbor.id, neighborStep, direction === 1, context);
}

function addNote(
  prep: SessionPrep,
  session: Session,
  command: Extract<GameplayCommand, { type: 'note' }>,
  context: GameplayContext,
): Session {
  const { text, characterId } = command;
  const note = text.trim();
  if (!note) throw new Error('Write a note before saving.');
  if (characterId && !prep.characters.some(({ id }) => id === characterId)) {
    throw new Error('That character is missing from this session.');
  }
  return withEntry(
    session,
    { kind: 'note', text: note, sceneId: session.sceneId, characterId },
    context,
  );
}

function addAddendum(
  prep: SessionPrep,
  session: Session,
  command: Extract<GameplayCommand, { type: 'addendum' }>,
  context: GameplayContext,
): Session {
  const { target } = command;
  const text = command.text.trim();
  if (!text) throw new Error('Write an addendum before saving.');
  const targets = target.kind === 'scene' ? prep.scenes : prep.rules;
  if (!targets.some(({ id }) => id === target.id)) {
    throw new Error('That addendum target is missing from this session.');
  }
  return withEntry(session, { kind: 'addendum', target, text, sceneId: session.sceneId }, context);
}

function requestedBatch(command: RollCommand, owner: string): DiceBatch {
  if (command.digital) {
    if (command.ones !== undefined || command.faces !== undefined) {
      throw new Error('Choose digital dice or enter physical results.');
    }
    return { poolId: owner, source: 'digital', count: command.count };
  }
  if (command.faces !== undefined) {
    if (command.faces.length !== command.count) {
      throw new Error('Enter one face for each die rolled.');
    }
    const ones = command.faces.filter((face) => face === 1).length;
    if (command.ones !== undefined && command.ones !== ones) {
      throw new Error('The recorded number of 1s must match the entered faces.');
    }
    return { poolId: owner, source: 'physical-faces', faces: command.faces };
  }
  if (command.ones === undefined) {
    throw new Error('Enter the number of 1s from your physical roll.');
  }
  return { poolId: owner, source: 'physical-count', count: command.count, ones: command.ones };
}

function roll(
  prep: SessionPrep,
  session: Session,
  command: RollCommand,
  context: GameplayContext,
): Session {
  const roller = prep.characters.find(({ id }) => id === command.characterId);
  if (command.characterId !== undefined && !roller) {
    throw new Error('Choose a character from this session.');
  }
  const owner = prep.dice.mode === 'shared' ? sharedPoolId : roller?.id;
  if (!owner || !Object.hasOwn(session.pools, owner)) {
    throw new Error('Choose a player with an individual dice pool.');
  }
  const rule = prep.rules.find(({ id }) => id === command.ruleId);
  if (command.ruleId !== undefined && !rule) {
    throw new Error('That named check is missing from this session.');
  }
  const batch = requestedBatch(command, owner);
  const existing =
    command.requestId === undefined
      ? undefined
      : session.journal.find(({ roll }) => roll?.requestId === command.requestId);
  const previousResult = existing?.roll;
  if (existing && previousResult) {
    const sameFaces =
      batch.source !== 'physical-faces' ||
      JSON.stringify(batch.faces) === JSON.stringify(previousResult.faces);
    const sameOnes = batch.source !== 'physical-count' || batch.ones === previousResult.ones;
    if (
      previousResult.ownerId !== owner ||
      existing.characterId !== roller?.id ||
      previousResult.ruleId !== rule?.id ||
      previousResult.count !== command.count ||
      previousResult.previous !== command.expectedPool ||
      Boolean(previousResult.digital) !== Boolean(command.digital) ||
      (batch.source === 'physical-count' && previousResult.faces !== null) ||
      !sameFaces ||
      !sameOnes
    ) {
      throw new Error('This roll request was already used for different dice.');
    }
    return session;
  }

  const previous = session.pools[owner];
  if (command.expectedPool !== previous) {
    throw new Error('This pool changed. Review the roll with the current dice total.');
  }
  const resolved = resolveDice(
    [batch],
    [{ id: owner, remaining: previous }],
    { dieSides: prep.dice.sides, successFaces: prep.dice.successFaces, removeOnes: true },
    context.nextFace,
  );
  const [result] = resolved.batches;
  const [{ after: next }] = resolved.deductions;
  const rollLabel = rule?.name ?? 'Quick roll';
  const rollerLabel = roller?.name ?? 'Shared table';
  const diceLabel = result.count === 1 ? 'die' : 'dice';
  const onesLabel = result.ones === 1 ? 'one' : 'ones';
  const poolLabel = prep.dice.mode === 'shared' ? 'Shared pool' : 'Individual pool';
  const faceText = result.faces ? ` Faces: ${result.faces.join(', ')}.` : '';
  const successText =
    result.successes === null
      ? ''
      : ` ${result.successes} ${result.successes === 1 ? 'success' : 'successes'}.`;
  const recorded = journalEntry(
    {
      kind: 'roll',
      text: `${rollLabel} · ${rollerLabel} rolled ${result.count} ${diceLabel} with ${result.ones} ${onesLabel}. ${poolLabel}: ${previous} → ${next}.${faceText}${successText}`,
      sceneId: session.sceneId,
      characterId: roller?.id,
      roll: {
        ownerId: owner,
        previous,
        next,
        count: result.count,
        ones: result.ones,
        faces: result.faces,
        successes: result.successes,
        ruleId: rule?.id,
        requestId: command.requestId,
        digital: command.digital,
      },
    },
    context,
  );
  return commitPoolAction(session, recorded, [{ ownerId: owner, previous, next }]);
}

function choose(
  prep: SessionPrep,
  session: Session,
  command: Extract<GameplayCommand, { type: 'choose' }>,
  context: GameplayContext,
): Session {
  const scene = prep.scenes.find(({ id }) => id === session.sceneId);
  const choice = scene?.choices?.find(({ id }) => id === command.choiceId);
  if (!choice) throw new Error('That choice is unavailable in this scene.');
  const recorded = session.choiceIds ?? [];
  if (choice.requiresChoiceId && !recorded.includes(choice.requiresChoiceId)) {
    throw new Error('Record the earlier choice to unlock this consequence.');
  }

  const withChoice = recordChoice(session, choice, context);
  return command.goToTarget && choice.targetSceneId
    ? goTo(prep, withChoice, choice.targetSceneId, 0, true, context)
    : withChoice;
}

function recordChoice(session: Session, choice: { id: string; label: string }, context: GameplayContext): Session {
  const recorded = session.choiceIds ?? [];
  if (recorded.includes(choice.id)) return session;
  return withEntry(
    { ...session, choiceIds: [...recorded, choice.id] },
    { kind: 'scene', text: `Chose ${choice.label}.`, sceneId: session.sceneId },
    context,
  );
}

function followRoute(prep: SessionPrep, session: Session, choiceId: string, context: GameplayContext): Session {
  const index = prep.scenes.findIndex(scene => scene.id === session.sceneId);
  const choice = getOptionalRouteChoices(prep.scenes, index, session.choiceIds).find(item => item.id === choiceId);
  if (!choice?.targetSceneId) throw new Error('That route is unavailable from this scene.');
  if (choice.targetSceneId === session.sceneId) return session;
  const step = session.revealed?.[choice.targetSceneId] ?? 0;
  return goTo(prep, recordChoice(session, choice, context), choice.targetSceneId, step, true, context);
}

function setPacingTimer(session: Session, action: 'pause' | 'resume', now: number): Session {
  const clock = getPacingClock(session);
  if (action === 'pause') {
    if (!clock.runningSince) return session;
    return { ...session, pacingClock: { accruedMs: pacingElapsedMs(clock, now) } };
  }
  if (clock.runningSince) return session;
  return { ...session, pacingClock: { ...clock, runningSince: new Date(now).toISOString() } };
}

function converge(
  prep: SessionPrep,
  session: Session,
  sceneId: string,
  context: GameplayContext,
): Session {
  const destination = prep.scenes.find(scene => scene.id === sceneId);
  if (!destination) throw new Error('Choose a prepared scene for convergence.');
  const positioned = goTo(prep, trackRouteVisit(session), destination.id, 0, true, context);
  const activeId = positioned.activeGroupId;
  const groups = positioned.groups?.filter(group => group.id !== activeId) ?? [];
  if (!groups.length) return positioned;
  const reunited = groups.reduce((current, group) =>
    changeGroups(prep, current, { type: 'mergeGroup', groupId: group.id }, context), positioned);
  return withEntry(reunited, { kind: 'scene', text: `Groups converged at ${destination.name}.`, sceneId: destination.id }, context);
}

export function applyGameplayCommand(
  campaign: Campaign,
  command: GameplayCommand,
  overrides?: Partial<GameplayContext>,
): Campaign {
  const context = createGameplayContext(overrides);
  if (command.type === 'start') return startSession(campaign, context);
  const session = requireSession(campaign);
  if (command.type === 'end') return endSession(campaign, session, context);
  if (command.type === 'pacingTimer') {
    const updated = setPacingTimer(session, command.action, context.now());
    return updated === session ? campaign : { ...campaign, session: updated };
  }
  const prep = sessionPrep(campaign, session);

  let updated: Session;
  switch (command.type) {
    case 'goTo':
      updated = goTo(prep, session, command.sceneId, command.step ?? 0, true, context);
      break;
    case 'next':
      updated = advance(prep, session, 1, context);
      break;
    case 'back':
      updated = advance(prep, session, -1, context);
      break;
    case 'note':
      updated = addNote(prep, session, command, context);
      break;
    case 'addendum':
      updated = addAddendum(prep, session, command, context);
      break;
    case 'roll':
      updated = roll(prep, session, command, context);
      break;
    case 'adjustPool':
      updated = adjustPool(
        session,
        command.ownerId,
        command.value,
        command.expectedPool,
        command.reason,
        prep.characters,
        context,
      );
      break;
    case 'clash':
      if (prep.dice.mode !== 'individual' || prep.dice.sides !== 6) {
        throw new Error('Clashes require individual d6 pools.');
      }
      updated = recordClash(session, command, prep.characters, context);
      break;
    case 'undoRoll':
    case 'undoPoolAction':
      updated = undoPoolAction(session, command.entryId, prep.characters, context);
      break;
    case 'choose':
      updated = choose(prep, session, command, context);
      break;
    case 'followRoute':
      updated = followRoute(prep, session, command.choiceId, context);
      break;
    case 'phaseTimer':
      updated = changeTimer(session, command, context);
      break;
    case 'advanceWorldTime':
      updated = advanceWorldTime(session, command, context);
      break;
    case 'setResource':
      updated = adjustResource(prep, session, command, context);
      break;
    case 'encounter':
      updated = updateEncounter(prep, session, command, context);
      break;
    case 'converge':
      updated = converge(prep, session, command.sceneId, context);
      break;
    case 'splitGroup':
    case 'switchGroup':
    case 'mergeGroup':
    case 'groupReminder':
      updated = changeGroups(prep, session, command, context);
      break;
  }
  if (updated === session) return campaign;
  const next = syncActiveGroup(setPacingTimer(updated, 'resume', context.now()));
  return { ...campaign, session: command.type === 'back' ? next : trackRouteVisit(next) };
}
