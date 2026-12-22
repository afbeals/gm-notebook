import { z } from 'zod';
import { sceneImageRoles } from './model';

export const idSchema = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$/);
export const nameSchema = z.string().trim().min(1).max(160);
export const textSchema = z.string().max(20000);
const count = z.number().int().min(0).max(10000);
const point = z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) });
const hotspot = z.object({
  id: idSchema, name: nameSchema, note: textSchema, points: z.array(point).min(1).max(120),
  target: z.object({ kind: z.enum(['scene', 'rule', 'character']), id: idSchema }).optional(),
});
export const assetEditSchema = z.object({
  id: idSchema, name: nameSchema, description: textSchema, hotspots: z.array(hotspot).max(500),
});
const asset = assetEditSchema.extend({ mediaType: z.string().max(100), fileName: z.string().max(250) });
const sceneChoice = z.object({
  id: idSchema, label: nameSchema, targetSceneId: idSchema.optional(), requiresChoiceId: idSchema.optional(),
});
const ownerKind = z.enum(['player', 'npc', 'enemy']);
const resourceValue = z.number().finite().min(-1000000).max(1000000);
const resource = z.object({
  id: idSchema, name: nameSchema, ownerKinds: z.array(ownerKind).min(1).max(3), initial: resourceValue,
  minimum: resourceValue.optional(), maximum: resourceValue.optional(),
});
const milliseconds = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const phaseTimerSettings = z.object({ start: z.enum(['manual', 'automatic']), durationMs: milliseconds.optional() });
const pacingClock = z.object({ accruedMs: milliseconds, runningSince: z.iso.datetime().optional() });
const clock = pacingClock.extend({ durationMs: milliseconds.optional() });
const group = z.object({
  id: idSchema, name: nameSchema, characterIds: z.array(idSchema), sceneId: idSchema, step: count,
  reminder: textSchema.optional(), sceneClock: clock.optional(), revealed: z.record(idSchema, count).optional(),
});
const encounterPlan = z.object({
  phases: z.array(z.object({ id: idSchema, name: nameSchema, notes: textSchema })).max(100),
  tracks: z.array(z.object({ id: idSchema, name: nameSchema, target: count.min(1) })).max(100),
  trackTurnOrder: z.boolean(),
});
const encounterProgress = z.object({
  phaseId: idSchema.optional(), values: z.record(idSchema, count),
  turnOrder: z.array(idSchema).max(1200).optional(), turnIndex: count.optional(),
});
const richText = z.string().max(240000);
const scene = z.object({
  id: idSchema, name: nameSchema, description: textSchema, cue: textSchema,
  optional: z.boolean().optional(), encounter: encounterPlan.optional(),
  images: z.array(z.object({ assetId: idSchema, role: z.enum(sceneImageRoles) })).max(250).optional(),
  characterIds: z.array(idSchema).max(1200).optional(),
  objects: z.array(z.object({ id: idSchema, name: nameSchema, kind: z.enum(['Item', 'Treasure']), notes: textSchema })).max(250).optional(),
  steps: z.array(textSchema).max(250),
  rich: z.object({ description: richText.optional(), cue: richText.optional(), steps: z.array(richText.nullable()).max(250).optional() }).optional(),
  assetId: idSchema.optional(), choices: z.array(sceneChoice).max(250).optional(),
});
const character = z.object({
  id: idSchema, name: nameSchema, kind: ownerKind,
  description: textSchema, dialogue: textSchema, player: textSchema.optional(), assetId: idSchema.optional(),
  setup: z.object({
    clan: textSchema.optional(), motivation: textSchema.optional(), vice: textSchema.optional(),
    past: textSchema.optional(), taoMove: textSchema.optional(), executionerId: idSchema.optional(),
    custom: z.record(idSchema, textSchema).optional(),
  }).optional(),
});
const rule = z.object({ id: idSchema, name: nameSchema, text: textSchema, rich: richText.optional() });
const dice = z.object({
  mode: z.enum(['individual', 'shared']), startingDice: count,
  sides: z.number().int().min(2).max(1000), successFaces: z.array(count).max(1000),
}).refine(({ sides, successFaces }) => successFaces.every(face => face > 0 && face <= sides));
const prep = z.object({
  scenes: z.array(scene).max(1200), characters: z.array(character).max(1200),
  rules: z.array(rule).max(1200), dice, resources: z.array(resource).max(250).optional(),
  phaseTimerSettings: phaseTimerSettings.optional(),
  characterFields: z.array(z.object({
    id: idSchema, name: nameSchema, kind: z.enum(['text', 'npc']),
  })).max(30).refine(fields => new Set(fields.map(field => field.id)).size === fields.length).optional(),
});
export const campaignEditSchema = prep.extend({ name: nameSchema, description: textSchema });
const roll = z.object({
  count, ones: count, faces: z.array(count).nullable(), successes: count.nullable(), ownerId: idSchema,
  previous: count, next: count, ruleId: idSchema.optional(), requestId: idSchema.optional(),
  digital: z.boolean().optional(),
});
const addendumTarget = z.object({ kind: z.enum(['scene', 'rule']), id: idSchema });
const taoState = z.object({ uses: count, stage: count.max(4) });
const poolAction = z.object({
  entryId: idSchema,
  changes: z.array(z.object({ ownerId: idSchema, previous: count, next: count })),
  taoChanges: z.array(z.object({ characterId: idSchema, previous: taoState, next: taoState })).optional(),
});
const clashInput = z.object({
    kind: z.enum(['coop', 'pvp']), threatFaces: z.array(count).max(1000),
    taoSixCounts: z.boolean(), pvpZeroLossStacks: z.boolean(),
    rolls: z.array(z.object({
      characterId: idSchema, expectedPool: count, faces: z.array(count).max(1000),
      taoFace: count.optional(), expectedTaoUses: count.optional(), extraLoss: count.optional(), isAttack: z.boolean().optional(),
      side: z.enum(['party', 'threat']).optional(),
    })).min(1).max(1200),
  });
const journalEntry = z.object({
  id: idSchema, kind: z.enum(['scene', 'note', 'roll', 'undo', 'session', 'resource', 'addendum', 'clash', 'pool']),
  text: textSchema, at: z.iso.datetime(), sceneId: idSchema.optional(), characterId: idSchema.optional(),
  roll: roll.optional(), poolAction: poolAction.optional(), clashInput: clashInput.optional(), correctsEntryId: idSchema.optional(), target: addendumTarget.optional(),
});
const session = z.object({
  id: idSchema, startedAt: z.iso.datetime(), endedAt: z.iso.datetime().optional(),
  pacingClock: pacingClock.optional(),
  sceneId: idSchema, step: count, pools: z.record(idSchema, count), journal: z.array(journalEntry),
  revealed: z.record(idSchema, count).optional(),
  tao: z.record(idSchema, taoState).optional(),
  latestPoolAction: poolAction.optional(),
  encounters: z.record(idSchema, encounterProgress).optional(),
  routeVisits: z.record(idSchema, z.object({ name: nameSchema, sceneIds: z.array(idSchema) })).optional(),
  latestRoll: z.object({ entryId: idSchema, ownerId: idSchema, previous: count, next: count }).optional(),
  prep: prep.optional(),
  groups: z.array(group).optional(), activeGroupId: idSchema.optional(),
  sceneClock: clock.optional(), worldMinutes: milliseconds.optional(),
  choiceIds: z.array(idSchema).optional(), resourceValues: z.record(idSchema, z.record(idSchema, resourceValue)).optional(),
});
export const campaignSchema = campaignEditSchema.extend({
  id: idSchema, assets: z.array(asset), session: session.optional(), history: z.array(session),
});

export const gameplayCommandSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('start') }),
  z.object({ type: z.literal('end') }),
  z.object({ type: z.literal('goTo'), sceneId: idSchema, step: count.optional() }),
  z.object({ type: z.literal('next') }),
  z.object({ type: z.literal('back') }),
  z.object({ type: z.literal('addendum'), target: addendumTarget, text: textSchema }),
  z.object({ type: z.literal('note'), text: textSchema, characterId: idSchema.optional() }),
  z.object({
    type: z.literal('roll'), characterId: idSchema.optional(), count, ones: count.optional(),
    faces: z.array(count).max(10000).optional(), digital: z.boolean().optional(),
    ruleId: idSchema.optional(), expectedPool: count, requestId: idSchema.optional(),
  }),
  z.object({ type: z.literal('undoRoll'), entryId: idSchema }),
  z.object({ type: z.literal('adjustPool'), ownerId: idSchema, value: count, expectedPool: count, reason: textSchema }),
  clashInput.extend({ type: z.literal('clash') }),
  z.object({ type: z.literal('undoPoolAction'), entryId: idSchema }),
  z.discriminatedUnion('action', [
    z.object({ type: z.literal('encounter'), action: z.literal('phase'), phaseId: idSchema }),
    z.object({ type: z.literal('encounter'), action: z.literal('track'), trackId: idSchema, value: count }),
    z.object({ type: z.literal('encounter'), action: z.literal('saveOrder'), participantIds: z.array(idSchema).max(1200) }),
    z.object({ type: z.literal('encounter'), action: z.literal('advanceOrder') }),
  ]),
  z.object({ type: z.literal('converge'), sceneId: idSchema }),
  z.object({ type: z.literal('splitGroup'), name: nameSchema, characterIds: z.array(idSchema).min(1).max(1200) }),
  z.object({ type: z.literal('switchGroup'), groupId: idSchema }),
  z.object({ type: z.literal('mergeGroup'), groupId: idSchema }),
  z.object({ type: z.literal('groupReminder'), groupId: idSchema, text: textSchema }),
  z.object({ type: z.literal('pacingTimer'), action: z.enum(['pause', 'resume']) }),
  z.object({ type: z.literal('phaseTimer'), action: z.enum(['start', 'pause', 'reset']), durationMs: milliseconds.nullish() }),
  z.object({ type: z.literal('advanceWorldTime'), minutes: count, reason: textSchema }),
  z.object({ type: z.literal('choose'), choiceId: idSchema, goToTarget: z.boolean().optional() }),
  z.object({ type: z.literal('followRoute'), choiceId: idSchema }),
  z.object({ type: z.literal('setResource'), characterId: idSchema, resourceId: idSchema, value: resourceValue, note: textSchema.optional() }),
]);
