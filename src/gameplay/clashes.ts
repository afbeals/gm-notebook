import type { ClashInput, ClashRoll, Session, TaoState } from '../shared/model';
import { isWholeNumber } from './dice';

const dieSides = 6;
const maximumPool = 1000;

export interface ClashPlayerPreview {
  characterId: string;
  side: 'party' | 'threat';
  previous: number;
  next: number;
  regularSixes: number;
  taoSixes: number;
  automaticSixes: number;
  totalSixes: number;
  rolledOnes: number;
  shieldedOnes: number;
  zeroLoss: number;
  opposedLoss: number;
  extraLoss: number;
  floorGain: number;
  taoPrevious: TaoState;
  taoNext: TaoState;
  taoSafe?: boolean;
  outcome: 'clean' | 'complicated' | 'failed' | 'won' | 'lost' | 'tie' | 'supporting';
}

export interface ClashPreview {
  kind: ClashInput['kind'];
  threatSixes: number;
  gmThreatSixes: number;
  minionThreatSixes: number;
  narrators: string[];
  gmNarrates: boolean;
  players: ClashPlayerPreview[];
}

type RolledPlayer = Omit<
  ClashPlayerPreview,
  'next' | 'zeroLoss' | 'opposedLoss' | 'floorGain' | 'outcome'
>;

function countFace(faces: number[], face: number): number {
  return faces.filter((rolled) => rolled === face).length;
}

function validateFaces(faces: number[], label: string) {
  if (faces.length > maximumPool || faces.some((face) => !isWholeNumber(face, 1, dieSides))) {
    throw new Error(`Enter a face from 1 to 6 for each ${label} die.`);
  }
}

function resolvePlayerInput(session: Session, input: ClashInput, roll: ClashRoll): RolledPlayer {
  const { characterId } = roll;
  const player = session.prep?.characters.find(({ id }) => id === characterId);
  const label = player?.name ?? 'The selected player';
  if (
    characterId === 'shared' ||
    (session.prep && player?.kind !== 'player') ||
    !Object.hasOwn(session.pools, characterId)
  ) {
    throw new Error('A clash participant must have an individual player pool.');
  }
  const previous = session.pools[characterId];
  if (roll.expectedPool !== previous) {
    throw new Error(`${label} has a different pool now. Review their dice again.`);
  }
  if (!isWholeNumber(previous, 1, maximumPool)) {
    throw new Error(`${label} needs at least one regular die to enter a clash.`);
  }
  if (roll.faces.length !== previous) {
    throw new Error(`Enter all ${previous} regular dice for ${label}.`);
  }
  validateFaces(roll.faces, 'regular');

  const taoPrevious =
    session.tao && Object.hasOwn(session.tao, characterId)
      ? session.tao[characterId]
      : { uses: 0, stage: 0 };
  if (roll.expectedTaoUses !== undefined && roll.expectedTaoUses !== taoPrevious.uses) {
    throw new Error(`${label} has a different Tao use count now. Review the clash again.`);
  }

  const side = roll.side ?? 'party';
  if (side === 'threat' && (input.kind !== 'coop' || taoPrevious.stage !== 4)) {
    throw new Error('Only an existing Stage 4 minion can join GM Threat in a co-op clash.');
  }

  let taoNext = taoPrevious;
  let taoSafe: boolean | undefined;
  if (roll.taoFace !== undefined) {
    if (!isWholeNumber(roll.taoFace, 1, dieSides)) {
      throw new Error(`Enter a Tao die face from 1 to 6 for ${label}.`);
    }
    if (roll.expectedTaoUses === undefined) throw new Error('Confirm the current Tao use count.');
    const uses = taoPrevious.uses + 1;
    if (!isWholeNumber(uses, 1, 10_000)) throw new Error('Tao use count is too large.');
    const mutationStage = Math.min(4, uses);
    taoSafe = roll.taoFace >= mutationStage + 2;
    taoNext = { uses, stage: taoSafe ? taoPrevious.stage : Math.max(taoPrevious.stage, mutationStage) };
  }

  const extraLoss = roll.extraLoss ?? 0;
  if (!isWholeNumber(extraLoss, 0, maximumPool)) {
    throw new Error(`Enter a whole extra loss between 0 and ${maximumPool} for ${label}.`);
  }

  const regularSixes = countFace(roll.faces, 6);
  const taoSixes = input.taoSixCounts && roll.taoFace === 6 ? 1 : 0;
  const automaticSixes = taoPrevious.stage === 3 && (roll.isAttack ?? input.kind === 'pvp') ? 1 : 0;
  const rolledOnes = countFace(roll.faces, 1);
  return {
    characterId,
    side,
    previous,
    regularSixes,
    taoSixes,
    automaticSixes,
    totalSixes: regularSixes + taoSixes + automaticSixes,
    rolledOnes,
    shieldedOnes: taoSafe ? rolledOnes : 0,
    extraLoss,
    taoPrevious,
    taoNext,
    taoSafe,
  };
}

function resolveLosses(
  kind: ClashInput['kind'],
  player: RolledPlayer,
  opponentSixes: number,
  pvpZeroLossStacks: boolean,
): ClashPlayerPreview {
  const margin = player.totalSixes - opponentSixes;
  const zeroLoss = player.totalSixes === 0 && (kind === 'coop' || pvpZeroLossStacks) ? 1 : 0;
  const opposedLoss = kind === 'pvp' ? (margin <= 0 ? Math.max(1, -margin) : 0) : 0;
  let outcome: ClashPlayerPreview['outcome'];
  if (player.side === 'threat') {
    outcome = 'supporting';
  } else if (kind === 'coop') {
    outcome = player.totalSixes === 0 ? 'failed' : margin > 0 ? 'clean' : 'complicated';
  } else {
    outcome = margin > 0 ? 'won' : margin < 0 ? 'lost' : 'tie';
  }

  const loss = player.rolledOnes - player.shieldedOnes + zeroLoss + opposedLoss + player.extraLoss;
  const remaining = Math.max(0, player.previous - loss);
  const transformed = player.taoPrevious.stage < 4 && player.taoNext.stage === 4;
  const next = transformed ? Math.max(5, remaining) : remaining;

  return { ...player, outcome, zeroLoss, opposedLoss, floorGain: next - remaining, next };
}

export function previewClash(session: Session, input: ClashInput): ClashPreview {
  if (session.endedAt) throw new Error('Start a live session to resolve a clash.');
  if (
    session.prep &&
    (session.prep.dice.mode !== 'individual' || session.prep.dice.sides !== dieSides)
  ) {
    throw new Error('Clashes require individual d6 pools.');
  }
  const identifiers = new Set(input.rolls.map(({ characterId }) => characterId));
  if (identifiers.size !== input.rolls.length) {
    throw new Error('Each player can roll only once in a simultaneous clash.');
  }
  if (input.kind === 'pvp' && (input.rolls.length !== 2 || input.threatFaces.length !== 0)) {
    throw new Error('A PvP clash requires two players and no GM Threat dice.');
  }
  if (input.kind === 'coop' && input.rolls.length < 1) {
    throw new Error('Choose at least one player for a co-op clash.');
  }
  validateFaces(input.threatFaces, 'GM Threat');

  const rolled = input.rolls.map((roll) => resolvePlayerInput(session, input, roll));
  const gmThreatSixes = countFace(input.threatFaces, 6);
  const minionThreatSixes = rolled.reduce(
    (total, player) => total + (player.side === 'threat' ? player.totalSixes : 0),
    0,
  );
  const threatSixes = gmThreatSixes + minionThreatSixes;
  const players = rolled.map((player, index) =>
    resolveLosses(
      input.kind,
      player,
      input.kind === 'pvp' ? rolled[1 - index].totalSixes : threatSixes,
      input.pvpZeroLossStacks,
    ),
  );
  const partyPlayers = players.filter(({ side }) => side === 'party');
  if (!partyPlayers.length) throw new Error('Choose at least one player on the party side.');
  const highestSixes = Math.max(...partyPlayers.map(({ totalSixes }) => totalSixes));
  const highestPlayers = partyPlayers.filter(({ totalSixes }) => totalSixes === highestSixes);
  const gmNarrates = input.kind === 'coop' && threatSixes >= highestSixes;
  const narrators =
    gmNarrates || (input.kind === 'pvp' && highestPlayers.length !== 1)
      ? []
      : highestPlayers.map(({ characterId }) => characterId);
  return {
    kind: input.kind,
    threatSixes,
    gmThreatSixes,
    minionThreatSixes,
    narrators,
    gmNarrates,
    players,
  };
}
