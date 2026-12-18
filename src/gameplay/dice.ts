export type DiceBatch = {
  poolId: string | null;
} & (
  | { source: 'physical-count'; count: number; ones: number }
  | { source: 'physical-faces'; faces: number[] }
  | { source: 'digital'; count: number }
);

export interface ResolvedBatch {
  poolId: string | null;
  source: DiceBatch['source'];
  count: number;
  ones: number;
  faces: number[] | null;
  successes: number | null;
}

export interface DicePoolValue {
  id: string;
  remaining: number;
}

export interface PoolDeduction {
  poolId: string;
  before: number;
  after: number;
}

export interface DiceResult {
  batches: ResolvedBatch[];
  deductions: PoolDeduction[];
  count: number;
  ones: number;
  successes: number | null;
}

interface DiceRules {
  dieSides: number;
  successFaces: number[];
  removeOnes: boolean;
}

const maxDice = 1000;

export function isWholeNumber(value: number, lower: number, upper: number): boolean {
  return Number.isSafeInteger(value) && value >= lower && value <= upper;
}

export function resolveDice(
  batches: DiceBatch[],
  eligiblePools: DicePoolValue[],
  rules: DiceRules,
  nextFace: (sides: number) => number,
): DiceResult {
  if (!isWholeNumber(rules.dieSides, 2, 1000)) {
    throw new Error('Set dice to between 2 and 1,000 sides.');
  }
  if (rules.successFaces.some((face) => !isWholeNumber(face, 1, rules.dieSides))) {
    throw new Error('A success face is outside the die range.');
  }
  if (batches.length === 0 || batches.length > maxDice) {
    throw new Error('Add at least one dice batch to make a roll.');
  }

  const available = new Map(eligiblePools.map((pool) => [pool.id, pool.remaining]));
  const requested = new Map<string, number>();
  let totalCount = 0;
  for (const batch of batches) {
    const count = batch.source === 'physical-faces' ? batch.faces.length : batch.count;
    if (!isWholeNumber(count, 1, maxDice) || totalCount + count > maxDice) {
      throw new Error('A roll must include between 1 and 1,000 dice.');
    }
    totalCount += count;
    if (batch.source === 'physical-count' && !isWholeNumber(batch.ones, 0, count)) {
      throw new Error('The number of 1s must be between zero and the number rolled.');
    }
    if (
      batch.source === 'physical-faces' &&
      batch.faces.some((face) => !isWholeNumber(face, 1, rules.dieSides))
    ) {
      throw new Error(`Every face must be between 1 and ${rules.dieSides}.`);
    }
    if (batch.poolId === null) continue;
    const poolCount = available.get(batch.poolId);
    if (poolCount === undefined) {
      throw new Error('The selected roller cannot use that dice pool.');
    }
    const requestedCount = (requested.get(batch.poolId) ?? 0) + count;
    if (requestedCount > poolCount) {
      throw new Error(`The selected pool has only ${poolCount} dice available.`);
    }
    requested.set(batch.poolId, requestedCount);
  }

  const successFaces = new Set(rules.successFaces);
  const resolved = batches.map((batch): ResolvedBatch => {
    if (batch.source === 'physical-count') {
      return {
        ...batch,
        faces: null,
        successes: null,
      };
    }
    const faces =
      batch.source === 'digital'
        ? Array.from({ length: batch.count }, () => nextFace(rules.dieSides))
        : [...batch.faces];
    return {
      poolId: batch.poolId,
      source: batch.source,
      count: faces.length,
      faces,
      ones: faces.filter((face) => face === 1).length,
      successes:
        rules.successFaces.length === 0 ? null : faces.filter((face) => successFaces.has(face)).length,
    };
  });

  const deductions = Array.from(requested.keys(), (poolId): PoolDeduction => {
    const before = available.get(poolId)!;
    const removed = rules.removeOnes
      ? resolved.reduce((total, batch) => total + (batch.poolId === poolId ? batch.ones : 0), 0)
      : 0;
    return { poolId, before, after: before - removed };
  });
  const successesAreKnown = resolved.every((batch) => batch.successes !== null);

  return {
    batches: resolved,
    deductions,
    count: totalCount,
    ones: resolved.reduce((total, batch) => total + batch.ones, 0),
    successes: successesAreKnown
      ? resolved.reduce((total, batch) => total + (batch.successes ?? 0), 0)
      : null,
  };
}
