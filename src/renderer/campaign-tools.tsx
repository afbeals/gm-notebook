import { getSceneImages } from '../shared/scene-references';
import { useState } from 'react';
import type { Campaign } from '../shared/model';
import { assetUrl, Button, Dialog, Field } from './ui';

export type SearchArea = 'scenes' | 'characters' | 'rules' | 'assets' | 'review';

type SearchResult = {
  id: string;
  area: SearchArea;
  title: string;
  text: string;
  label: string;
};

function campaignResults(campaign: Campaign): SearchResult[] {
  const sessions = campaign.session ? [...campaign.history, campaign.session] : campaign.history;
  return [
    ...campaign.scenes.map((item): SearchResult => ({
      id: item.id, area: 'scenes', title: item.name, text: [item.description, item.cue, ...item.steps].filter(Boolean).join('\n'), label: 'Scene',
    })),
    ...campaign.characters.map((item): SearchResult => ({
      id: item.id, area: 'characters', title: item.name, text: [item.description, item.player, item.dialogue].filter(Boolean).join('\n'),
      label: item.kind === 'player' ? 'Player character' : item.kind === 'npc' ? 'NPC' : 'Enemy',
    })),
    ...campaign.rules.map((item): SearchResult => ({ id: item.id, area: 'rules', title: item.name, text: item.text, label: 'Rule' })),
    ...campaign.assets.map((item): SearchResult => ({
      id: item.id, area: 'assets', title: item.name, text: [item.description, ...item.hotspots.flatMap((hotspot) => [hotspot.name, hotspot.note])].filter(Boolean).join('\n'), label: 'Image',
    })),
    ...sessions.flatMap((session) => session.journal.map((entry): SearchResult => ({
      id: session.id, area: 'review', title: entry.text.trim().split('\n')[0].slice(0, 100), text: entry.text,
      label: `Journal · ${new Date(entry.at).toLocaleDateString()}`,
    }))),
  ];
}

export function CampaignSearch({ campaign, onClose, onOpen }: {
  campaign: Campaign;
  onClose: () => void;
  onOpen: (area: SearchArea, id: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<SearchArea | ''>('');
  const terms = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const results = terms.length ? campaignResults(campaign).filter(({ area, title, text }) => {
    const content = `${title} ${text}`.toLocaleLowerCase();
    return (!category || area === category) && terms.every((term) => content.includes(term));
  }) : [];

  return <Dialog label="Search campaign" onClose={onClose}>
    <div className="stack">
      <h2>Search campaign</h2>
      <Field label="Search this notebook"><input type="search" autoFocus value={query} onChange={(event) => setQuery(event.target.value)} /></Field>
      <Field label="Filter">
        <select value={category} onChange={(event) => setCategory(event.target.value as typeof category)}>
          <option value="">All entries</option>
          <option value="scenes">Scenes</option><option value="characters">Characters</option><option value="rules">Rules</option>
          <option value="assets">Images</option><option value="review">Journal</option>
        </select>
      </Field>
      {terms.length > 0 && <section className="stack" aria-label="Search results">
        <p className="muted" role="status">{results.length} {results.length === 1 ? 'result' : 'results'}</p>
        {results.slice(0, 30).map((item, index) => <details className="editor-item" key={`${item.area}:${item.id}:${index}`}>
          <summary>{item.title} <span className="tag">{item.label}</span></summary>
          <div className="editor-item-body">
            {item.text && <p className="preserve-lines">{item.text}</p>}
            <div className="btn-row"><Button onClick={() => onOpen(item.area, item.id)}>{item.area === 'review' ? 'Open session review' : 'Open in prep'}</Button></div>
          </div>
        </details>)}
        {results.length > 30 && <p className="muted">Narrow your search to see more specific matches.</p>}
      </section>}
      <div className="btn-row"><Button onClick={onClose}>Close</Button></div>
    </div>
  </Dialog>;
}

type Finding = { text: string; area: SearchArea; id?: string };

function checkReferences(campaign: Campaign): Finding[] {
  const findings: Finding[] = [];
  const scenes = new Set(campaign.scenes.map(({ id }) => id));
  const characters = new Set(campaign.characters.map(({ id }) => id));
  const rules = new Set(campaign.rules.map(({ id }) => id));
  const assetIds = new Set(campaign.assets.map(({ id }) => id));
  const choices = new Set(campaign.scenes.flatMap(({ choices }) => choices ?? []).map(({ id }) => id));

  if (!scenes.size) findings.push({ area: 'scenes', text: 'Prepare a scene before starting a session.' });
  if (campaign.dice.mode === 'individual' && !campaign.characters.some(({ kind }) => kind === 'player')) {
    findings.push({ area: 'characters', text: 'Individual dice pools need at least one player character.' });
  }

  for (const scene of campaign.scenes) {
    const addFinding = (message: string) => findings.push({ area: 'scenes', id: scene.id, text: `${scene.name} · ${message}` });
    for (const image of getSceneImages(scene)) {
      if (!assetIds.has(image.assetId)) addFinding(`A linked ${image.role.toLowerCase()} image is missing from the asset library.`);
    }
    if (scene.characterIds?.some(id => !characters.has(id))) addFinding('A linked character is missing from the roster.');
    for (const choice of scene.choices ?? []) {
      if (choice.targetSceneId && !scenes.has(choice.targetSceneId)) addFinding(`${choice.label} leads to a missing scene.`);
      if (choice.requiresChoiceId && !choices.has(choice.requiresChoiceId)) addFinding(`${choice.label} depends on a missing choice.`);
    }
  }
  for (const character of campaign.characters) {
    if (character.assetId && !assetIds.has(character.assetId)) {
      findings.push({ area: 'characters', id: character.id, text: `${character.name} · The linked image is missing from the asset library.` });
    }
  }
  for (const asset of campaign.assets) {
    for (const hotspot of asset.hotspots) {
      if (!hotspot.target) continue;
      const references = hotspot.target.kind === 'scene' ? scenes : hotspot.target.kind === 'rule' ? rules : characters;
      if (!references.has(hotspot.target.id)) {
        findings.push({ area: 'assets', id: asset.id, text: `${asset.name} · The ${hotspot.name} hotspot links to a missing reference.` });
      }
    }
  }
  return findings;
}

function imageExists(url: string) {
  return new Promise<boolean>((resolve) => {
    const image = new Image();
    image.onload = () => resolve(true);
    image.onerror = () => resolve(false);
    image.src = url;
  });
}

export function AdventureCheck({ campaign, onClose, onOpen }: {
  campaign: Campaign;
  onClose: () => void;
  onOpen: (area: SearchArea, id?: string) => void;
}) {
  const [findings, setFindings] = useState<Finding[]>();
  const [pending, setPending] = useState(false);

  async function check() {
    setPending(true);
    const next = checkReferences(campaign);
    const assets = campaign.assets;
    for (let index = 0; index < assets.length; index += 4) {
      const results = await Promise.all(assets.slice(index, index + 4).map(async (asset) => {
        const exists = await imageExists(assetUrl(campaign.id, asset.id));
        return exists ? undefined : { area: 'assets' as const, id: asset.id, text: `${asset.name} · The source file is unavailable.` };
      }));
      for (const finding of results) if (finding) next.push(finding);
    }
    setFindings(next);
    setPending(false);
  }

  return <Dialog label="Check adventure" onClose={onClose}>
    <div className="stack">
      <h2>Check adventure</h2>
      <p className="muted">Look for missing images and broken scene, choice, or hotspot links before the session.</p>
      {findings && !pending && <div className="stack">
        <p role="status">{findings.length ? `${findings.length} ${findings.length === 1 ? 'item' : 'items'} to review` : 'No gaps found.'}</p>
        {findings.map((finding, index) => <div className="card" key={index}>
          <p>{finding.text}</p>
          <Button onClick={() => onOpen(finding.area, finding.id)}>Open for repair</Button>
        </div>)}
      </div>}
      <div className="btn-row">
        <Button tone="primary" disabled={pending} onClick={() => void check()}>{pending ? 'Checking…' : findings ? 'Check again' : 'Check now'}</Button>
        <Button onClick={onClose}>{findings?.length ? 'Keep prepping' : 'Close'}</Button>
      </div>
    </div>
  </Dialog>;
}
