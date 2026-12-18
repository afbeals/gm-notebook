import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Campaign, CampaignSummary } from '../shared/model';
import { AdventureCheck, CampaignSearch } from './campaign-tools';
import { Assets } from './images';
import type { Target } from './images';
import { Journal, Live } from './live';
import { Prep } from './prep';
import { RunSheet } from './run-sheet';
import { Button, Dialog, Empty, Field, PageHeading } from './ui';
import cover from './glassmere-cover.jpg';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/dm-sans/latin-700.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import './styles.css';

type Area = 'library' | 'overview' | 'scenes' | 'map' | 'characters' | 'assets' | 'rules' | 'live' | 'review' | 'settings';

const navigation: { id: Area; label: string }[] = [
  { id: 'library', label: 'Library' },
  { id: 'overview', label: 'Overview' },
  { id: 'scenes', label: 'Adventure setup' },
  { id: 'map', label: 'Map editor' },
  { id: 'characters', label: 'Characters' },
  { id: 'assets', label: 'Assets & cards' },
  { id: 'rules', label: 'Rules & rulings' },
  { id: 'live', label: 'Live session' },
  { id: 'review', label: 'Session review' },
  { id: 'settings', label: 'Game settings' },
];

function errorText(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return message.replace(/^Error invoking remote method '[^']+': Error: /, '');
}

function App() {
  const [area, setArea] = useState<Area>('library');
  const [campaigns, setCampaigns] = useState<CampaignSummary[]>([]);
  const [campaign, setCampaign] = useState<Campaign>();
  const [target, setTarget] = useState<{ id: string }>();
  const targetId = target?.id;
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [runSheetOpen, setRunSheetOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [checkOpen, setCheckOpen] = useState(false);
  const [creating, setCreating] = useState<'new' | 'copy'>();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const pending = useRef(false);
  const mainViewport = useRef<HTMLElement>(null);

  useEffect(() => {
    let active = true;
    window.notebook.listCampaigns().then((result) => { if (active) setCampaigns(result); })
      .catch((failure: unknown) => { if (active) setError(errorText(failure)); })
      .finally(() => { if (active) setLoaded(true); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!campaign || area === 'library' || creating || runSheetOpen || checkOpen) return;
    function onShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLocaleLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen(true);
      }
    }
    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, [campaign, area, creating, runSheetOpen, checkOpen]);

  useLayoutEffect(() => {
    if (!target) return;
    const heading = mainViewport.current?.querySelector<HTMLElement>('[data-prep-target] > summary');
    heading?.scrollIntoView({ block: 'start' });
    heading?.focus({ preventScroll: true });
  }, [target]);

  function navigate(next: Area, focusId?: string) {
    mainViewport.current?.scrollTo(0, 0);
    setArea(next);
    setTarget(focusId ? { id: focusId } : undefined);
    setError('');
    setNotice('');
  }

  function notifySaved(next: Campaign) {
    setCampaign(next);
    setCampaigns((current) => {
      const { id, name, description } = next;
      const overview = { id, name, description, active: Boolean(next.session) };
      return current.some((item) => item.id === id)
        ? current.map((item) => item.id === id ? overview : item)
        : [...current, overview];
    });
  }

  async function run<T>(action: () => Promise<T>): Promise<T | undefined> {
    if (pending.current) return undefined;
    pending.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      return await action();
    } catch (failure) {
      setError(errorText(failure));
      return undefined;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  async function saveCampaign(action: () => Promise<Campaign | null>, next?: Area, message?: string) {
    const result = await run(action);
    if (!result) return undefined;
    notifySaved(result);
    if (next) navigate(next);
    if (message) setNotice(message);
    return result;
  }

  async function trashCampaign(id: string) {
    if (!await run(() => window.notebook.trashCampaign(id))) return;
    setCampaigns(current => current.filter(item => item.id !== id));
    if (campaign?.id === id) setCampaign(undefined);
    setNotice('Campaign moved to Trash.');
  }

  function openCreator(mode: 'new' | 'copy') {
    setName(mode === 'copy' && campaign ? `${campaign.name} copy` : '');
    setDescription(mode === 'copy' && campaign ? campaign.description : '');
    setError('');
    setCreating(mode);
  }

  function openTarget(target: Target) {
    navigate(target.kind === 'scene' ? 'scenes' : target.kind === 'rule' ? 'rules' : 'characters', target.id);
  }

  const isLive = area === 'live' && Boolean(campaign);
  const nav = (ariaLabel: string) => <nav aria-label={ariaLabel} className={isLive ? 'live-nav' : undefined}>
    {navigation.map((item) => <button className="nav-item" key={item.id} type="button" aria-current={item.id === area ? 'page' : undefined}
      disabled={busy} onClick={() => navigate(item.id)}>{item.label}</button>)}
  </nav>;

  return <div className={`app ${isLive ? 'is-live' : ''}`}>
    <header className={`site-bar ${isLive ? 'site-bar--live' : ''}`}>
      <button type="button" className="brand" disabled={busy} onClick={() => navigate('library')}><span className="brand-mark" aria-hidden="true">✦</span> GM Notebook</button>
      {isLive && nav('Campaign navigation')}
      {campaign && area !== 'library' && <Button className="search-action" tone="ghost" disabled={busy} onClick={() => setSearchOpen(true)} aria-label="Search campaign" title="Search campaign (Ctrl or Command + K)">Search</Button>}
      <small className="saved">{busy ? 'Working…' : 'Local workspace'}</small>
    </header>
    {area === 'library' || !campaign ? <main ref={mainViewport} className="content library" tabIndex={0}>
      {error && !creating && <p className="error" role="alert">{error}</p>}
      {notice && <p className="notice" role="status">{notice}</p>}
      <section className="library-hero" style={{ backgroundImage: `linear-gradient(89deg, #111522ed 0%, #151526b0 33%, #171c2314 74%), url("${cover}")` }}>
        <p className="eyebrow">Campaign library</p>
        <h1>Your adventures</h1>
        <p>A private notebook for preparing stories, running the table, and remembering what happened.</p>
        <div className="btn-row">
          <Button tone="primary" disabled={busy} onClick={() => openCreator('new')}>New campaign</Button>
          <Button disabled={busy} onClick={() => void saveCampaign(() => window.notebook.restoreCampaign(), 'overview', 'Campaign restored as a separate copy.')}>Restore backup</Button>
        </div>
      </section>
      {campaigns.length > 0 && <div className="section-title"><h2>Campaigns</h2></div>}
      {!loaded ? <p className="muted" role="status">Opening your library…</p> : campaigns.length ? <div className="grid grid--3">
        {campaigns.map((item) => <article className="card campaign-card" key={item.id}>
          <p className={`tag ${item.active ? 'tag--active' : ''}`}>{item.active ? 'Session in progress' : 'Campaign'}</p>
          <h3>{item.name}</h3>
          {item.description && <p className="muted">{item.description}</p>}
          <div className="btn-row">
            <Button disabled={busy} onClick={() => void saveCampaign(() => window.notebook.loadCampaign(item.id), 'overview')}>Open campaign</Button>
            {item.active && <Button tone="primary" disabled={busy} onClick={() => void saveCampaign(() => window.notebook.loadCampaign(item.id), 'live')}>Resume session</Button>}
            <Button tone="ghost" disabled={busy} aria-label={`Move ${item.name} to Trash`} onClick={() => void trashCampaign(item.id)}>Move to Trash</Button>
          </div>
        </article>)}
      </div> : <Empty title="No campaigns yet">
        Create a campaign or restore a backup to get started.
      </Empty>}
    </main> : <div className={isLive ? 'live-shell' : 'workspace'}>
      {!isLive && <aside className="sidebar">
        <strong className="context-name">{campaign.name}</strong>
        {nav('Campaign navigation')}
      </aside>}
      <main ref={mainViewport} className={`content ${isLive ? 'live-content' : ''}`} tabIndex={isLive ? undefined : 0}>
        {isLive ? <>
          {error && !creating && <p className="error" role="alert">{error}</p>}
          {notice && <p className="notice" role="status">{notice}</p>}
        </> : ((error && !creating) || notice) && <div className={`workspace-feedback ${error && !creating ? 'error' : 'notice'}`}>
          {error && !creating ? <p role="alert">{error}</p> : <p role="status">{notice}</p>}
          <Button tone="ghost" aria-label="Dismiss message" onClick={() => { setError(''); setNotice(''); }}>Close ×</Button>
        </div>}
        {area === 'overview' && <Overview campaign={campaign} onNavigate={navigate} onCopy={() => openCreator('copy')} onRunSheet={() => setRunSheetOpen(true)} onCheck={() => setCheckOpen(true)} busy={busy} />}
        {(area === 'scenes' || area === 'rules' || area === 'characters' || area === 'settings') && <Prep
          key={`${campaign.id}:${area}:${targetId ?? ''}`} campaign={campaign} area={area} busy={busy}
          initialId={targetId} onCheck={() => setCheckOpen(true)} savePrep={async (value) => {
            const saved = await saveCampaign(() => window.notebook.savePrep(campaign.id, value));
            if (saved) {
              setNotice(saved.session?.prep && !saved.session.endedAt
                ? 'Changes saved. Live shows the latest GM notes. Other prep changes apply to new runs.'
                : 'Changes saved.');
            }
            return saved;
          }}
          exportCampaign={async () => {
            if (await run(() => window.notebook.exportCampaign(campaign.id))) setNotice('Backup exported.');
          }} />}
        {(area === 'assets' || area === 'map') && <Assets key={`${campaign.id}:${area}:${targetId ?? ''}`} campaign={campaign} maps={area === 'map'} saving={busy} initialId={targetId}
          importImage={() => saveCampaign(() => window.notebook.importAsset(campaign.id), undefined, 'Image imported.')}
          saveAsset={(value) => saveCampaign(() => window.notebook.saveAsset(campaign.id, value), undefined, 'Image changes saved.')}
          replaceImage={(assetId) => saveCampaign(() => window.notebook.replaceAsset(campaign.id, assetId), undefined, 'Image replaced. Check the hotspot positions.')}
          removeImage={(assetId) => saveCampaign(() => window.notebook.removeAsset(campaign.id, assetId), undefined, 'Image removed from this campaign.')}
          openTarget={openTarget} />}
        {area === 'live' && <Live key={campaign.id} campaign={campaign} busy={busy} play={(command) => saveCampaign(() => window.notebook.play(campaign.id, command))} onPrepare={() => navigate('scenes')} onEnded={() => navigate('review')} error={error} />}
        {area === 'review' && <Review campaign={campaign} key={`${campaign.id}:${targetId ?? ''}`} initialId={targetId} />}
      </main>
    </div>}
    {campaign && searchOpen && <CampaignSearch campaign={campaign} onClose={() => setSearchOpen(false)}
      onOpen={(next, id) => { setSearchOpen(false); navigate(next, id); }} />}
    {campaign && checkOpen && <AdventureCheck campaign={campaign} onClose={() => setCheckOpen(false)}
      onOpen={(next, id) => { setCheckOpen(false); navigate(next, id); }} />}
    {campaign && runSheetOpen && <RunSheet campaign={campaign} onClose={() => setRunSheetOpen(false)} />}
    {creating && <Dialog label={creating === 'new' ? 'New campaign' : 'Copy campaign setup'} onClose={() => { if (!busy) setCreating(undefined); }}>
      <form className="stack" onSubmit={async (event) => {
        event.preventDefault();
        if (!name.trim()) return;
        const mode = creating;
        const result = mode === 'copy' && campaign
          ? await saveCampaign(() => window.notebook.copyCampaign(campaign.id, name.trim(), description.trim()), 'overview')
          : await saveCampaign(() => window.notebook.createCampaign(name.trim(), description.trim()), 'overview');
        if (result) setCreating(undefined);
      }}>
        <h2>{creating === 'new' ? 'New campaign' : 'Copy campaign setup'}</h2>
        {creating === 'copy' && <p className="muted">Copies your prep, rules, and images into a fresh campaign.</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <Field label="Campaign name"><input required autoFocus maxLength={120} value={name} onChange={(event) => setName(event.target.value)} /></Field>
        <Field label="Description"><textarea value={description} onChange={(event) => setDescription(event.target.value)} /></Field>
        <div className="btn-row">
          <Button tone="primary" type="submit" disabled={busy || !name.trim()}>{creating === 'new' ? 'Create campaign' : 'Create copy'}</Button>
          <Button disabled={busy} onClick={() => setCreating(undefined)}>Cancel</Button>
        </div>
      </form>
    </Dialog>}
  </div>;
}

function Overview({ campaign, onNavigate, onCopy, onRunSheet, onCheck, busy }: { campaign: Campaign; onNavigate: (area: Area) => void; onCopy: () => void; onRunSheet: () => void; onCheck: () => void; busy: boolean }) {
  return <>
    <PageHeading title={campaign.name} action={<div className="btn-row">
      <Button onClick={onCopy} disabled={busy}>Copy campaign setup</Button>
      <Button tone="primary" onClick={() => onNavigate('live')}>{campaign.session ? 'Resume session' : 'Open live session'}</Button>
    </div>}>{campaign.description}</PageHeading>
    <div className="grid grid--2">
      <section className="card campaign-card">
        <p className="eyebrow">Prepare</p>
        <h2>Adventure outline</h2>
        <p className="muted">{campaign.scenes.length} {campaign.scenes.length === 1 ? 'scene' : 'scenes'} · {campaign.characters.length} {campaign.characters.length === 1 ? 'character' : 'characters'}</p>
        <div className="btn-row"><Button onClick={() => onNavigate('scenes')}>Edit outline</Button><Button onClick={() => onNavigate('characters')}>View characters</Button><Button onClick={onRunSheet}>Private run sheet</Button><Button onClick={onCheck}>Check adventure</Button></div>
      </section>
      <section className="card campaign-card">
        <p className="eyebrow">Review</p>
        <h2>Session history</h2>
        <p className="muted">{campaign.history.length} completed {campaign.history.length === 1 ? 'session' : 'sessions'}{campaign.session ? ' · 1 in progress' : ''}</p>
        <div className="btn-row"><Button onClick={() => onNavigate('review')}>Open review</Button></div>
      </section>
      <section className="card campaign-card">
        <p className="eyebrow">At the table</p>
        <h2>Rules and dice</h2>
        <p className="muted">{campaign.dice.mode === 'individual' ? `${campaign.dice.startingDice} dice per individual` : `${campaign.dice.startingDice} dice in a shared pool`} · d{campaign.dice.sides}</p>
        <div className="btn-row"><Button onClick={() => onNavigate('rules')}>View rules</Button><Button onClick={() => onNavigate('settings')}>Game settings</Button></div>
      </section>
      <section className="card campaign-card">
        <p className="eyebrow">Images</p>
        <h2>Assets</h2>
        <p className="muted">{campaign.assets.length} imported {campaign.assets.length === 1 ? 'image' : 'images'}</p>
        <div className="btn-row"><Button onClick={() => onNavigate('assets')}>Open asset library</Button></div>
      </section>
    </div>
  </>;
}

function Review({ campaign, initialId }: { campaign: Campaign; initialId?: string }) {
  const [selected, setSelected] = useState(initialId ?? '');
  const sessions = [...campaign.history].reverse();
  if (campaign.session) sessions.unshift(campaign.session);
  const session = sessions.find((item) => item.id === selected) ?? sessions[0];
  const [kind, setKind] = useState('all');

  return <>
    <PageHeading title="Session review">{campaign.name}</PageHeading>
    {session ? <div className="stack">
      <div className="card grid grid--2">
        <Field label="Session">
          <select value={session.id} onChange={(event) => setSelected(event.target.value)}>
            {sessions.map((item) => <option key={item.id} value={item.id}>
              {new Date(item.startedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}{item.endedAt ? '' : ' · In progress'}
            </option>)}
          </select>
        </Field>
        <Field label="Show">
          <select value={kind} onChange={(event) => setKind(event.target.value)}>
            <option value="all">All entries</option><option value="note">Notes</option><option value="roll">Rolls</option><option value="scene">Scenes</option><option value="addendum">Addenda</option><option value="undo">Corrections</option><option value="resource">Resources</option>
          </select>
        </Field>
      </div>
      <Journal prepared={session.prep} items={kind === 'all' ? session.journal : session.journal.filter((item) => item.kind === kind)} />
    </div> : <Empty title="No sessions to review">Start a session to build a journal of scenes, notes, and rolls.</Empty>}
  </>;
}

const root = document.getElementById('root');
if (!root) throw new Error('Missing app container.');
createRoot(root).render(<App />);
