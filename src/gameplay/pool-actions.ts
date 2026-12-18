import type { ClashInput, JournalEntry, PoolAction, Session, TaoState } from '../shared/model';

import { previewClash } from './clashes';
import { isWholeNumber } from './dice';
import { journalEntry, type GameplayContext } from './runtime';

type Change = PoolAction['changes'][number];
type TaoChanges = NonNullable<PoolAction['taoChanges']>;
type Characters = NonNullable<Session['prep']>['characters'];

function poolLabel(ownerId: string, characters: Characters): string {
  return ownerId === 'shared'
    ? 'Shared table'
    : (characters.find(({ id }) => id === ownerId)?.name ?? 'Character');
}

function getTao(session: Session, characterId: string): TaoState {
  return session.tao && Object.hasOwn(session.tao, characterId)
    ? session.tao[characterId]
    : { uses: 0, stage: 0 };
}

function updateTao(session: Session, changes: TaoChanges, side: 'next' | 'previous') {
  const tao = { ...session.tao };
  for (const change of changes) {
    const state = change[side];
    if (state.stage === 0 && state.uses === 0) delete tao[change.characterId];
    else tao[change.characterId] = state;
  }
  return Object.keys(tao).length ? tao : undefined;
}

function asPoolAction(entry: JournalEntry): PoolAction | undefined {
  if (entry.poolAction) return entry.poolAction;
  if (!entry.roll) return undefined;
  const { ownerId, previous, next } = entry.roll;
  return { entryId: entry.id, changes: [{ ownerId, previous, next }] };
}

function latestAction(journal: JournalEntry[]): { entry: JournalEntry; action: PoolAction } | undefined {
  const corrected = new Set(
    journal.flatMap((entry) => (entry.correctsEntryId ? [entry.correctsEntryId] : [])),
  );
  for (let index = journal.length - 1; index >= 0; index--) {
    const entry = journal[index];
    const action = asPoolAction(entry);
    if (action && !corrected.has(entry.id)) return { entry, action };
  }
  return undefined;
}

export function commitPoolAction(
  session: Session,
  entry: JournalEntry,
  changes: Change[],
  taoChanges: TaoChanges = [],
): Session {
  const poolAction: PoolAction = {
    entryId: entry.id,
    changes,
    ...(taoChanges.length ? { taoChanges } : {}),
  };
  return {
    ...session,
    pools: {
      ...session.pools,
      ...Object.fromEntries(changes.map(({ ownerId, next }) => [ownerId, next])),
    },
    ...(taoChanges.length ? { tao: updateTao(session, taoChanges, 'next') } : {}),
    journal: [...session.journal, { ...entry, poolAction }],
    latestPoolAction: poolAction,
    latestRoll: entry.roll ? { entryId: entry.id, ...changes[0] } : undefined,
  };
}

export function adjustPool(
  session: Session,
  ownerId: string,
  value: number,
  expectedPool: number,
  reason: string,
  characters: Characters,
  context: GameplayContext,
): Session {
  if (!Object.hasOwn(session.pools, ownerId)) throw new Error('Choose an active dice pool.');
  if (!isWholeNumber(value, 0, 1000)) throw new Error('Enter a pool size from zero to 1,000.');
  const previous = session.pools[ownerId];
  if (expectedPool !== previous) throw new Error('This pool changed. Review its current total.');
  const explanation = reason.trim();
  if (!explanation) throw new Error('Add the reason for adjusting this pool.');
  if (previous === value) return session;

  const entry = journalEntry(
    {
      kind: 'pool',
      text: `${poolLabel(ownerId, characters)} pool: ${previous} → ${value}. ${explanation.slice(0, 19500)}`,
      sceneId: session.sceneId,
      characterId: ownerId === 'shared' ? undefined : ownerId,
    },
    context,
  );
  return commitPoolAction(session, entry, [{ ownerId, previous, next: value }]);
}

export function recordClash(
  session: Session,
  input: ClashInput,
  characters: Characters,
  context: GameplayContext,
): Session {
  const preview = previewClash(session, input);
  const { kind, rolls, threatFaces, taoSixCounts, pvpZeroLossStacks } = input;
  const clashInput = structuredClone({ kind, rolls, threatFaces, taoSixCounts, pvpZeroLossStacks });
  const changes = preview.players.map(({ characterId, previous, next }) => ({
    ownerId: characterId,
    previous,
    next,
  }));
  const taoChanges = preview.players
    .filter(({ taoPrevious, taoNext }) => taoPrevious.uses !== taoNext.uses)
    .map(({ characterId, taoPrevious: previous, taoNext: next }) => ({ characterId, previous, next }));
  const header =
    preview.kind === 'coop'
      ? `Co-op clash · GM Threat: ${preview.gmThreatSixes} sixes [${input.threatFaces.join(', ')}].${preview.minionThreatSixes ? ` GM-aligned players add ${preview.minionThreatSixes}, for ${preview.threatSixes} total.` : ''}`
      : `PvP clash · Zero-six loss ${input.pvpZeroLossStacks ? 'stacks' : 'does not stack'}.`;
  const narration = preview.gmNarrates
    ? 'GM narrates.'
    : preview.narrators.length
      ? `${preview.narrators.map((id) => poolLabel(id, characters)).join(', ')} narrates.`
      : 'No sole narrator.';

  const lines = preview.players.map((player, index) => {
    const roll = input.rolls[index];
    const tao =
      roll.taoFace === undefined
        ? ''
        : ` Tao ${roll.taoFace} (${player.taoSafe ? 'safe' : 'mutation risk triggered'}), use ${player.taoNext.uses}, stage ${player.taoNext.stage}.`;
    const losses = [
      [player.rolledOnes - player.shieldedOnes, 'rolled 1s'],
      [player.shieldedOnes, 'shielded 1s'],
      [player.zeroLoss, 'zero-six loss'],
      [player.opposedLoss, 'opposed loss'],
      [player.extraLoss, 'GM cost'],
      [player.floorGain, 'Stage 4 dice added'],
    ].flatMap(([count, label]) => (count ? [`${count} ${label}`] : []));
    return `${poolLabel(player.characterId, characters)}: ${player.side === 'threat' ? 'supporting GM Threat' : player.outcome}, ${player.totalSixes} sixes [${roll.faces.join(', ')}].${tao} Pool ${player.previous} → ${player.next}.${losses.length ? ` ${losses.join('; ')}.` : ''}`;
  });
  const entry = journalEntry(
    {
      kind: 'clash',
      clashInput,
      text: `${header} ${narration}\n${lines.join('\n')}`.slice(0, 20000),
      sceneId: session.sceneId,
    },
    context,
  );

  return commitPoolAction(session, entry, changes, taoChanges);
}

export function undoPoolAction(
  session: Session,
  entryId: string,
  characters: Characters,
  context: GameplayContext,
): Session {
  const latest = latestAction(session.journal);
  const legacy =
    session.latestRoll &&
    !session.journal.some(({ correctsEntryId }) => correctsEntryId === session.latestRoll?.entryId)
      ? session.latestRoll
      : undefined;
  const action =
    latest?.action ??
    session.latestPoolAction ??
    (legacy && {
      entryId: legacy.entryId,
      changes: [{ ownerId: legacy.ownerId, previous: legacy.previous, next: legacy.next }],
    });
  if (!action || action.entryId !== entryId) {
    throw new Error('Only the latest uncorrected pool action can be undone.');
  }
  if (
    action.changes.some(
      ({ ownerId, next }) => !Object.hasOwn(session.pools, ownerId) || session.pools[ownerId] !== next,
    )
  ) {
    throw new Error('A pool has changed since this action. Review the journal before undoing it.');
  }
  const taoChanges = action.taoChanges ?? [];
  if (
    taoChanges.some(({ characterId, next }) => {
      const actual = getTao(session, characterId);
      return actual.stage !== next.stage || actual.uses !== next.uses;
    })
  ) {
    throw new Error('Tao has changed since this action. Review the journal before undoing it.');
  }

  const original = session.journal.find(({ id }) => id === entryId);
  const label =
    original?.kind === 'clash' ? 'clash' : original?.kind === 'pool' ? 'pool adjustment' : 'roll';
  const restored = action.changes
    .map(({ ownerId, previous, next }) => `${poolLabel(ownerId, characters)} ${next} → ${previous}`)
    .join(', ');
  const correction = journalEntry(
    {
      kind: 'undo',
      text: `Undid the recorded ${label}.${restored ? ` Restored pools: ${restored}.` : ''}${taoChanges.length ? ' Tao uses and mutation stages restored.' : ''}`.slice(
        0,
        20000,
      ),
      sceneId: original?.sceneId ?? session.sceneId,
      characterId: original?.characterId,
      correctsEntryId: entryId,
    },
    context,
  );
  const journal = [...session.journal, correction];
  const remaining = latestAction(journal);
  const previousRoll = remaining?.entry.roll;
  return {
    ...session,
    pools: {
      ...session.pools,
      ...Object.fromEntries(action.changes.map(({ ownerId, previous }) => [ownerId, previous])),
    },
    ...(taoChanges.length ? { tao: updateTao(session, taoChanges, 'previous') } : {}),
    journal,
    latestPoolAction: remaining?.action,
    latestRoll:
      previousRoll && remaining
        ? {
            entryId: remaining.entry.id,
            ownerId: previousRoll.ownerId,
            previous: previousRoll.previous,
            next: previousRoll.next,
          }
        : undefined,
  };
}
