import { useEffect, useRef, useState } from 'react';
import type { Campaign, GameplayCommand, JournalEntry, Session } from '../shared/model';
import { getPacingClock, pacingElapsedMs } from '../shared/pacing-clock';
import { getFirstScene, getNeighborScene, getOptionalRouteChoices } from '../shared/scene-order';
import { getSceneImages } from '../shared/scene-references';
import { LiveCharacterDialog, LiveMapDialog } from './live-references';
import { ClashPanel, PoolAdjustment } from './clashes';
import { EncounterPanel, RouteProgress } from './encounters';
import { AdvancedPlay } from './advanced-play';
import { LiveAddenda } from './live-addenda';
import { ImageSurface, targetName } from './images';
import type { Target } from './images';
import { exactRuleSection, RichText, type RuleReference } from './rich-text';
import { assetUrl, Button, Dialog, Empty, Field } from './ui';

type Play = (command: GameplayCommand) => Promise<Campaign | undefined>;
type Panel = 'characters' | 'cue' | 'roll' | 'capture' | 'tools' | 'addenda' | 'clash' | 'pool' | 'encounter';
const liveTabs = [
  { id: 'scene', label: 'Scene' },
  { id: 'table', label: 'At the table' },
  { id: 'references', label: 'References' },
  { id: 'journal', label: 'Journal' },
] as const;
type LiveTab = (typeof liveTabs)[number]['id'];

const roleLabel = { player: 'PC', npc: 'NPC', enemy: 'Enemy' } as const;

function elapsed(milliseconds: number) {
  const seconds = Math.floor(milliseconds / 1000);
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

export function Journal({ items, prepared }: { items: JournalEntry[]; prepared?: Session["prep"] }) {
  if (!items.length) return <p className="muted">Your session entries will appear here.</p>;
  return <ol className="journal">
    {[...items].reverse().map((entry) => <li key={entry.id}>
      <div className="row row--spread"><span className="tag">{entry.kind}</span><time dateTime={entry.at}>{new Date(entry.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time></div>
      <p className="preserve-lines">{entry.text}</p>
      {prepared && entry.kind === 'addendum' && entry.target && <details>
        <summary>Compare with prepared version</summary>
        <div className="grid grid--2">
          <div className="card"><h3>Prepared at session start</h3><p className="preserve-lines">{preparedText(prepared, entry.target)}</p></div>
          <div className="card"><h3>Session addendum</h3><p className="preserve-lines">{entry.text}</p></div>
        </div>
      </details>}
    </li>)}
  </ol>;
}

function preparedText(prepared: NonNullable<Session['prep']>, target: NonNullable<JournalEntry['target']>) {
  if (target.kind === 'rule') return prepared.rules.find((item) => item.id === target.id)?.text || 'No prepared rule text.';
  const scene = prepared.scenes.find((item) => item.id === target.id);
  return scene ? [scene.description, scene.cue, ...scene.steps].filter(Boolean).join('\n\n') || 'No prepared scene text.' : 'Prepared scene unavailable.';
}

export function Live({ campaign, busy, play, onPrepare, onEnded, error }: {
  campaign: Campaign;
  busy: boolean;
  play: Play;
  onPrepare: () => void;
  onEnded: () => void;
  error: string;
}) {
  const session = campaign.session;
  const firstScene = getFirstScene(campaign.scenes);
  if (!session) return <Empty title="Your table is ready" action={firstScene
    ? <Button tone="primary" disabled={busy} onClick={() => void play({ type: 'start' })}>{campaign.history.length ? 'Start a fresh run' : 'Start session'}</Button>
    : <Button tone="primary" onClick={onPrepare}>Prepare a scene</Button>}>
    {firstScene ? `Start with ${firstScene.name}.` : 'Add a scene to your adventure before you start.'}
  </Empty>;

  return <ActiveLive key={session.id} campaign={campaign} session={session} busy={busy} play={play} onEnded={onEnded} error={error} />;
}

function ActiveLive({ campaign, session, busy, play, onEnded, error }: {
  campaign: Campaign;
  session: Session;
  busy: boolean;
  play: Play;
  onEnded: () => void;
  error: string;
}) {
  const prep = session.prep ?? campaign;
  const currentIndex = prep.scenes.findIndex((scene) => scene.id === session.sceneId);
  const scene = prep.scenes[currentIndex];
  const [tab, setTab] = useState<LiveTab>('scene');
  const [detail, setDetail] = useState<Panel>();
  const panel = detail ?? (tab === 'references' || tab === 'journal' ? tab : undefined);
  const [compact, setCompact] = useState(false);
  const [referenceModal, setReferenceModal] = useState<{ kind: 'character'; id: string } | { kind: 'map' }>();
  const [target, setTarget] = useState<Target>();
  const [ruleReference, setRuleReference] = useState<RuleReference & { useLatestRules: boolean }>();
  const [originalNotesSceneId, setOriginalNotesSceneId] = useState<string>();
  const [imageChoice, setImageChoice] = useState<{ sceneId: string; assetId: string }>();
  const [hotspotId, setHotspotId] = useState<string>();
  const [note, setNote] = useState('');
  const [noteCharacter, setNoteCharacter] = useState('');
  const [confirm, setConfirm] = useState<'end' | 'undo'>();
  const [routePickerOpen, setRoutePickerOpen] = useState(false);
  const [now, setNow] = useState(Date.now);
  const modalOpener = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Partial<Record<LiveTab, HTMLButtonElement | null>>>({});
  const originatingControl = useRef<HTMLElement | null>(null);
  const referenceReturn = useRef<{ element: HTMLButtonElement; scroll: number }>(null);
  const referenceHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!panelRef.current) return;
    panelRef.current.scrollTop = 0;
    if (detail) panelRef.current.focus();
  }, [tab, detail, session.sceneId]);

  function selectTab(next: LiveTab) {
    setTab(next);
    setDetail(undefined);
    setTarget(undefined);
    setRuleReference(undefined);
    referenceReturn.current = null;
  }

  function openRuleReference(reference: RuleReference, control: HTMLButtonElement, useLatestRules = false) {
    referenceReturn.current ??= {
      element: control,
      scroll: panelRef.current?.scrollTop ?? 0,
    };
    setRuleReference({ ...reference, useLatestRules });
    requestAnimationFrame(() => {
      if (panelRef.current) panelRef.current.scrollTop = 0;
      referenceHeading.current?.focus({ preventScroll: true });
    });
  }

  function closeRuleReference() {
    const returning = referenceReturn.current;
    referenceReturn.current = null;
    setRuleReference(undefined);
    requestAnimationFrame(() => {
      if (returning?.element?.isConnected) returning.element.focus({ preventScroll: true });
      if (panelRef.current) panelRef.current.scrollTop = returning?.scroll ?? 0;
    });
  }

  function openPanel(next: Panel) {
    setRuleReference(undefined);
    referenceReturn.current = null;
    originatingControl.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setDetail(next);
  }

  function closePanel() {
    const source = originatingControl.current;
    setDetail(undefined);
    requestAnimationFrame(() => {
      if (source?.isConnected) source.focus();
      else tabRefs.current[tab]?.focus();
    });
  }

  async function moveThroughStory(direction: 'next' | 'back') {
    const result = await play({ type: direction });
    if (!result?.session) return;
    selectTab('scene');
    if (result.session.sceneId === session.sceneId) {
      requestAnimationFrame(() => {
        panelRef.current?.querySelector('[data-current-reveal]')?.scrollIntoView({ block: 'nearest' });
      });
    }
  }

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || confirm || routePickerOpen || referenceModal || event.repeat) return;
      if (event.key === 'Escape' && (ruleReference || detail)) {
        event.preventDefault();
        if (ruleReference) closeRuleReference();
        else closePanel();
        return;
      }
      const control = event.target;
      if (control instanceof HTMLElement && control.closest('input,textarea,select,button,[contenteditable]')) return;
      const key = event.key.toLowerCase();
      if (key === 'c' || key === 'r') {
        openPanel(key === 'c' ? 'characters' : 'roll');
        event.preventDefault();
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [detail, tab, confirm, routePickerOpen, ruleReference, referenceModal]);

  if (!scene) return <p className="error" role="alert">The current scene is unavailable in this session.</p>;
  const images = getSceneImages(scene).flatMap(reference => {
    const image = campaign.assets.find(item => item.id === reference.assetId);
    return image ? [{ image, role: reference.role }] : [];
  });
  const asset = (images.find(({ image }) => imageChoice?.sceneId === scene.id && imageChoice.assetId === image.id) ?? images[0])?.image;
  const cast = prep.characters.filter(character => scene.characterIds?.includes(character.id));
  const hotspot = imageChoice?.sceneId === scene.id && imageChoice.assetId === asset?.id
    ? asset?.hotspots.find(item => item.id === hotspotId)
    : undefined;
  const hasStep = session.step < scene.steps.length - 1;
  const nextRequiredScene = getNeighborScene(prep.scenes, currentIndex, 1, session.revealed);
  const routeChoices = getOptionalRouteChoices(prep.scenes, currentIndex, session.choiceIds);
  const offersRoutes = routeChoices.length > 0;
  const inOptionalRoute = Boolean(scene.optional && offersRoutes);
  const onwardChoice = inOptionalRoute && nextRequiredScene
    ? scene.choices?.find(choice => choice.targetSceneId === nextRequiredScene.id
        && (!choice.requiresChoiceId || session.choiceIds?.includes(choice.requiresChoiceId)))
    : undefined;
  const canNext = hasStep || offersRoutes || Boolean(nextRequiredScene);
  const canBack = session.step > 0 || Boolean(getNeighborScene(prep.scenes, currentIndex, -1, session.revealed));
  const revealed = scene.steps.slice(0, session.step + 1).flatMap((text, index) => text.trim() || scene.rich?.steps?.[index] ? [{ text, index }] : []);
  const linkedRule = ruleReference && (ruleReference.useLatestRules ? campaign.rules : prep.rules)
    .find(rule => rule.id === ruleReference.ruleId);
  const linkedSection = linkedRule && ruleReference?.sectionId
    ? exactRuleSection(linkedRule, ruleReference.sectionId) : undefined;
  const hasCue = Boolean(scene.cue || scene.rich?.cue);
  const savedScene = session.prep && campaign.scenes.find(item => item.id === scene.id);
  const notesDifferFromPrep = Boolean(savedScene && (
    scene.description !== savedScene.description ||
    (scene.rich?.description ?? '') !== (savedScene.rich?.description ?? '')
  ));
  const showLatestNotes = notesDifferFromPrep && originalNotesSceneId !== scene.id;
  const notesScene = showLatestNotes && savedScene ? savedScene : scene;
  const hasNotes = Boolean(notesScene.description || notesScene.rich?.description);
  const showNoteSource = notesDifferFromPrep || Boolean(session.prep && !savedScene);
  const currentGroup = session.groups?.find((item) => item.id === session.activeGroupId);
  const clock = getPacingClock(session);
  const pacingPaused = !clock.runningSince;
  const poolAction = session.latestPoolAction;
  const lastRoll = session.latestRoll;
  const actionKind = session.journal.find(entry => entry.id === poolAction?.entryId)?.kind;
  const undoLabel = actionKind === 'clash' ? 'Undo latest clash' : actionKind === 'pool' ? 'Undo pool adjustment' : 'Undo latest roll';
  const changes = poolAction?.changes ?? (lastRoll ? [lastRoll] : []);

  function openReferenceModal(reference: NonNullable<typeof referenceModal>, opener: HTMLButtonElement) {
    modalOpener.current = opener;
    setReferenceModal(reference);
  }

  function closeReferenceModal() {
    const opener = modalOpener.current;
    setReferenceModal(undefined);
    requestAnimationFrame(() => { if (opener?.isConnected) opener.focus({ preventScroll: true }); });
  }

  function openHotspotTarget(link: Target, opener: HTMLButtonElement) {
    if (link.kind === 'character' && prep.characters.some(character => character.id === link.id)) {
      openReferenceModal({ kind: 'character', id: link.id }, opener);
      return;
    }
    selectTab('references');
    setTarget(link);
    panelRef.current?.scrollTo({ top: 0 });
  }

  const modalCharacter = referenceModal?.kind === 'character'
    ? prep.characters.find(character => character.id === referenceModal.id) : undefined;
  const quickActions = <div className="btn-row">
    <Button tone="primary" onClick={() => openPanel('roll')} aria-expanded={panel === 'roll'}>Quick roll</Button>
    <Button onClick={() => openPanel('clash')} aria-expanded={panel === 'clash'}>Clashes</Button>
    <Button onClick={() => openPanel('pool')} aria-expanded={panel === 'pool'}>Adjust dice pool</Button>
    <Button onClick={() => openPanel('encounter')} aria-expanded={panel === 'encounter'}>Encounter & routes</Button>
    <Button onClick={() => openPanel('characters')} aria-expanded={panel === 'characters'}>Characters</Button>
    <Button onClick={event => openReferenceModal({ kind: 'map' }, event.currentTarget)} aria-haspopup="dialog">Map</Button>
    {hasCue && <Button onClick={() => openPanel('cue')} aria-expanded={panel === 'cue'}>Read-aloud cue</Button>}
    <Button onClick={() => openPanel('capture')} aria-expanded={panel === 'capture'}>Capture note</Button>
    <Button onClick={() => openPanel('addenda')} aria-expanded={panel === 'addenda'}>Addendum</Button>
    <Button onClick={() => openPanel('tools')} aria-expanded={panel === 'tools'}>Table tools</Button>
  </div>;

  return <div className="live-workspace">
    <div className="live-banner">
      <div>
        <p className="eyebrow">{campaign.name}{currentGroup ? ` / ${currentGroup.name}` : ''}</p>
        <strong>{scene.name}</strong>{scene.steps.length > 0 && ` · Step ${Math.min(scene.steps.length, session.step + 1)} of ${scene.steps.length}`}
      </div>
      <div className="row">
        {prep.dice.mode === 'shared' && <span className="tag tag--active">Shared · {session.pools.shared ?? 0} dice</span>}
        <div className="row live-pacing">
          <span className={`tag elapsed${pacingPaused ? ' elapsed--paused' : ''}`} aria-label={pacingPaused ? 'Session elapsed time paused' : 'Session elapsed time'}>
            {elapsed(pacingElapsedMs(clock, now))} {pacingPaused ? 'paused' : 'elapsed'}
          </span>
          <Button disabled={busy} aria-label={pacingPaused ? 'Resume session elapsed timer' : 'Pause session elapsed timer'}
            title={pacingPaused ? 'Resume now or record a live action to resume automatically' : 'Pause the elapsed timer for a break'}
            onClick={() => void play({ type: 'pacingTimer', action: pacingPaused ? 'resume' : 'pause' })}>{pacingPaused ? 'Resume' : 'Pause'}</Button>
        </div>
        <Button aria-pressed={compact} onClick={() => setCompact(!compact)}>{compact ? 'Full view' : 'Compact view'}</Button>
      </div>
    </div>
    {!compact && <div className="floating-tabs" role="group" aria-label="Live shortcuts">
      <Button tone="primary" className="floating-tab" aria-controls="live-panel" aria-expanded={panel === 'characters'}
        onClick={() => panel === 'characters' ? closePanel() : openPanel('characters')}>Characters</Button>
      <Button tone="primary" className="floating-tab" aria-haspopup="dialog"
        onClick={event => openReferenceModal({ kind: 'map' }, event.currentTarget)}>Map</Button>
    </div>}
    <div className={`live-grid ${compact ? 'live-grid--compact' : ''}`}>
      <section className="card live-visual" aria-label="Scene images and hotspots" tabIndex={0}>
        {asset ? <div className="stack">
          {images.length > 1 && <div className="scene-image-choices" role="group" aria-label="Scene images">
            {images.map(({ image, role }) => <Button key={image.id} className="scene-image-choice" aria-pressed={asset.id === image.id}
              onClick={() => {
                setImageChoice({ sceneId: scene.id, assetId: image.id });
                setHotspotId(undefined);
              }}>
              <img src={assetUrl(campaign.id, image.id)} alt="" />
              <span>{image.name}<small>{role}</small></span>
            </Button>)}
          </div>}
          <ImageSurface key={`${scene.id}:${asset.id}:${asset.fileName}`} campaignId={campaign.id} asset={asset} selectedId={hotspot?.id} onSelect={(id) => {
            setImageChoice({ sceneId: scene.id, assetId: asset.id });
            setHotspotId(id);
          }} />
          {asset.description && <p className="muted preserve-lines">{asset.description}</p>}
          {hotspot && <div className="card card--raised">
            <h3>{hotspot.name}</h3>
            {hotspot.note && <p className="preserve-lines">{hotspot.note}</p>}
            {hotspot.target && targetName(campaign, hotspot.target) &&
              <Button onClick={event => { if (hotspot.target) openHotspotTarget(hotspot.target, event.currentTarget); }}>Inspect {targetName(campaign, hotspot.target)}</Button>}
          </div>}
        </div> : <div className="live-image-empty">
          <h2>No scene image</h2>
          <p className="muted">Attach one in Adventure setup.</p>
        </div>}
      </section>
      <aside className="card live-context" aria-label="Live session tools">
        <div className="live-tabs" role="tablist" aria-label="Live session panels"
          onKeyDown={event => {
            const active = liveTabs.findIndex(item => item.id === tab);
            let next: number;
            switch (event.key) {
              case 'ArrowLeft': next = (active + liveTabs.length - 1) % liveTabs.length; break;
              case 'ArrowRight': next = (active + 1) % liveTabs.length; break;
              case 'Home': next = 0; break;
              case 'End': next = liveTabs.length - 1; break;
              default: return;
            }
            event.preventDefault();
            const id = liveTabs[next].id;
            selectTab(id);
            tabRefs.current[id]?.focus();
          }}>
          {liveTabs.map(item => <button type="button" className="btn btn--ghost" key={item.id} ref={element => { tabRefs.current[item.id] = element; }}
            role="tab" id={`live-tab-${item.id}`} aria-selected={tab === item.id}
            aria-controls="live-panel" tabIndex={tab === item.id ? 0 : -1} onClick={() => selectTab(item.id)}>{item.label}</button>)}
        </div>
        <div ref={panelRef} className="live-context-body" id="live-panel" role="tabpanel" tabIndex={0} aria-labelledby={`live-tab-${tab}`}>
          {ruleReference && <section className="stack live-panel" aria-label="Rule reference">
            <div className="btn-row row--spread live-detail-header">
              <span className="eyebrow">GM only</span>
              <Button tone="ghost" onClick={closeRuleReference}>Close reference</Button>
            </div>
            <h2 ref={referenceHeading} tabIndex={-1}>{linkedRule?.name ?? 'Reference unavailable'}</h2>
            {!linkedRule ? <p className="muted">This rule is no longer available.</p>
              : ruleReference.sectionId && !linkedSection ? <p className="muted">This section is no longer available.</p>
              : <RichText text={linkedRule.text} html={linkedSection ?? linkedRule.rich}
                  onReference={(reference, control) => openRuleReference(reference, control, ruleReference.useLatestRules)} />}
          </section>}
          <div hidden={Boolean(ruleReference)}>
            {detail && <div className="btn-row row--spread live-detail-header">
              <span className="eyebrow">GM only</span><Button tone="ghost" aria-label="Close live panel" onClick={closePanel}>Close ×</Button>
            </div>}
            {!detail && tab === 'scene' && <div className="stack live-panel">
              <h1>{scene.name}</h1>
              {(hasNotes || showNoteSource) && <div>
                {showNoteSource && <div className="row row--spread live-note-source">
                  <small className="muted">{showLatestNotes ? 'Latest saved GM notes' : 'Prepared at session start'}</small>
                  {notesDifferFromPrep && <Button tone="ghost" onClick={() => setOriginalNotesSceneId(showLatestNotes ? scene.id : undefined)}>
                    {showLatestNotes ? 'Show original notes' : 'Show latest notes'}
                  </Button>}
                </div>}
                {hasNotes
                  ? <RichText text={notesScene.description} html={notesScene.rich?.description} className="muted"
                      onReference={(reference, control) => openRuleReference(reference, control, showLatestNotes)} />
                  : <p className="muted">No GM notes in this version.</p>}
              </div>}
              {hasCue && <div className="btn-row">
                <Button onClick={() => openPanel('cue')}>Read-aloud cue</Button>
              </div>}
              {revealed.map(({ text, index }, position) => <article key={index} className="live-step"
                data-current-reveal={position === revealed.length - 1 ? '' : undefined}>
                <p className="eyebrow">Reveal {index + 1}</p>
                <RichText text={text} html={scene.rich?.steps?.[index]} onReference={openRuleReference} />
              </article>)}
              {scene.choices?.filter(choice => !choice.requiresChoiceId || session.choiceIds?.includes(choice.requiresChoiceId)).map(choice => (
                <div className="btn-row" key={choice.id}>
                  <Button disabled={busy} onClick={() => void play({ type: 'choose', choiceId: choice.id })}>{choice.label}</Button>
                  {choice.targetSceneId && <Button disabled={busy} onClick={() => void play({ type: 'choose', choiceId: choice.id, goToTarget: true })}>Record and follow</Button>}
                  {session.choiceIds?.includes(choice.id) && <span className="tag tag--active">Recorded</span>}
                </div>
              ))}
            </div>}
            {panel === 'characters' && <div className="stack live-panel">
              <h2>Characters</h2>
              <div className="live-list">
                {prep.characters.map((character) => <Button key={character.id} onClick={event => openReferenceModal({ kind: 'character', id: character.id }, event.currentTarget)} aria-haspopup="dialog">
                  {character.name} · {roleLabel[character.kind]}
                  {character.kind === 'player' && prep.dice.mode === 'individual' ? ` · ${session.pools[character.id] ?? 0} dice` : ''}
                </Button>)}
                {!prep.characters.length && <p className="muted">This session has no prepared characters.</p>}
              </div>
            </div>}
            {panel === 'cue' && <div className="live-panel"><h2>Read-aloud cue</h2><RichText text={scene.cue} html={scene.rich?.cue} className="live-cue" onReference={openRuleReference} /></div>}
            <div className="live-panel" hidden={panel !== 'roll'}><QuickRoll campaign={campaign} session={session} busy={busy} play={play} /></div>
            {panel === 'references' && <div className="stack live-panel">
              <h2>References</h2>
              {target && <div className="card card--raised">
                <h3>{targetName({ ...campaign, ...prep }, target) || 'Reference unavailable'}</h3>
                <p className="preserve-lines">{target.kind === 'scene' ? prep.scenes.find((item) => item.id === target.id)?.description
                  : target.kind === 'character' ? prep.characters.find((item) => item.id === target.id)?.description
                  : prep.rules.find((item) => item.id === target.id)?.text}</p>
              </div>}
              {cast.length > 0 && <div className="stack">
                <h3>In this scene</h3>
                {cast.map(character => <Button key={character.id} aria-haspopup="dialog"
                  onClick={event => openReferenceModal({ kind: 'character', id: character.id }, event.currentTarget)}>
                  {character.name} · {roleLabel[character.kind]}
                </Button>)}
              </div>}
              {scene.objects?.map(item => <details className="editor-item" key={item.id}>
                <summary>{item.name} <span className="tag">{item.kind}</span></summary>
                {item.notes && <p className="editor-item-body preserve-lines">{item.notes}</p>}
              </details>)}
              {prep.rules.map((rule) => <details className="editor-item" key={rule.id}><summary>{rule.name}</summary><div className="editor-item-body"><RichText text={rule.text} html={rule.rich} onReference={openRuleReference} /></div></details>)}
              {!prep.rules.length && !target && !cast.length && !scene.objects?.length && <p className="muted">No text references for this scene.</p>}
            </div>}
            {panel === 'capture' && <form className="stack live-panel" onSubmit={async (event) => {
              event.preventDefault();
              if (note.trim() && await play({ type: 'note', text: note.trim(), characterId: noteCharacter || undefined })) setNote('');
            }}>
              <h2>Capture note</h2>
              <Field label="What happened?" hint={`Saved with ${scene.name} in the session journal.`}><textarea required value={note} onChange={(event) => setNote(event.target.value)} /></Field>
              <Field label="Character">
                <select value={noteCharacter} onChange={(event) => setNoteCharacter(event.target.value)}>
                  <option value="">No specific character</option>
                  {prep.characters.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </Field>
              <div className="btn-row"><Button type="submit" tone="primary" disabled={busy || !note.trim()}>Save note</Button></div>
            </form>}
            {panel === 'journal' && <div className="stack live-panel"><h2>Session journal</h2><Journal items={session.journal} /></div>}
            <div className="live-panel" hidden={panel !== 'addenda'}><LiveAddenda campaign={campaign} busy={busy} play={play} /></div>
            {panel === 'tools' && <div className="live-panel"><AdvancedPlay campaign={campaign} session={session} play={play} busy={busy} /></div>}
            <div className="live-panel" hidden={panel !== 'clash'}>
              <ClashPanel session={session} characters={prep.characters} dice={prep.dice} busy={busy} play={play} />
            </div>
            <div className="live-panel" hidden={panel !== 'pool'}>
              <PoolAdjustment session={session} characters={prep.characters} busy={busy} play={play} />
            </div>
            {panel === 'encounter' && <div className="stack live-panel">
              <EncounterPanel scene={scene} session={session} characters={prep.characters} play={play} busy={busy} onCapture={() => openPanel('capture')} />
              <RouteProgress scenes={prep.scenes} session={session} play={play} busy={busy} />
            </div>}
            {!detail && tab === 'table' && <div className="stack live-panel">
              <h2>At the table</h2>
              {quickActions}
              {(poolAction || lastRoll) && <Button onClick={() => setConfirm('undo')} disabled={busy}>{undoLabel}</Button>}
              <Button tone="ghost" onClick={() => setConfirm('end')} disabled={busy}>End session</Button>
            </div>}
          </div>
        </div>
      </aside>
    </div>
    <footer className="live-navigation" aria-label="Story navigation">
      <Button disabled={!canBack || busy} onClick={() => void moveThroughStory('back')}>← Back</Button>
      <div className="btn-row">
        {inOptionalRoute && hasStep && <Button disabled={busy} onClick={() => setRoutePickerOpen(true)}>Routes</Button>}
        <Button tone="primary" disabled={!canNext || busy} onClick={() => {
          if (!hasStep && offersRoutes) setRoutePickerOpen(true);
          else void moveThroughStory('next');
        }}>{hasStep ? 'Reveal next step' : inOptionalRoute ? 'Choose another route' : offersRoutes ? 'Choose a route' : 'Next scene'} →</Button>
      </div>
    </footer>
    {modalCharacter && <LiveCharacterDialog character={modalCharacter} campaign={campaign} roster={prep.characters}
      fields={prep.characterFields} session={session} onClose={closeReferenceModal} />}
    {referenceModal?.kind === 'map' && <LiveMapDialog campaign={campaign} prep={prep} sceneId={scene.id} onClose={closeReferenceModal} />}
    {routePickerOpen && offersRoutes && <Dialog label="Choose a route" onClose={() => { if (!busy) setRoutePickerOpen(false); }}>
      <h2>Choose a route</h2>
      <p className="muted">Follow a route with {currentGroup?.name ?? 'the current group'}.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="live-list">
        {routeChoices.map(choice => <Button key={choice.id} disabled={busy || choice.targetSceneId === scene.id} onClick={async () => {
          if (await play({ type: 'followRoute', choiceId: choice.id })) {
            setRoutePickerOpen(false);
            selectTab('scene');
          }
        }}>{choice.label}</Button>)}
      </div>
      <div className="btn-row">
        <Button disabled={busy} onClick={() => setRoutePickerOpen(false)}>Cancel</Button>
        {nextRequiredScene && <Button tone="ghost" disabled={busy} onClick={async () => {
          const command = onwardChoice
            ? { type: 'choose', choiceId: onwardChoice.id, goToTarget: true } as const
            : { type: 'goTo', sceneId: nextRequiredScene.id } as const;
          if (await play(command)) {
            setRoutePickerOpen(false);
            selectTab('scene');
          }
        }}>{onwardChoice?.label ?? (inOptionalRoute ? `Continue to ${nextRequiredScene.name}` : `Skip routes · ${nextRequiredScene.name}`)}</Button>}
      </div>
    </Dialog>}
    {confirm && <Dialog label={confirm === 'end' ? 'End session' : undoLabel} onClose={() => { if (!busy) setConfirm(undefined); }}>
      <h2>{confirm === 'end' ? 'End this session?' : `${undoLabel}?`}</h2>
      {error && <p className="error" role="alert">{error}</p>}
      {confirm === 'end' ? <p className="muted">Your notes, rolls, and prepared scenes will be saved for review.</p> : <>
        <ul>{changes.map(change => <li key={change.ownerId}>
          {change.ownerId === 'shared' ? 'Shared pool' : prep.characters.find(character => character.id === change.ownerId)?.name ?? change.ownerId}: {change.next} → {change.previous} dice
        </li>)}</ul>
        {poolAction?.taoChanges?.length ? <p>Any affected Tao uses and mutation stages will also be restored.</p> : null}
        <p className="muted">The original entry stays in the journal.</p>
      </>}
      <div className="btn-row">
        <Button tone="primary" disabled={busy} onClick={async () => {
          const command = confirm === 'end' ? { type: 'end' } as const
            : poolAction ? { type: 'undoPoolAction', entryId: poolAction.entryId } as const
              : lastRoll ? { type: 'undoRoll', entryId: lastRoll.entryId } as const : null;
          if (command && await play(command)) {
            if (confirm === 'end') onEnded();
            setConfirm(undefined);
          }
        }}>{confirm === 'end' ? 'End session' : 'Restore dice'}</Button>
        <Button disabled={busy} onClick={() => setConfirm(undefined)}>Cancel</Button>
      </div>
    </Dialog>}
  </div>;
}

function QuickRoll({ campaign, session, busy, play }: { campaign: Campaign; session: Session; busy: boolean; play: Play }) {
  const prep = session.prep ?? campaign;
  const participants = prep.characters.filter((item) => Object.hasOwn(session.pools, item.id) || item.kind === 'player');
  const [roller, setRoller] = useState(participants[0]?.id ?? '');
  const [mode, setMode] = useState<'physical' | 'faces' | 'digital'>('physical');
  const [count, setCount] = useState('1');
  const [ones, setOnes] = useState('0');
  const [faces, setFaces] = useState('');
  const [rule, setRule] = useState('');
  const [preview, setPreview] = useState<number>();
  const [rolled, setRolled] = useState('');
  const requestId = useRef<string | null>(null);
  const owner = prep.dice.mode === 'shared' ? 'shared' : roller;
  const ownerName = prep.dice.mode === 'shared' ? 'Shared pool' : participants.find((item) => item.id === roller)?.name ?? 'Individual pool';
  const current = session.pools[owner] ?? 0;
  const enteredFaces = faces.trim() ? faces.trim().split(/[,\s]+/).map(Number) : [];
  const total = mode === 'faces' ? enteredFaces.length : Number(count);
  const knownOnes = mode === 'faces' ? enteredFaces.filter((face) => face === 1).length : Number(ones);
  const valid = Boolean(owner) && total > 0 && Number.isInteger(total) && total <= current && (mode === 'digital' || (
    Number.isInteger(knownOnes) && knownOnes >= 0 && knownOnes <= total
    && (mode !== 'faces' || enteredFaces.every((face) => Number.isInteger(face) && face >= 1 && face <= prep.dice.sides))
  ));
  const isStale = preview !== undefined && preview !== current;

  function clearPreview() {
    requestId.current = null;
    setPreview(undefined);
    setRolled('');
  }

  async function confirmRoll() {
    if (preview === undefined || !valid || isStale) return;
    const result = await play({ type: 'roll', count: total, expectedPool: preview,
      characterId: roller || undefined, ruleId: rule || undefined, requestId: requestId.current ?? undefined,
      ...(mode === 'physical' ? { ones: knownOnes } : mode === 'faces' ? { faces: enteredFaces } : { digital: true }),
    });
    if (result) {
      requestId.current = null;
      setPreview(undefined);
      const latest = result.session?.journal.at(-1);
      setRolled(latest?.kind === 'roll' ? latest.text : 'Roll recorded.');
    }
  }

  return <form className="stack roll-form" onSubmit={(event) => { event.preventDefault(); if (valid) { requestId.current = crypto.randomUUID(); setRolled(''); setPreview(current); } }}>
    <h2>Quick roll</h2>
    {prep.dice.mode === 'individual' && !participants.length ? <p className="muted">Add a player character before starting a session with individual dice pools.</p>
      : <>
        <Field label="Rolling">
          <select value={roller} onChange={(event) => { setRoller(event.target.value); clearPreview(); }}>
            {prep.dice.mode === 'shared' && <option value="">Table roll</option>}
            {participants.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </Field>
        <Field label="Check">
          <select value={rule} onChange={(event) => { setRule(event.target.value); clearPreview(); }}>
            <option value="">Unspecified check</option>
            {prep.rules.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </Field>
        <Field label="Input">
          <select value={mode} onChange={(event) => { setMode(event.target.value as typeof mode); clearPreview(); }}>
            <option value="physical">Physical dice · count only</option>
            <option value="faces">Physical dice · enter faces</option>
            <option value="digital">Roll digitally</option>
          </select>
        </Field>
        {mode === 'faces' ? <Field label="Faces rolled" hint="Separate face values with commas.">
          <input value={faces} onChange={(event) => { setFaces(event.target.value); clearPreview(); }} placeholder="1, 4, 6" />
        </Field> : <div className={mode === 'physical' ? 'grid grid--2' : undefined}>
          <Field label="Dice rolled"><input type="number" min={1} max={current} value={count} onChange={(event) => { setCount(event.target.value); clearPreview(); }} /></Field>
          {mode === 'physical' && <Field label="Number of 1s"><input type="number" min={0} max={Number(count)} value={ones} onChange={(event) => { setOnes(event.target.value); clearPreview(); }} /></Field>}
        </div>}
        <p className="muted">Pool affected: {ownerName} · {current} dice available</p>
        {mode === 'physical' && <small className="muted">Other faces and success stay unrecorded.</small>}
        {rolled && <p className="notice" role="status">{rolled}</p>}
        {preview === undefined ? <div className="btn-row"><Button type="submit" tone="primary" disabled={busy || !valid}>Preview roll</Button></div>
          : <div className="stack roll-preview">
            {isStale ? <p className="error">This pool changed. Preview the roll again.</p> : mode === 'digital'
              ? <p>Roll <strong>{total} d{prep.dice.sides}</strong> and remove each 1 from {ownerName}.</p>
              : <p>Remove {knownOnes} {knownOnes === 1 ? 'die' : 'dice'} from {ownerName}. <strong>{current} → {current - knownOnes}</strong></p>}
            <div className="btn-row">
              <Button type="button" tone="primary" disabled={busy || isStale} onClick={() => void confirmRoll()}>{mode === 'digital' ? 'Roll and record' : 'Confirm roll'}</Button>
              <Button onClick={clearPreview}>Edit roll</Button>
            </div>
          </div>}
      </>}
  </form>;
}
