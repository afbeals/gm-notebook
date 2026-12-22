import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, MouseEvent, PointerEvent } from 'react';
import type { Asset, Campaign, Hotspot, Point } from '../shared/model';
import { assetUrl, Button, Empty, Field, PageHeading } from './ui';

export type Target = NonNullable<Hotspot['target']>;
type Drawing = { kind: 'pin' | 'region'; onPoint: (point: Point) => void; points: Point[] };

function center(points: Point[]): Point {
  if (!points.length) return { x: .5, y: .5 };
  const sum = points.reduce((value, point) => ({ x: value.x + point.x, y: value.y + point.y }), { x: 0, y: 0 });
  return { x: sum.x / points.length, y: sum.y / points.length };
}

export function ImageSurface({ campaignId, asset, selectedId, onSelect, drawing, fit = false }: {
  campaignId: string;
  asset: Asset;
  selectedId?: string;
  onSelect: (id: string) => void;
  drawing?: Drawing;
  fit?: boolean;
}) {
  const [zoom, setZoom] = useState(1);
  const [ratio, setRatio] = useState(1);
  const [missing, setMissing] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const zoomCenter = useRef<Point | undefined>(undefined);
  const drag = useRef<{ id: number; x: number; y: number; top: number; left: number } | null>(null);
  const [coordinateX, setCoordinateX] = useState('50');
  const [coordinateY, setCoordinateY] = useState('50');

  useEffect(() => {
    const focus = zoomCenter.current;
    const view = viewport.current;
    const image = stage.current;
    if (!focus || !view || !image) return;
    view.scrollLeft = image.clientWidth * focus.x - view.clientWidth / 2;
    view.scrollTop = image.clientHeight * focus.y - view.clientHeight / 2;
  }, [zoom]);

  function changeZoom(next: number, point?: Point) {
    const view = viewport.current;
    const image = stage.current;
    if (!view || !image) return;
    zoomCenter.current = point ?? {
      x: (view.scrollLeft + view.clientWidth / 2) / image.clientWidth,
      y: (view.scrollTop + view.clientHeight / 2) / image.clientHeight,
    };
    if (zoom === next) {
      view.scrollLeft = image.clientWidth * zoomCenter.current.x - view.clientWidth / 2;
      view.scrollTop = image.clientHeight * zoomCenter.current.y - view.clientHeight / 2;
    } else {
      setZoom(next);
    }
  }

  function startPan(event: PointerEvent<HTMLDivElement>) {
    const view = event.currentTarget;
    if (drawing || zoom === 1 || event.button !== 0 || (event.target instanceof Element && event.target.closest('button,polygon'))) return;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, top: view.scrollTop, left: view.scrollLeft };
    view.setPointerCapture(event.pointerId);
  }

  function pan(event: PointerEvent<HTMLDivElement>) {
    const active = drag.current;
    if (!active || active.id !== event.pointerId) return;
    event.currentTarget.scrollLeft = active.left + active.x - event.clientX;
    event.currentTarget.scrollTop = active.top + active.y - event.clientY;
  }

  function addPoint(event: MouseEvent<HTMLDivElement>) {
    if (!drawing || !stage.current) return;
    const rect = stage.current.getBoundingClientRect();
    const clamp = (value: number) => Math.min(.98, Math.max(.02, value));
    drawing.onPoint({ x: clamp((event.clientX - rect.left) / rect.width), y: clamp((event.clientY - rect.top) / rect.height) });
  }

  if (missing) return <Empty title="Image unavailable">The name, description, and hotspots are still saved.</Empty>;

  const selected = asset.hotspots.find((item) => item.id === selectedId);
  return <div className={fit ? "stack image-surface--fit" : "stack"}>
    <div className="row row--wrap row--spread">
      <div className="btn-row" aria-label="Image zoom">
        <Button onClick={() => changeZoom(Math.max(1, zoom - .25))} disabled={zoom <= 1} aria-label="Zoom out">−</Button>
        <span className="tag">{Math.round(zoom * 100)}%</span>
        <Button onClick={() => changeZoom(Math.min(4, zoom + .25))} disabled={zoom >= 4} aria-label="Zoom in">+</Button>
        <Button onClick={() => changeZoom(1, { x: .5, y: .5 })} disabled={zoom === 1}>Overview</Button>
        {selected && !drawing && <Button onClick={() => changeZoom(2.5, center(selected.points))}>Focus hotspot</Button>}
      </div>
      {drawing && <small className="tag tag--active">{drawing.kind === 'pin' ? 'Click the image to place the pin' : 'Click to trace the outline'}</small>}
    </div>
    <div className={`image-viewport ${!drawing && zoom > 1 ? 'image-viewport--pan' : ''}`} ref={viewport} tabIndex={0}
      aria-label={`${asset.name} image`}
      onPointerDown={startPan} onPointerMove={pan}
      onPointerUp={() => { drag.current = null; }} onLostPointerCapture={() => { drag.current = null; }}>
      <div className="image-stage" style={fit ? { width: `min(${zoom * 100}cqw, ${zoom * ratio * 100}cqh)` } : { width: `${zoom * 100}%` }} ref={stage}>
        <img src={assetUrl(campaignId, asset.id)} alt={asset.name} draggable={false} onLoad={fit ? ({ currentTarget }) => setRatio(currentTarget.naturalWidth / currentTarget.naturalHeight) : undefined} onError={() => setMissing(true)} />
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {asset.hotspots.filter((item) => item.points.length >= 3).map((item) => <polygon key={item.id}
            points={item.points.map((point) => `${point.x * 100},${point.y * 100}`).join(' ')}
            fill={item.id === selectedId ? '#f0bc704b' : '#78f1d035'}
            stroke={item.id === selectedId ? '#f0bc70' : '#78f1d0'}
            strokeWidth="2"
            style={drawing ? { pointerEvents: 'none' } : undefined}
            onClick={() => onSelect(item.id)}
          />)}
          {drawing?.points.length ? <polyline points={drawing.points.map((point) => `${point.x * 100},${point.y * 100}`).join(' ')} stroke="#f0bc70" strokeWidth="2" fill="none" /> : null}
        </svg>
        {!drawing && asset.hotspots.map((item) => {
          const point = center(item.points);
          const style: CSSProperties = { left: `${point.x * 100}%`, top: `${point.y * 100}%` };
          return <button key={item.id} type="button" className="hotspot" aria-label={item.name} aria-pressed={selectedId === item.id}
            title={item.name} style={style} onClick={() => onSelect(item.id)}>•</button>;
        })}
        {drawing && <div className="stage-draw" onClick={addPoint} />}
      </div>
    </div>
    {drawing && <details className="editor-item">
      <summary>Enter coordinates</summary>
      <div className="editor-item-body">
        <div className="grid grid--2">
          <Field label="From left (%)"><input type="number" min={1} max={99} value={coordinateX} onChange={(event) => setCoordinateX(event.target.value)} /></Field>
          <Field label="From top (%)"><input type="number" min={1} max={99} value={coordinateY} onChange={(event) => setCoordinateY(event.target.value)} /></Field>
        </div>
        <div className="btn-row"><Button disabled={[coordinateX, coordinateY].some((value) => !value || Number(value) < 1 || Number(value) > 99)}
          onClick={() => drawing.onPoint({ x: Number(coordinateX) / 100, y: Number(coordinateY) / 100 })}>{drawing.kind === 'pin' ? 'Place pin' : 'Add point'}</Button></div>
      </div>
    </details>}
    {!fit && asset.hotspots.length > 0 && <div className="hotspot-list" aria-label="Image hotspots">
      {asset.hotspots.map((item) => <Button key={item.id} aria-pressed={selectedId === item.id} tone={selectedId === item.id ? 'primary' : undefined} onClick={() => onSelect(item.id)}>{item.name}</Button>)}
    </div>}
  </div>;
}

export function targetName(campaign: Campaign, target?: Target) {
  if (!target) return '';
  const collection = target.kind === 'scene' ? campaign.scenes : target.kind === 'rule' ? campaign.rules : campaign.characters;
  return collection.find((item) => item.id === target.id)?.name ?? '';
}

export function Assets({ campaign, maps, saving, saveAsset, importImage, replaceImage, removeImage, openTarget, initialId }: {
  campaign: Campaign;
  maps: boolean;
  saving: boolean;
  saveAsset: (asset: Asset) => Promise<Campaign | undefined>;
  importImage: () => Promise<Campaign | undefined>;
  replaceImage: (assetId: string) => Promise<Campaign | undefined>;
  removeImage: (assetId: string) => Promise<Campaign | undefined>;
  openTarget: (target: Target) => void;
  initialId?: string;
}) {
  const [activeId, setActiveId] = useState(initialId);
  const selected = campaign.assets.find((item) => item.id === activeId) ?? campaign.assets[0];

  async function onImport() {
    const current = new Set(campaign.assets.map((item) => item.id));
    const result = await importImage();
    const asset = result?.assets.find((item) => !current.has(item.id));
    if (asset) setActiveId(asset.id);
  }

  return <>
    <PageHeading title={maps ? 'Map editor' : 'Asset library'} action={
      <Button tone="primary" onClick={() => void onImport()} disabled={saving}>{maps ? 'Import map image' : 'Import image'}</Button>
    }>{maps ? 'Pick a map image and mark points of interest.' : 'Choose an image to edit its description and hotspots.'}</PageHeading>
    {selected ? <div className="asset-list">
      <div className="stack asset-picker" role="group" aria-label={maps ? 'Map images' : 'Images'}>
        {campaign.assets.map((item) => <button type="button" key={item.id} className="asset-pill" aria-pressed={selected.id === item.id}
          onClick={() => setActiveId(item.id)}>
          <img key={item.fileName} src={assetUrl(campaign.id, item.id)} alt="" />
          <span>{item.name}</span>
        </button>)}
      </div>
      <AssetEditor key={selected.id} campaign={campaign} asset={selected} busy={saving} onSave={saveAsset} onReplace={() => replaceImage(selected.id)} onRemove={() => removeImage(selected.id)} openTarget={openTarget} />
    </div> : <Empty title="No images yet" action={<Button onClick={() => void onImport()} disabled={saving}>Choose a local image</Button>}>
      Import a map, portrait, or scene reference to get started.
    </Empty>}
  </>;
}

function AssetEditor({ campaign, asset, busy, onSave, onReplace, onRemove, openTarget }: {
  campaign: Campaign;
  asset: Asset;
  busy: boolean;
  onSave: (asset: Asset) => Promise<Campaign | undefined>;
  onReplace: () => Promise<Campaign | undefined>;
  onRemove: () => Promise<Campaign | undefined>;
  openTarget: (target: Target) => void;
}) {
  const [draft, setDraft] = useState(asset);
  const [selectedId, setSelectedId] = useState<string>();
  const [drawing, setDrawing] = useState<'pin' | 'region'>();
  const [points, setPoints] = useState<Point[]>([]);
  const [editingGeometry, setEditingGeometry] = useState<string>();
  const selected = draft.hotspots.find((item) => item.id === selectedId);
  const changed = JSON.stringify(asset) !== JSON.stringify(draft);

  function finish(shape: Point[]) {
    const id = editingGeometry ?? crypto.randomUUID();
    setDraft((current) => ({ ...current, hotspots: editingGeometry
      ? current.hotspots.map((item) => item.id === id ? { ...item, points: shape } : item)
      : [...current.hotspots, { id, name: drawing === 'region' ? 'New region' : 'New pin', note: '', points: shape }]
    }));
    setDrawing(undefined);
    setPoints([]);
    setEditingGeometry(undefined);
    setSelectedId(id);
  }

  function updateHotspot(next: Hotspot) {
    setDraft((current) => ({ ...current, hotspots: current.hotspots.map((hotspot) => hotspot.id === next.id ? next : hotspot) }));
  }

  function cancelDrawing() {
    setDrawing(undefined);
    setPoints([]);
    setEditingGeometry(undefined);
  }

  async function save() {
    const result = await onSave(draft);
    const current = result?.assets.find((item) => item.id === asset.id);
    if (current) setDraft(current);
  }

  return <form className="stack" onSubmit={(event) => { event.preventDefault(); void save(); }}>
    <fieldset disabled={busy} className="stack">
      <ImageSurface key={asset.fileName} campaignId={campaign.id} asset={draft} selectedId={selectedId} onSelect={setSelectedId} drawing={drawing ? {
        kind: drawing, points, onPoint(point) {
          if (drawing === 'pin') finish([point]);
          else setPoints((current) => [...current, point]);
        },
      } : undefined} />
      <div className="btn-row">
        {drawing ? <>
          {drawing === 'region' && <Button tone="primary" disabled={points.length < 3} onClick={() => finish(points)}>Finish outline ({points.length} points)</Button>}
          {points.length > 0 && <Button onClick={() => setPoints(points.slice(0, -1))}>Remove last point</Button>}
          <Button onClick={cancelDrawing}>Cancel placement</Button>
        </> : <>
          <Button onClick={() => setDrawing('pin')}>Add pin</Button>
          <Button onClick={() => setDrawing('region')}>Outline region</Button>
        </>}
      </div>
      {selected && !drawing && <section className="card stack" aria-label="Edit hotspot">
        <h2>Edit hotspot</h2>
        <Field label="Hotspot name"><input required value={selected.name} onChange={(event) => updateHotspot({ ...selected, name: event.target.value })} /></Field>
        <Field label="Private note"><textarea value={selected.note} onChange={(event) => updateHotspot({ ...selected, note: event.target.value })} /></Field>
        <Field label="Open a related reference">
          <select value={selected.target ? `${selected.target.kind}:${selected.target.id}` : ''} onChange={(event) => {
            const [kind, id] = event.target.value.split(':');
            updateHotspot({ ...selected, target: id ? { kind: kind as Target['kind'], id } : undefined });
          }}>
            <option value="">No reference</option>
            <optgroup label="Scenes">{campaign.scenes.map((item) => <option key={item.id} value={`scene:${item.id}`}>{item.name}</option>)}</optgroup>
            <optgroup label="Characters">{campaign.characters.map((item) => <option key={item.id} value={`character:${item.id}`}>{item.name}</option>)}</optgroup>
            <optgroup label="Rules">{campaign.rules.map((item) => <option key={item.id} value={`rule:${item.id}`}>{item.name}</option>)}</optgroup>
          </select>
        </Field>
        <div className="btn-row">
          {selected.target && targetName(campaign, selected.target) && <Button onClick={() => { if (selected.target) openTarget(selected.target); }}>Open reference</Button>}
          <Button onClick={() => { setEditingGeometry(selected.id); setDrawing(selected.points.length === 1 ? 'pin' : 'region'); }}>
            {selected.points.length === 1 ? 'Move pin' : 'Redraw outline'}
          </Button>
          <Button tone="danger" onClick={() => { setDraft({ ...draft, hotspots: draft.hotspots.filter((item) => item.id !== selectedId) }); setSelectedId(undefined); }}>Remove hotspot</Button>
        </div>
      </section>}
      <section className="card stack">
        <div className="section-title"><h2>Image details</h2><Button disabled={changed || Boolean(drawing)} onClick={async () => {
          const result = await onReplace();
          const updated = result?.assets.find((item) => item.id === asset.id);
          if (updated) setDraft(updated);
        }}>Replace image</Button></div>
        <Field label="Name"><input required value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></Field>
        <Field label="Description"><textarea value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} /></Field>
      </section>
    </fieldset>
    {changed && <div className="btn-row editor-sticky">
      <Button tone="primary" type="submit" disabled={busy || Boolean(drawing)}>Save image changes</Button>
      <Button tone="danger" disabled={busy || Boolean(drawing)} onClick={() => void onRemove()}>Remove image</Button>
      <Button disabled={busy} onClick={() => { setDraft(asset); setSelectedId(undefined); cancelDrawing(); }}>Discard draft</Button>
    </div>}
  </form>;
}
