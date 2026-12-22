import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';
import { applyGameplayCommand } from '../src/gameplay/gameplay';
import { Storage } from '../src/main/storage';
import { getCharacterFieldValue, resolveCharacterFields } from '../src/shared/character-fields';
import { campaignEditSchema } from '../src/shared/schema';
import type { Campaign } from '../src/shared/model';
import { getPacingClock, pacingElapsedMs } from '../src/shared/pacing-clock';
import { getOptionalRouteChoices } from '../src/shared/scene-order';

const fixture = fileURLToPath(new URL('../fixtures/Shinsenkyo and The Elixir of Immortality.zip', import.meta.url));

function library(context: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'gm-notebook test '));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  return { root, storage: new Storage(root) };
}

function active(campaign: Campaign) {
  assert.ok(campaign.session);
  return campaign.session;
}

test('new user data has an empty library and a new campaign has no run', context => {
  const { storage } = library(context);
  assert.deepEqual(storage.listCampaigns(), []);

  const campaign = storage.createCampaign('Blank adventure', '');
  assert.equal(campaign.session, undefined);
  assert.deepEqual(campaign.history, []);
  assert.deepEqual(campaign.scenes, []);
  assert.deepEqual(storage.listCampaigns().map(item => item.active), [false]);
});

test('clean Shinsenkyo fixture restores its art, scene links, and authored text', async context => {
  const { storage } = library(context);
  const campaign = await storage.restoreBackup(fixture);
  assert.equal(campaign.session, undefined);
  assert.deepEqual(campaign.history, []);
  assert.equal(campaign.scenes.length, 9);
  assert.equal(campaign.assets.length, 26);
  assert.equal(campaign.rules.length, 6);

  for (const asset of campaign.assets) {
    assert.ok(readFileSync(storage.resolveAsset(campaign.id, asset.id)).length);
  }

  const map = campaign.assets.find(asset => asset.name === 'Shinsenkyo - Island Map');
  assert.equal(map?.hotspots.length, 7);
  assert.equal(map.hotspots.find(pin => pin.name === 'Bluecap Ridge')?.target?.id, 'ridge');
  assert.equal(map.hotspots.find(pin => pin.name === 'Shogunate Fleet')?.target?.id, 'finale');

  const commander = campaign.assets.find(asset => asset.name === 'Shogunate Commander');
  assert.ok(commander);
  for (const id of ['beachhead', 'pairing']) {
    assert.ok(campaign.scenes.find(scene => scene.id === id)?.images?.some(image => image.assetId === commander.id));
  }
  const convicts = campaign.characters.find(character => character.id === 'convicts');
  assert.ok(convicts?.assetId);
  assert.equal(campaign.assets.find(asset => asset.id === convicts.assetId)?.name, 'Desperate Convicts');

  const speech = campaign.scenes.find(scene => scene.id === 'beachhead')
    ?.steps.find(step => step.startsWith('Read aloud · The Commander and the Cull Start'));
  assert.match(speech ?? '', /The Commander and the Cull[\s\S]*\n\n/);

  const prelude = campaign.scenes.find(scene => scene.id === 'prelude');
  const claimStepIndex = prelude?.steps.findIndex(step => step.startsWith('Read Aloud - Claim your Motivation and Vice')) ?? -1;
  assert.ok(claimStepIndex >= 0);
  const rule = campaign.rules.find(item => item.id === 'draft');
  const links = [...(prelude?.rich?.steps?.[claimStepIndex] ?? '').matchAll(/gm-rule:draft#([\w-]+)/g)];
  assert.equal(new Set(links.map(match => match[1])).size, 2);
  for (const [, sectionId] of links) assert.ok(rule?.rich?.includes(`data-section="${sectionId}"`));

  assert.match(campaign.scenes.find(scene => scene.id === 'courtyard')?.name ?? '', /Kinran$/);
  const finale = campaign.scenes.find(scene => scene.id === 'finale');
  assert.ok(finale);
  assert.match(finale.cue, /^Crystal strikes stone\./);
  assert.deepEqual(finale.steps.map(step => step.split('\n')[0]), [
    'One Wish', 'The Final Moment',
  ]);
});

test('character fields follow the campaign and its saved runs', async context => {
  const { root, storage } = library(context);
  const blank = storage.createCampaign('Blank rules', '');
  const restoredFixture = await storage.restoreBackup(fixture);
  const legacy = storage.updateCampaign(restoredFixture.id, campaign => ({ ...campaign, characterFields: undefined }));
  assert.deepEqual(resolveCharacterFields(blank.characterFields, blank.characters), []);

  const fields = resolveCharacterFields(legacy.characterFields, legacy.characters);
  assert.deepEqual(fields.map(({ name, kind }) => [name, kind]), [
    ['Executioner', 'npc'], ['Tao signature move', 'text'],
  ]);
  const akari = legacy.characters.find(character => character.id === 'akari');
  assert.ok(akari);
  assert.equal(getCharacterFieldValue(akari, fields[0]), 'goro');
  assert.deepEqual(resolveCharacterFields([], legacy.characters), []);

  const custom = { id: 'oath', name: 'Oath', kind: 'text' as const };
  const saved = storage.updateCampaign(legacy.id, campaign => ({
    ...campaign,
    ...campaignEditSchema.parse({
      ...campaign,
      characterFields: [...fields, custom],
      characters: campaign.characters.map(character => character.id === akari.id
        ? { ...character, setup: { ...character.setup, custom: { oath: 'Bring them home', [fields[0].id]: '' } } } : character),
    }),
  }));
  const cleared = saved.characters.find(character => character.id === akari.id);
  assert.ok(cleared);
  assert.equal(getCharacterFieldValue(cleared, fields[0]), '');

  const started = applyGameplayCommand(saved, { type: 'start' });
  storage.updateCampaign(saved.id, () => started);
  const changed = storage.updateCampaign(saved.id, campaign => ({
    ...campaign, characterFields: [fields[1], { ...custom, name: 'Vow' }],
  }));
  assert.deepEqual(changed.session?.prep?.characterFields, saved.characterFields);

  const copy = storage.copyCampaign(saved.id, 'Copy', '');
  const zip = join(root, 'Character fields.zip');
  await storage.exportBackup(saved.id, zip);
  const restored = await storage.restoreBackup(zip);
  for (const campaign of [copy, restored]) {
    assert.deepEqual(campaign.characterFields, changed.characterFields);
    assert.equal(campaign.characters.find(character => character.id === akari.id)?.setup?.custom?.oath, 'Bring them home');
  }
  assert.deepEqual(restored.session?.prep?.characterFields, saved.characterFields);
  assert.equal(storage.loadCampaign(blank.id).characterFields, undefined);
});

test('a portable backup preserves the active run and a setup copy starts clean', async context => {
  const { root, storage } = library(context);
  const clean = await storage.restoreBackup(fixture);
  const start = applyGameplayCommand(clean, { type: 'start' });
  const noted = applyGameplayCommand(start, { type: 'note', text: 'Keep this on resume' });
  const progressed = applyGameplayCommand(noted, { type: 'next' });
  storage.updateCampaign(clean.id, () => progressed);
  const savedRun = storage.loadCampaign(clean.id).session;

  const archive = join(root, 'Shinsenkyo — active backup.zip');
  await storage.exportBackup(clean.id, archive);
  const restored = await storage.restoreBackup(archive);
  assert.notEqual(restored.id, clean.id);
  assert.deepEqual(restored.session, savedRun);
  assert.deepEqual(restored.assets, clean.assets);
  assert.deepEqual(restored.scenes, clean.scenes);

  const copy = storage.copyCampaign(clean.id, clean.name, clean.description);
  assert.equal(copy.session, undefined);
  assert.deepEqual(copy.history, []);
  assert.deepEqual(copy.assets, clean.assets);
  assert.deepEqual(copy.rules, clean.rules);
  assert.deepEqual(storage.loadCampaign(clean.id).session, savedRun);

  const broken = join(root, 'invalid.zip');
  writeFileSync(broken, 'invalid archive');
  const count = storage.listCampaigns().length;
  await assert.rejects(storage.restoreBackup(broken));
  assert.equal(storage.listCampaigns().length, count);
});

test('a fresh run initializes four pools, applies and undoes attrition, and keeps paused time', async context => {
  const { storage } = library(context);
  const clean = await storage.restoreBackup(fixture);
  const now = Date.UTC(2026, 0, 1);
  const start = applyGameplayCommand(clean, { type: 'start' }, { now: () => now });
  const opening = active(start);
  assert.equal(opening.sceneId, 'prelude');
  assert.deepEqual(Object.values(opening.pools), [10, 10, 10, 10]);

  const player = clean.characters.find(character => character.kind === 'player');
  assert.ok(player);
  const rolled = applyGameplayCommand(start, {
    type: 'roll', characterId: player.id, count: 4, faces: [1, 6, 3, 1], expectedPool: 10,
  }, { now: () => now + 2000 });
  assert.equal(active(rolled).pools[player.id], 8);
  const entryId = active(rolled).latestPoolAction?.entryId;
  assert.ok(entryId);
  const undone = applyGameplayCommand(rolled, { type: 'undoPoolAction', entryId });
  assert.equal(active(undone).pools[player.id], 10);

  const paused = applyGameplayCommand(undone, { type: 'pacingTimer', action: 'pause' }, { now: () => now + 30_000 });
  const clock = getPacingClock(active(paused));
  assert.equal(pacingElapsedMs(clock, now + 60_000), 30_000);
});

test('the four optional routes can be chosen in any order and lead to the Tensen courtyard', async context => {
  const { storage } = library(context);
  const clean = await storage.restoreBackup(fixture);
  const start = applyGameplayCommand(clean, { type: 'start' });
  const sceneIndex = clean.scenes.findIndex(scene => scene.id === 'pairing');
  const pairing = applyGameplayCommand(start, { type: 'goTo', sceneId: 'pairing', step: clean.scenes[sceneIndex].steps.length - 1 });
  assert.throws(() => applyGameplayCommand(pairing, { type: 'next' }), /Choose an optional route/);
  const choices = getOptionalRouteChoices(clean.scenes, sceneIndex);
  assert.equal(choices.length, 4);

  let run = pairing;
  for (const choice of [...choices].reverse()) {
    const id = choice.targetSceneId;
    const session = active(run);
    assert.ok(id);
    run = applyGameplayCommand(run, { type: 'followRoute', choiceId: choice.id });
    assert.equal(active(run).sceneId, id);
    assert.ok(!Object.hasOwn(session.revealed ?? {}, id));
  }
  const route = clean.scenes.find(scene => scene.id === active(run).sceneId);
  const toCourtyard = route?.choices?.find(choice => choice.targetSceneId === 'courtyard');
  assert.ok(toCourtyard);
  run = applyGameplayCommand(run, { type: 'choose', choiceId: toCourtyard.id, goToTarget: true });
  assert.equal(active(run).sceneId, 'courtyard');
});
