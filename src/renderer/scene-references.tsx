import { useState } from 'react';
import type { Asset, Character, Scene, SceneImage, SceneImageRole } from '../shared/model';
import { sceneImageRoles } from '../shared/model';
import { getSceneImages } from '../shared/scene-references';
import { assetUrl, Button, Field } from './ui';

const rosterRole = { player: 'Player character', npc: 'NPC', enemy: 'Enemy' };

function ImagePreview({ campaignId, asset }: { campaignId: string; asset: Asset }) {
  const [unavailable, setUnavailable] = useState(false);
  return <div className="scene-reference-preview">
    {unavailable
      ? <span className="scene-reference-thumbnail muted">Unavailable</span>
      : <img className="scene-reference-thumbnail" src={assetUrl(campaignId, asset.id)} alt="" onError={() => setUnavailable(true)} />}
    <div className="scene-reference-text">
      <strong>{asset.name}</strong>
      {asset.description && <p className="muted preserve-lines">{asset.description}</p>}
    </div>
  </div>;
}

export function SceneReferences({ campaignId, scene, assets, roster, onChange }: {
  campaignId: string;
  scene: Scene;
  assets: Asset[];
  roster: Character[];
  onChange: (scene: Scene) => void;
}) {
  const [candidateId, setCandidateId] = useState('');
  const images = getSceneImages(scene);
  const linked = scene.characterIds ?? [];
  const objects = scene.objects ?? [];
  const otherImages = assets.filter(asset => !images.some(image => image.assetId === asset.id));
  const candidate = otherImages.find(asset => asset.id === candidateId);
  const otherCharacters = roster.filter(character => !linked.includes(character.id));

  function setImages(next: SceneImage[]) {
    onChange({ ...scene, images: next, assetId: undefined });
  }

  return <section className="card card--raised stack">
    <h3>Scene references</h3>
    <div className="stack">
      <h4>Images</h4>
      <Field label="Image to attach" hint="The primary image opens first in Live Session.">
        <select value={candidate?.id ?? ''} disabled={!otherImages.length} onChange={event => setCandidateId(event.target.value)}>
          <option value="">{!assets.length ? 'Import images in Assets & cards' : otherImages.length ? 'Choose an image' : 'All campaign images are attached'}</option>
          {otherImages.map(asset => <option key={asset.id} value={asset.id}>{asset.name}</option>)}
        </select>
      </Field>
      {candidate && <div className="live-step stack">
        <ImagePreview key={candidate.fileName} campaignId={campaignId} asset={candidate} />
        <div className="btn-row">
          <Button onClick={() => {
            setImages([...images, { assetId: candidate.id, role: 'Other' }]);
            setCandidateId('');
          }}>Attach image</Button>
        </div>
      </div>}
      {images.map((image, index) => {
        const asset = assets.find(entry => entry.id === image.assetId);
        const name = asset?.name ?? 'Missing image';
        return <div className="live-step stack" key={image.assetId}>
          <div className="row row--wrap row--spread">
            {asset ? <ImagePreview key={asset.fileName} campaignId={campaignId} asset={asset} /> : <strong>{name}</strong>}
            {index === 0 && <span className="tag tag--active">Primary</span>}
          </div>
          <Field label={`Category for ${name}`}>
            <select value={image.role} onChange={event => {
              const role = event.target.value as SceneImageRole;
              setImages(images.map(entry => entry.assetId === image.assetId ? { ...entry, role } : entry));
            }}>
              {sceneImageRoles.map(role => <option key={role}>{role}</option>)}
            </select>
          </Field>
          <div className="btn-row">
            {index > 0 && <Button onClick={() => setImages([image, ...images.filter(entry => entry.assetId !== image.assetId)])}>Make primary</Button>}
            <Button tone="ghost" aria-label={`Remove ${name} from scene`} onClick={() => setImages(images.filter(entry => entry.assetId !== image.assetId))}>Remove image</Button>
          </div>
        </div>;
      })}
    </div>
    <div className="stack">
      <h4>Characters and enemies</h4>
      <Field label="Link a character" hint="Linked characters appear in the current scene’s live references.">
        <select value="" disabled={!otherCharacters.length} onChange={event => {
          if (event.target.value) onChange({ ...scene, characterIds: [...linked, event.target.value] });
        }}>
          <option value="">{roster.length ? 'Choose from the roster' : 'Add characters to the roster first'}</option>
          {otherCharacters.map(character => <option key={character.id} value={character.id}>{character.name} · {rosterRole[character.kind]}</option>)}
        </select>
      </Field>
      {linked.map(id => {
        const character = roster.find(entry => entry.id === id);
        const name = character?.name ?? 'Missing character';
        return <div className="row row--wrap row--spread" key={id}>
          <span>{name}{character && ` · ${rosterRole[character.kind]}`}</span>
          <Button tone="ghost" aria-label={`Unlink ${name} from scene`} onClick={() => onChange({ ...scene, characterIds: linked.filter(entry => entry !== id) })}>Unlink</Button>
        </div>;
      })}
    </div>
    <div className="stack">
      <div className="section-title">
        <h4>Items and treasure</h4>
        <Button onClick={() => onChange({ ...scene, objects: [...objects, { id: crypto.randomUUID(), name: 'Untitled item', kind: 'Item', notes: '' }] })}>Add item</Button>
      </div>
      {objects.map(item => <div className="live-step stack" key={item.id}>
        <div className="grid grid--2">
          <Field label="Item name"><input required maxLength={160} value={item.name} onChange={event => onChange({
            ...scene, objects: objects.map(entry => entry.id === item.id ? { ...entry, name: event.target.value } : entry),
          })} /></Field>
          <Field label="Type"><select value={item.kind} onChange={event => {
            const kind = event.target.value === 'Treasure' ? 'Treasure' : 'Item';
            onChange({ ...scene, objects: objects.map(entry => entry.id === item.id ? { ...entry, kind } : entry) });
          }}><option>Item</option><option>Treasure</option></select></Field>
        </div>
        <Field label="GM notes"><textarea value={item.notes} onChange={event => onChange({
          ...scene, objects: objects.map(entry => entry.id === item.id ? { ...entry, notes: event.target.value } : entry),
        })} /></Field>
        <Button tone="ghost" aria-label={`Remove ${item.name} from scene`} onClick={() => onChange({ ...scene, objects: objects.filter(entry => entry.id !== item.id) })}>Remove item</Button>
      </div>)}
    </div>
  </section>;
}
