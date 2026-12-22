import { useState } from 'react';
import type { Campaign, CampaignEdit, Character, CharacterFieldDefinition, DiceRules, Rule, Scene, SceneChoice } from '../shared/model';
import { getCharacterFieldValue, removeCharacterFieldAnswer, resolveCharacterFields } from '../shared/character-fields';
import { getNeighborScene, getOptionalRouteChoices } from '../shared/scene-order';
import { ResourcesEditor, TimerSettingsEditor } from './advanced-play';
import { CharacterSetupEditor } from './character-setup';
import { EncounterEditor, RouteSettings } from './encounters';
import { PrepOrder } from './prep-order';
import { RichField } from './rich-editor';
import { SceneReferences } from './scene-references';
import { assetUrl, Button, Empty, Field, PageHeading } from './ui';

function optionalRouteFlow(scenes: Scene[]) {
  const allChoices = scenes.flatMap((scene) => (scene.choices ?? []).map((choice) => choice.id));
  return scenes.flatMap((scene, index) => {
    if (scene.optional) return [];
    const routes = getOptionalRouteChoices(scenes, index, allChoices);
    return routes.map((route) => JSON.stringify([scene.id, route.id, getNeighborScene(scenes, index, 1)?.id]));
  }).sort().join('\n');
}

export type PrepArea = 'scenes' | 'characters' | 'rules' | 'settings';

const areaLabels: Record<PrepArea, { title: string; empty: string; create: string }> = {
  scenes: { title: 'Adventure setup', empty: 'No prepared scenes', create: 'Add scene' },
  characters: { title: 'Characters', empty: 'No characters in this campaign', create: 'Add character' },
  rules: { title: 'Rules & rulings', empty: 'No written rules', create: 'Add rule' },
  settings: { title: 'Game settings', empty: '', create: '' },
};

function editable(campaign: Campaign): CampaignEdit {
  const { name, description, scenes, characters, rules, dice, resources, phaseTimerSettings, characterFields } = campaign;
  return { name, description, scenes, characters, rules, dice, resources, phaseTimerSettings, characterFields };
}

function CharacterImage({ source, name }: { source?: string; name: string }) {
  const [unavailable, setUnavailable] = useState(false);

  return <div className="character-card-image">
    {source && !unavailable
      ? <img src={source} alt={name} onError={() => setUnavailable(true)} />
      : <p className="muted">{source ? 'Image unavailable' : 'No image selected'}</p>}
  </div>;
}

function RevealFields({ scene, rules, onChange }: { scene: Scene; rules: Rule[]; onChange: (scene: Scene) => void }) {
  const blocks = scene.steps.map((text, index) => ({ text, html: scene.rich?.steps?.[index] ?? null }));

  function update(next: typeof blocks) {
    const markup = next.map(block => block.html);
    onChange({
      ...scene,
      steps: next.map(block => block.text),
      rich: { ...scene.rich, steps: markup.some(Boolean) ? markup : undefined },
    });
  }

  function move(index: number, offset: number) {
    const next = [...blocks];
    const position = index + offset;
    [next[index], next[position]] = [next[position], next[index]];
    update(next);
  }

  return <section className="card card--raised stack" aria-label="Reveal steps">
    <div className="section-title">
      <h3>Reveal steps</h3>
      <Button disabled={blocks.length >= 250} onClick={() => update([...blocks, { text: '', html: null }])}>Add reveal</Button>
    </div>
    {blocks.map((block, index) => <article className="live-step stack" key={index}>
      <RichField label={`Reveal ${index + 1}`} text={block.text} html={block.html} rules={rules}
        onChange={(text, html) => update(blocks.map((entry, position) => position === index ? { text, html: html ?? null } : entry))} />
      <div className="btn-row">
        <Button disabled={index === 0} aria-label={`Move reveal ${index + 1} earlier`} onClick={() => move(index, -1)}>Move earlier</Button>
        <Button disabled={index === blocks.length - 1} aria-label={`Move reveal ${index + 1} later`} onClick={() => move(index, 1)}>Move later</Button>
        <Button tone="danger" aria-label={`Remove reveal ${index + 1}`}
          onClick={() => update(blocks.filter((_, position) => position !== index))}>Remove reveal</Button>
      </div>
    </article>)}
  </section>;
}

export function Prep({ campaign, area, busy, savePrep, exportCampaign, onCheck, initialId }: {
  campaign: Campaign;
  area: PrepArea;
  busy: boolean;
  savePrep: (value: CampaignEdit) => Promise<Campaign | undefined>;
  exportCampaign: () => void;
  onCheck: () => void;
  initialId?: string;
}) {
  const [draft, setDraft] = useState(() => editable(campaign));
  const [newItem, setNewItem] = useState<string>();
  const [query, setQuery] = useState('');
  const [successFaces, setSuccessFaces] = useState(campaign.dice.successFaces.join(', '));
  const [localError, setLocalError] = useState('');
  const [fieldError, setFieldError] = useState<{ id: string; message: string }>();
  const copy = areaLabels[area];
  const characterFields = resolveCharacterFields(draft.characterFields, draft.characters);
  const fields = JSON.stringify(editable(campaign));
  const changed = fields !== JSON.stringify(draft) || campaign.dice.successFaces.join(', ') !== successFaces;
  const reordered = area === 'scenes' && draft.scenes.length === campaign.scenes.length
    && draft.scenes.some((scene, index) => scene.id !== campaign.scenes[index].id);
  const routeFlowChanged = reordered && optionalRouteFlow(campaign.scenes) !== optionalRouteFlow(draft.scenes);

  function updateScene(scene: Scene) {
    setDraft((previous) => ({ ...previous, scenes: previous.scenes.map((item) => item.id === scene.id ? scene : item) }));
  }

  function updateCharacter(character: Character) {
    setDraft((previous) => ({ ...previous, characters: previous.characters.map((item) => item.id === character.id ? character : item) }));
  }

  function addCharacterField(kind: CharacterFieldDefinition['kind']) {
    const id = crypto.randomUUID();
    const name = kind === 'npc' ? 'NPC assignment' : 'New text field';
    setNewItem(id);
    setDraft(previous => ({
      ...previous, characterFields: [...characterFields, { id, name, kind }],
    }));
  }

  function updateCharacterField(id: string, name: string) {
    setFieldError(undefined);
    setDraft(previous => ({
      ...previous, characterFields: characterFields.map(field => field.id === id ? { ...field, name } : field),
    }));
  }

  function removeCharacterField(id: string) {
    setFieldError(undefined);
    const index = characterFields.findIndex(field => field.id === id);
    const next = characterFields[index + 1] ?? characterFields[index - 1];
    setDraft(previous => ({
      ...previous,
      characterFields: characterFields.filter(field => field.id !== id),
      characters: previous.characters.map(character => removeCharacterFieldAnswer(character, id)),
    }));
    requestAnimationFrame(() => document.getElementById(next ? `character-field-${next.id}` : 'add-character-text-field')?.focus());
  }

  function updateRule(rule: Rule) {
    setDraft((previous) => ({ ...previous, rules: previous.rules.map((item) => item.id === rule.id ? rule : item) }));
  }

  function add() {
    const id = crypto.randomUUID();
    setNewItem(id);
    setQuery('');
    if (area === 'scenes') {
      setDraft((previous) => ({ ...previous, scenes: [...previous.scenes, { id, name: 'Untitled scene', description: '', cue: '', steps: [] }] }));
    } else if (area === 'characters') {
      setDraft((previous) => ({ ...previous, characters: [...previous.characters, { id, name: 'Unnamed character', kind: 'npc', description: '', dialogue: '' }] }));
    } else if (area === 'rules') {
      setDraft((previous) => ({ ...previous, rules: [...previous.rules, { id, name: 'Untitled rule', text: '' }] }));
    }
  }

  function remove(id: string) {
    if (area === 'scenes') {
      const removed = new Set(draft.scenes.find((item) => item.id === id)?.choices?.map((choice) => choice.id));
      const scenes = draft.scenes.filter((item) => item.id !== id).map((item) => ({
        ...item,
        choices: item.choices?.map((choice) => ({
          ...choice,
          targetSceneId: choice.targetSceneId === id ? undefined : choice.targetSceneId,
          requiresChoiceId: choice.requiresChoiceId && removed.has(choice.requiresChoiceId) ? undefined : choice.requiresChoiceId,
        })),
      }));
      setDraft({ ...draft, scenes });
    } else if (area === 'characters') {
      setDraft({
        ...draft,
        characters: draft.characters.filter(item => item.id !== id).map(item => {
          const removedAssignments = characterFields.filter(field =>
            field.kind === 'npc' && getCharacterFieldValue(item, field) === id);
          if (!removedAssignments.length && item.setup?.executionerId !== id) return item;
          const custom = { ...item.setup?.custom };
          for (const field of removedAssignments) custom[field.id] = '';
          return {
            ...item, setup: {
              ...item.setup, executionerId: item.setup?.executionerId === id ? undefined : item.setup?.executionerId, custom,
            },
          };
        }),
        scenes: draft.scenes.map(scene => scene.characterIds?.includes(id)
          ? { ...scene, characterIds: scene.characterIds.filter(characterId => characterId !== id) }
          : scene),
      });
    } else if (area === 'rules') {
      setDraft({ ...draft, [area]: draft[area].filter((item) => item.id !== id) });
    }
  }

  function updateChoice(scene: Scene, choice: SceneChoice) {
    updateScene({ ...scene, choices: scene.choices?.map((item) => item.id === choice.id ? choice : item) });
  }

  async function save() {
    setLocalError('');
    setFieldError(undefined);
    if (area === 'settings') {
      const names = new Set(['clan or order', 'motivation', 'vice', 'past']);
      for (const field of characterFields) {
        const name = field.name.normalize('NFKC').trim().toLowerCase();
        if (!name || names.has(name)) {
          setFieldError({ id: field.id, message: name ? 'Choose a unique field name.' : 'Enter a field name.' });
          requestAnimationFrame(() => document.getElementById(`character-field-${field.id}`)?.focus());
          return;
        }
        names.add(name);
      }
    }
    const entries = successFaces.trim() ? successFaces.trim().split(/[,\s]+/).map(Number) : [];
    if (entries.some((entry) => !Number.isInteger(entry) || entry < 1 || entry > draft.dice.sides)) {
      setLocalError(`Success faces must be die values from 1 through ${draft.dice.sides}.`);
      return;
    }
    const dice = { ...draft.dice, successFaces: [...new Set(entries)] };
    const savedSteps = new Map(campaign.scenes.map((scene) => [scene.id, scene.steps]));
    const scenes = draft.scenes.map((scene) => {
      if (scene.steps === savedSteps.get(scene.id)) return scene;
      const markup = scene.rich?.steps;
      const nonempty = scene.steps.flatMap((text, index) => text.trim() || markup?.[index] ? [index] : []);
      if (nonempty.length === scene.steps.length) return scene;
      return {
        ...scene,
        steps: nonempty.map(index => scene.steps[index]),
        rich: scene.rich && { ...scene.rich, steps: markup && nonempty.map(index => markup[index] ?? null) },
      };
    });
    const result = await savePrep({ ...draft, dice, scenes });
    if (result) {
      setDraft(editable(result));
      setSuccessFaces(result.dice.successFaces.join(', '));
    }
  }

  const matching = (name: string) => name.toLowerCase().includes(query.trim().toLowerCase());
  const assetSelect = (value: string | undefined, onChange: (value?: string) => void) => <Field label="Image reference">
    <select value={value ?? ''} onChange={(event) => onChange(event.target.value || undefined)}>
      <option value="">No image</option>
      {campaign.assets.map((asset) => <option key={asset.id} value={asset.id}>{asset.name}</option>)}
    </select>
  </Field>;

  return <>
    <PageHeading title={copy.title} action={area !== 'settings' && <div className="btn-row">
      {area === 'scenes' && <Button onClick={onCheck} disabled={busy || changed} title={changed ? 'Save or discard changes before checking' : undefined}>Check adventure</Button>}
      <Button tone="primary" onClick={add} disabled={busy}>{copy.create}</Button>
    </div>}>{campaign.name}</PageHeading>
    <form onSubmit={(event) => { event.preventDefault(); void save(); }} className="stack stack--space">
      {localError && <p className="error" role="alert">{localError}</p>}
      <fieldset disabled={busy} className="stack">
        {area === 'settings' ? <div className="stack">
          <section className="card stack">
            <h2>Campaign</h2>
            <Field label="Name"><input required maxLength={120} value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></Field>
            <Field label="Description"><textarea value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} /></Field>
          </section>
          <section className="card stack">
            <h2>Dice pools</h2>
            <div className="grid grid--3">
              <Field label="Pool ownership">
                <select value={draft.dice.mode} onChange={(event) => setDraft({ ...draft, dice: { ...draft.dice, mode: event.target.value as DiceRules['mode'] } })}>
                  <option value="individual">Individual pools</option>
                  <option value="shared">One shared pool</option>
                </select>
              </Field>
              <Field label="Starting dice"><input required type="number" min={0} max={100} value={Number.isFinite(draft.dice.startingDice) ? draft.dice.startingDice : ''} onChange={(event) => setDraft({ ...draft, dice: { ...draft.dice, startingDice: event.target.valueAsNumber } })} /></Field>
              <Field label="Sides per die"><input required type="number" min={2} max={100} value={Number.isFinite(draft.dice.sides) ? draft.dice.sides : ''} onChange={(event) => setDraft({ ...draft, dice: { ...draft.dice, sides: event.target.valueAsNumber } })} /></Field>
            </div>
            <Field label="Success faces" hint="Separate face values with commas. Leave empty to determine success at the table.">
              <input value={successFaces} onChange={(event) => setSuccessFaces(event.target.value)} placeholder="5, 6" />
            </Field>
            <p className="muted">Each rolled 1 removes one die from its pool. Settings apply to new sessions.</p>
          </section>
          <section className="card stack">
            <h2>Player character fields</h2>
            <p className="muted">Add fields to player character sheets in this campaign. NPC pickers use this campaign’s roster.</p>
            {characterFields.map((field, index) => <div className="row row--wrap" key={field.id}>
              <div className="stack">
                <Field label={`Field ${index + 1} name`} hint={field.kind === 'npc' ? 'NPC picker' : 'Text'}>
                  <input id={`character-field-${field.id}`} required maxLength={160} value={field.name} autoFocus={newItem === field.id}
                    aria-invalid={fieldError?.id === field.id || undefined}
                    aria-describedby={fieldError?.id === field.id ? 'character-field-error' : undefined}
                    onFocus={event => {
                      if (newItem === field.id) {
                        event.currentTarget.select();
                        setNewItem(undefined);
                      }
                    }}
                    onChange={event => updateCharacterField(field.id, event.target.value)} />
                </Field>
                {fieldError?.id === field.id && <p id="character-field-error" className="error" role="alert">{fieldError.message}</p>}
              </div>
              <Button tone="danger" aria-label={'Remove field ' + (field.name || 'without a name')}
                onClick={() => removeCharacterField(field.id)}>Remove</Button>
            </div>)}
            {characterFields.length > 0 &&
              <p className="muted">Removing a field also deletes its answers from campaign prep when you save.</p>}
            <div className="btn-row">
              <Button id="add-character-text-field" disabled={characterFields.length >= 30} onClick={() => addCharacterField('text')}>Add text field</Button>
              <Button disabled={characterFields.length >= 30} onClick={() => addCharacterField('npc')}>Add NPC picker</Button>
            </div>
          </section>
          <TimerSettingsEditor settings={draft.phaseTimerSettings} onChange={(phaseTimerSettings) => setDraft({ ...draft, phaseTimerSettings })} />
          <ResourcesEditor definitions={draft.resources ?? []} onChange={(resources) => setDraft({ ...draft, resources })} />
          <section className="card">
            <h2>Local data</h2>
            <p className="muted">Save a portable copy that includes this campaign’s images and session history.</p>
            <Button onClick={exportCampaign}>Export backup</Button>
          </section>
        </div> : <>
          {area !== 'scenes' && draft[area].length > 0 && <Field label={`Find ${area}`}><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} /></Field>}
          {draft[area].length === 0 && <Empty title={copy.empty} action={<Button onClick={add}>{copy.create}</Button>} />}
          {area === 'scenes' && <PrepOrder entries={draft.scenes} noun="scene" busy={busy}
            onReorder={scenes => setDraft(previous => ({ ...previous, scenes }))}>
            {(scene, index) => (
              <details className="editor-item" data-prep-target={initialId === scene.id ? '' : undefined} open={newItem === scene.id || initialId === scene.id ? true : undefined}>
                <summary>{index + 1}. {scene.name}</summary>
                <div className="editor-item-body">
                  <Field label="Scene name"><input required value={scene.name} onChange={(event) => updateScene({ ...scene, name: event.target.value })} /></Field>
                  <RichField label="GM notes" text={scene.description} html={scene.rich?.description} rules={draft.rules}
                    onChange={(description, html) => updateScene({ ...scene, description, rich: { ...scene.rich, description: html } })} />
                  <RichField label="Read-aloud cue" text={scene.cue} html={scene.rich?.cue} rules={draft.rules}
                    onChange={(cue, html) => updateScene({ ...scene, cue, rich: { ...scene.rich, cue: html } })} />
                  <RevealFields scene={scene} rules={draft.rules} onChange={updateScene} />
                  <SceneReferences campaignId={campaign.id} scene={scene} assets={campaign.assets} roster={draft.characters} onChange={updateScene} />
                  <RouteSettings optional={scene.optional} onChange={(optional) => updateScene({ ...scene, optional })} />
                  <EncounterEditor value={scene.encounter} onChange={(encounter) => updateScene({ ...scene, encounter })} />
                  <section className="card card--raised stack">
                    <div className="section-title">
                      <h3>Prepared choices</h3>
                      <Button onClick={() => updateScene({ ...scene, choices: [...(scene.choices ?? []), { id: crypto.randomUUID(), label: 'Untitled choice' }] })}>Add choice</Button>
                    </div>
                    {scene.choices?.map((choice) => <div className="stack live-step" key={choice.id}>
                      <Field label="Choice label"><input required value={choice.label} onChange={(event) => updateChoice(scene, { ...choice, label: event.target.value })} /></Field>
                      <div className="grid grid--2">
                        <Field label="Leads to">
                          <select value={choice.targetSceneId ?? ''} onChange={(event) => updateChoice(scene, { ...choice, targetSceneId: event.target.value || undefined })}>
                            <option value="">Stay in the current scene</option>
                            {draft.scenes.filter((item) => item.id !== scene.id).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                          </select>
                        </Field>
                        <Field label="Requires a recorded choice">
                          <select value={choice.requiresChoiceId ?? ''} onChange={(event) => updateChoice(scene, { ...choice, requiresChoiceId: event.target.value || undefined })}>
                            <option value="">Always available</option>
                            {draft.scenes.flatMap((item) => (item.choices ?? []).filter((entry) => entry.id !== choice.id).map((entry) => (
                              <option key={entry.id} value={entry.id}>{item.name} · {entry.label}</option>
                            )))}
                          </select>
                        </Field>
                      </div>
                      <div className="btn-row"><Button tone="danger" onClick={() => setDraft({ ...draft, scenes: draft.scenes.map((item) => ({
                        ...item, choices: item.choices?.filter((entry) => entry.id !== choice.id).map((entry) => entry.requiresChoiceId === choice.id ? { ...entry, requiresChoiceId: undefined } : entry),
                      })) })}>Remove choice</Button></div>
                    </div>)}
                    {!scene.choices?.length && <small className="muted">Add a choice to record an outcome or reveal a later branch.</small>}
                  </section>
                  <div className="btn-row">
                    <Button tone="danger" onClick={() => remove(scene.id)}>Remove from outline</Button>
                  </div>
                </div>
              </details>
            )}
          </PrepOrder>}
          {area === 'characters' && <PrepOrder entries={draft.characters} noun="character" busy={busy}
            filter={query.trim() ? character => matching(character.name) : undefined}
            onReorder={characters => setDraft(previous => ({ ...previous, characters }))}>
            {character => <details className="editor-item" data-prep-target={initialId === character.id ? '' : undefined} open={newItem === character.id || initialId === character.id ? true : undefined}>
              <summary>{character.name} <span className="tag">{character.kind === 'player' ? 'Player character' : character.kind === 'npc' ? 'NPC' : 'Enemy'}</span></summary>
              <div className="editor-item-body character-card">
                <div className="character-card-fields">
                  <div className="grid grid--2">
                    <Field label="Character name"><input required value={character.name} onChange={(event) => updateCharacter({ ...character, name: event.target.value })} /></Field>
                    <Field label="Role">
                      <select value={character.kind} onChange={(event) => updateCharacter({ ...character, kind: event.target.value as Character['kind'] })}>
                        <option value="player">Player character</option><option value="npc">NPC</option><option value="enemy">Enemy</option>
                      </select>
                    </Field>
                  </div>
                  {character.kind === 'player' && <Field label="Player"><input value={character.player ?? ''} onChange={(event) => updateCharacter({ ...character, player: event.target.value })} /></Field>}
                  <Field label="Description"><textarea value={character.description} onChange={(event) => updateCharacter({ ...character, description: event.target.value })} /></Field>
                  <Field label="Dialogue or prompts"><textarea value={character.dialogue} onChange={(event) => updateCharacter({ ...character, dialogue: event.target.value })} /></Field>
                  {assetSelect(character.assetId, (assetId) => updateCharacter({ ...character, assetId }))}
                  <CharacterSetupEditor character={character} roster={draft.characters} fields={draft.characterFields} onChange={updateCharacter} />
                  <Button tone="danger" onClick={() => remove(character.id)}>Remove character</Button>
                </div>
                <CharacterImage
                  key={character.assetId ?? ''}
                  source={character.assetId ? assetUrl(campaign.id, character.assetId) : undefined}
                  name={character.name}
                />
              </div>
            </details>}
          </PrepOrder>}
          {area === 'rules' && <PrepOrder entries={draft.rules} noun="rule" busy={busy}
            filter={query.trim() ? rule => matching(rule.name) : undefined}
            onReorder={rules => setDraft(previous => ({ ...previous, rules }))}>
            {rule => <details className="editor-item" data-prep-target={initialId === rule.id ? '' : undefined} open={newItem === rule.id || initialId === rule.id ? true : undefined}>
              <summary>{rule.name}</summary>
              <div className="editor-item-body">
                <Field label="Rule name"><input required value={rule.name} onChange={(event) => updateRule({ ...rule, name: event.target.value })} /></Field>
                <RichField label="Rule text" text={rule.text} html={rule.rich} rules={draft.rules} sectionHeadings
                  onChange={(text, rich) => updateRule({ ...rule, text, rich })} />
                <Button tone="danger" onClick={() => remove(rule.id)}>Remove rule</Button>
              </div>
            </details>}
          </PrepOrder>}
        </>}
      </fieldset>
      {changed && <div className="btn-row editor-sticky">
        {routeFlowChanged && <small className="scene-order-warning" role="status">
          This order changes which optional routes are offered or where they continue in Live Session.
        </small>}
        <Button tone="primary" type="submit" disabled={busy}>Save changes</Button>
        <Button disabled={busy} onClick={() => { setDraft(editable(campaign)); setSuccessFaces(campaign.dice.successFaces.join(', ')); setLocalError(''); setFieldError(undefined); }}>Discard draft</Button>
      </div>}
    </form>
  </>;
}
