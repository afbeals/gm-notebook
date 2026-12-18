import { useState } from 'react';
import type { Character, ClashRoll, DiceRules, GameplayCommand, Session } from '../shared/model';
import { previewClash } from '../gameplay/clashes';
import { Button, Field } from './ui';

type Play = (command: GameplayCommand) => Promise<unknown>;
type ClashCommand = Extract<GameplayCommand, { type: 'clash' }>;
type RollDraft = { faces: string; useTao: boolean; taoFace: string; extraLoss: string; isAttack: boolean; side: 'party' | 'threat' };
const emptyRoll: RollDraft = { faces: '', useTao: false, taoFace: '', extraLoss: '0', isAttack: false, side: 'party' };
const outcomeNames = {
  clean: 'Clean success',
  complicated: 'Success with a complication',
  failed: 'Failed',
  won: 'Won clash',
  lost: 'Lost clash',
  tie: 'Tied',
  supporting: 'Supporting GM Threat',
};
const mutationNames = ['None', 'Bloom', 'Detachment', 'Frenzy', 'Arborification'];
const mutationEffects = [
  '',
  'No sneaking, hiding, or quiet whispers.',
  'Cannot assist allies in group rolls or share supplies.',
  'Adds one 6 on attacks. Must attack the nearest target.',
  'Acts as an island guardian alongside the GM.',
];

function parseFaces(text: string) {
  return text.trim() ? text.trim().split(/[,\s]+/).map(Number) : [];
}

export function ClashPanel({ session, characters, dice, busy, play }: {
  session: Session;
  characters: Character[];
  dice: DiceRules;
  busy: boolean;
  play: Play;
}) {
  const [kind, setKind] = useState<ClashCommand['kind']>('coop');
  const [threat, setThreat] = useState('');
  const [taoSixCounts, setTaoSixCounts] = useState(false);
  const [pvpZeroLossStacks, setPvpZeroLossStacks] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, RollDraft>>({});
  const [review, setReview] = useState<ClashCommand>();
  const [problem, setProblem] = useState('');
  const participants = characters.filter(character => character.kind === 'player' && session.pools[character.id] !== undefined);

  function setRoll(id: string, draft: RollDraft | undefined) {
    setReview(undefined);
    setProblem('');
    setDrafts(previous => {
      if (draft) return { ...previous, [id]: draft };
      const next = { ...previous };
      delete next[id];
      return next;
    });
  }

  function preview() {
    const rolls: ClashRoll[] = participants.flatMap(character => {
      const draft = drafts[character.id];
      if (!draft) return [];
      return [{
        characterId: character.id,
        expectedPool: session.pools[character.id],
        faces: parseFaces(draft.faces),
        taoFace: draft.useTao ? Number(draft.taoFace) : undefined,
        expectedTaoUses: draft.useTao ? session.tao?.[character.id]?.uses ?? 0 : undefined,
        extraLoss: Number(draft.extraLoss || '0'),
        isAttack: kind === 'pvp' || draft.isAttack,
        side: kind === 'coop' ? draft.side : 'party',
      }];
    });
    const command: ClashCommand = {
      type: 'clash', kind, rolls, threatFaces: kind === 'coop' ? parseFaces(threat) : [],
      taoSixCounts, pvpZeroLossStacks,
    };
    try {
      previewClash(session, command);
      setProblem('');
      setReview(command);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'This clash could not be previewed.');
    }
  }

  let resolution: ReturnType<typeof previewClash> | undefined;
  if (review) {
    try { resolution = previewClash(session, review); }
    catch { /* A changed pool requires a fresh preview before confirmation. */ }
  }

  if (dice.mode !== 'individual' || dice.sides !== 6) {
    return <div className="stack"><h2>Clashes</h2><p className="muted">Co-op and PvP clashes use individual d6 pools. Use Quick roll for this session’s dice settings.</p></div>;
  }

  return <form className="stack" onSubmit={event => { event.preventDefault(); preview(); }}>
    <h2>Resolve a clash</h2>
    {resolution && review ? <>
      <div className="card card--raised stack">
        {review.kind === 'coop' && <p>GM Threat: <strong>{resolution.threatSixes} sixes</strong>
          {resolution.minionThreatSixes > 0 && ` (${resolution.gmThreatSixes} GM + ${resolution.minionThreatSixes} minion)`}
        </p>}
        <p><strong>{resolution.gmNarrates ? 'The GM narrates' : resolution.narrators.length
          ? `${resolution.narrators.map(id => characters.find(character => character.id === id)?.name ?? id).join(' and ')} ${resolution.narrators.length === 1 ? 'narrates' : 'narrate'}`
          : 'No player wins narrative control'}</strong></p>
        {resolution.players.map(result => <div className="live-step" key={result.characterId}>
          <h3>{characters.find(character => character.id === result.characterId)?.name ?? result.characterId} · {outcomeNames[result.outcome]}</h3>
          <p>{result.totalSixes} sixes · pool {result.previous} → <strong>{result.next}</strong></p>
          <p className="muted">
            {result.rolledOnes - result.shieldedOnes} regular 1s removed
            {result.shieldedOnes > 0 && ` · ${result.shieldedOnes} shielded`}
            {result.zeroLoss > 0 && ` · ${result.zeroLoss} zero-six loss`}
            {result.opposedLoss > 0 && ` · ${result.opposedLoss} opposed loss`}
            {result.extraLoss > 0 && ` · ${result.extraLoss} extra loss`}
            {result.floorGain > 0 && ` · restored ${result.floorGain} on Arborification`}
          </p>
          {result.taoSafe !== undefined && <p>Tao use {result.taoNext.uses} · {result.taoSafe ? 'Pool Shield' : mutationNames[result.taoNext.stage]}</p>}
        </div>)}
      </div>
      <div className="btn-row">
        <Button tone="primary" disabled={busy} onClick={async () => {
          if (await play(review)) {
            setReview(undefined);
            setDrafts({});
            setThreat('');
          }
        }}>Confirm clash</Button>
        <Button onClick={() => setReview(undefined)}>Edit rolls</Button>
      </div>
    </> : <>
      {review && <p className="error" role="alert">The live pools changed. Preview the clash again.</p>}
      {problem && <p className="error" role="alert">{problem}</p>}
      <Field label="Clash type">
        <select value={kind} onChange={event => { setKind(event.target.value === 'pvp' ? 'pvp' : 'coop'); setProblem(''); }}>
          <option value="coop">Co-op vs GM Threat</option><option value="pvp">Player vs player</option>
        </select>
      </Field>
      {kind === 'coop' && <Field label="GM Threat faces" hint="Enter the GM’s separate d6 results, separated by spaces or commas.">
        <input value={threat} onChange={event => setThreat(event.target.value)} placeholder="6, 3, 2" />
      </Field>}
      <label className="row"><input type="checkbox" checked={taoSixCounts} onChange={event => setTaoSixCounts(event.target.checked)} /> Count a Tao 6 toward the clash</label>
      {kind === 'pvp' && <label className="row"><input type="checkbox" checked={pvpZeroLossStacks} onChange={event => setPvpZeroLossStacks(event.target.checked)} /> Add zero-six loss to the PvP margin or tie loss</label>}
      {participants.map(character => {
        const draft = drafts[character.id];
        const pool = session.pools[character.id];
        const tao = session.tao?.[character.id];
        return <section className="card card--raised stack" key={character.id}>
          <label className="row">
            <input type="checkbox" checked={Boolean(draft)} disabled={pool === 0}
              onChange={event => setRoll(character.id, event.target.checked ? emptyRoll : undefined)} />
            {character.name} · {pool} dice
          </label>
          {tao && (tao.stage > 0 || tao.uses > 0) && <p className="muted">
            Tao uses: {tao.uses} · {mutationNames[tao.stage]}. {mutationEffects[tao.stage]}
          </p>}
          {draft && <>
            {kind === 'coop' && tao?.stage === 4 && <Field label="Clash side">
              <select value={draft.side} onChange={event => setRoll(character.id, {
                ...draft, side: event.target.value === 'threat' ? 'threat' : 'party',
              })}><option value="party">Party</option><option value="threat">GM Threat</option></select>
            </Field>}
            <Field label={`${character.name}’s regular faces`} hint={`Enter all ${pool} regular dice.`}>
              <input value={draft.faces} onChange={event => setRoll(character.id, { ...draft, faces: event.target.value })} placeholder="1, 2, 4, 6" />
            </Field>
            <label className="row"><input type="checkbox" checked={draft.useTao}
              onChange={event => setRoll(character.id, { ...draft, useTao: event.target.checked })} /> Declared Tao before rolling</label>
            {draft.useTao && <Field label="Tao die face" hint={`Pool Shield on ${Math.min(6, 3 + (tao?.uses ?? 0))}+.`}>
              <input type="number" min="1" max="6" value={draft.taoFace}
                onChange={event => setRoll(character.id, { ...draft, taoFace: event.target.value })} />
            </Field>}
            {kind === 'coop' && tao?.stage === 3 && <label className="row">
              <input type="checkbox" checked={draft.isAttack} onChange={event => setRoll(character.id, { ...draft, isAttack: event.target.checked })} />
              This is an attack for Frenzy
            </label>}
            <Field label="Extra dice lost" hint="Record any additional GM cost.">
              <input type="number" min="0" max="1000" value={draft.extraLoss}
                onChange={event => setRoll(character.id, { ...draft, extraLoss: event.target.value })} />
            </Field>
          </>}
        </section>;
      })}
      <div className="btn-row"><Button type="submit" tone="primary" disabled={busy || !Object.keys(drafts).length}>Preview clash</Button></div>
    </>}
  </form>;
}

export function PoolAdjustment({ session, characters, busy, play }: {
  session: Session;
  characters: Character[];
  busy: boolean;
  play: Play;
}) {
  const [id, setId] = useState('');
  const [value, setValue] = useState('');
  const [reason, setReason] = useState('');
  const [review, setReview] = useState<Extract<GameplayCommand, { type: 'adjustPool' }>>();
  const owners = Object.keys(session.pools);
  const ownerName = (ownerId: string) => ownerId === 'shared' ? 'Shared pool' : characters.find(character => character.id === ownerId)?.name ?? ownerId;
  const owner = owners.includes(id) ? id : owners[0];
  const oldValue = owner ? session.pools[owner] : undefined;
  const nextValue = Number(value);
  if (!owner) return <p className="muted">This session has no dice pools to adjust.</p>;
  return <form className="stack" onSubmit={event => {
    event.preventDefault();
    if (!reason.trim() || !value || !Number.isInteger(nextValue) || oldValue === undefined) return;
    setReview({ type: 'adjustPool', ownerId: owner, expectedPool: oldValue, value: nextValue, reason });
  }}>
    <h2>Adjust dice pool</h2>
    {review ? <>
      <div className="card card--raised">
        <h3>{ownerName(review.ownerId)}</h3>
        <p>{review.expectedPool} → <strong>{review.value} dice</strong></p>
        <p className="muted preserve-lines">{review.reason}</p>
      </div>
      <div className="btn-row">
        <Button tone="primary" disabled={busy || session.pools[review.ownerId] !== review.expectedPool} onClick={async () => {
          if (await play(review)) {
            setReview(undefined);
            setValue('');
            setReason('');
          }
        }}>Apply adjustment</Button>
        <Button onClick={() => setReview(undefined)}>Edit adjustment</Button>
      </div>
    </> : <>
      <Field label="Pool"><select value={owner} onChange={event => { setId(event.target.value); setValue(''); }}>
        {owners.map(item => <option key={item} value={item}>{ownerName(item)} · {session.pools[item]} dice</option>)}
      </select></Field>
      <Field label="New dice total"><input type="number" min="0" max="1000" required placeholder={String(oldValue)}
        value={value} onChange={event => setValue(event.target.value)} /></Field>
      <Field label="Reason"><textarea required value={reason} onChange={event => setReason(event.target.value)} placeholder="Revival, extra loss, or GM ruling" /></Field>
      <div className="btn-row"><Button type="submit" tone="primary" disabled={busy || !reason.trim() || !value || nextValue === oldValue}>Preview adjustment</Button></div>
    </>}
  </form>;
}
