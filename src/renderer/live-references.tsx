import { type ReactNode, useState } from 'react';
import type { Asset, Campaign, Character, CharacterFieldDefinition, Session } from '../shared/model';
import { getSceneImages } from '../shared/scene-references';
import { CharacterSetupSummary } from './character-setup';
import { ImageSurface, targetName } from './images';
import { RichText } from './rich-text';
import { assetUrl, Button, Dialog, Field } from './ui';

type Prep = NonNullable<Session['prep']>;

function ReferenceDialog({ title, onClose, visual, children }: {
  title: string;
  onClose: () => void;
  visual?: ReactNode;
  children: ReactNode;
}) {
  return <Dialog label={title} onClose={onClose} className="live-reference-dialog">
    <div className="live-reference-layout">
      <div className="row row--spread live-reference-heading">
        <h2>{title}</h2>
        <Button tone="ghost" autoFocus onClick={onClose}>Close ×</Button>
      </div>
      <div className={`live-reference-body${visual ? ' live-reference-body--split' : ''}`}>
        {visual}
        <section className="live-reference-details" tabIndex={0} aria-label="Reference details">
          {children}
        </section>
      </div>
    </div>
  </Dialog>;
}

function Portrait({ asset, campaignId, name }: { asset: Asset; campaignId: string; name: string }) {
  const [unavailable, setUnavailable] = useState(false);
  return <div className="live-reference-portrait">
    {unavailable ? <p className="muted">Portrait unavailable</p>
      : <img src={assetUrl(campaignId, asset.id)} alt={name} onError={() => setUnavailable(true)} />}
  </div>;
}

export function LiveCharacterDialog({ character, campaign, roster, fields, session, onClose }: {
  character: Character;
  campaign: Campaign;
  roster: Character[];
  fields?: CharacterFieldDefinition[];
  session: Session;
  onClose: () => void;
}) {
  const portrait = campaign.assets.find(asset => asset.id === character.assetId);
  const tao = session.tao?.[character.id];
  return <ReferenceDialog title={character.name} onClose={onClose}
    visual={portrait && <Portrait key={portrait.id} asset={portrait} campaignId={campaign.id} name={character.name} />}>
    {portrait?.description && <section className="stack" aria-label="Portrait description">
      <h3>Portrait description</h3>
      <p className="preserve-lines">{portrait.description}</p>
    </section>}
    {character.player && <p className="muted">Played by {character.player}</p>}
    {character.description && <p className="preserve-lines">{character.description}</p>}
    {tao && <p className="muted">Tao uses: {tao.uses} · Mutation stage {tao.stage}</p>}
    <CharacterSetupSummary character={character} roster={roster} fields={fields} />
    {character.dialogue && <p className="preserve-lines muted">{character.dialogue}</p>}
    {!character.description && !character.dialogue && !character.setup && !character.player && !tao && !portrait?.description &&
      <p className="muted">No character details yet.</p>}
  </ReferenceDialog>;
}

export function LiveMapDialog({ campaign, prep, sceneId, onClose }: {
  campaign: Campaign;
  prep: Prep;
  sceneId: string;
  onClose: () => void;
}) {
  const current = prep.scenes.find(scene => scene.id === sceneId);
  const references = [...(current ? getSceneImages(current) : []), ...prep.scenes.flatMap(getSceneImages)];
  const ids = new Set(references.filter(reference => reference.role === 'Map').map(reference => reference.assetId));
  const maps = [...ids].flatMap(id => campaign.assets.find(asset => asset.id === id) ?? []);
  const [mapId, setMapId] = useState<string>();
  const [hotspotId, setHotspotId] = useState<string>();
  const map = maps.find(item => item.id === mapId) ?? maps[0];
  const selected = map?.hotspots.find(hotspot => hotspot.id === hotspotId);
  const target = selected?.target;
  const linkedScene = target?.kind === 'scene' ? prep.scenes.find(scene => scene.id === target.id) : undefined;
  const linkedRule = target?.kind === 'rule' ? prep.rules.find(rule => rule.id === target.id) : undefined;
  const linkedCharacter = target?.kind === 'character' ? prep.characters.find(character => character.id === target.id) : undefined;
  return <ReferenceDialog title={map?.name ?? 'Map'} onClose={onClose} visual={map &&
    <ImageSurface key={map.id} fit campaignId={campaign.id} asset={map} selectedId={hotspotId} onSelect={setHotspotId} />}>
    {!map && <p className="muted">Attach an image with the Map role in Adventure Setup.</p>}
    {maps.length > 1 && <Field label="Map">
      <select value={map?.id} onChange={event => { setMapId(event.target.value); setHotspotId(undefined); }}>
        {maps.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
    </Field>}
    {map?.description && <p className="muted preserve-lines">{map.description}</p>}
    {map && map.hotspots.length > 0 && <div className="hotspot-list" role="group" aria-label="Map hotspots">
      {map.hotspots.map(hotspot => <Button key={hotspot.id} aria-pressed={selected?.id === hotspot.id}
        tone={selected?.id === hotspot.id ? 'primary' : undefined} onClick={() => setHotspotId(hotspot.id)}>{hotspot.name}</Button>)}
    </div>}
    {selected && <div className="stack live-map-selection">
      <h3>{selected.name}</h3>
      {selected.note && <p className="preserve-lines">{selected.note}</p>}
      {target && <div>
        <h4>{targetName({ ...campaign, ...prep }, target) || 'Reference unavailable'}</h4>
        {linkedScene && <RichText text={linkedScene.description} html={linkedScene.rich?.description} />}
        {linkedRule && <RichText text={linkedRule.text} html={linkedRule.rich} />}
        {linkedCharacter && <p className="preserve-lines">{linkedCharacter.description}</p>}
      </div>}
    </div>}
  </ReferenceDialog>;
}
