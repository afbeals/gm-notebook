import { RichText } from './rich-text';
import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { Campaign } from '../shared/model';
import './run-sheet.css';

type RunSheetProps = {
  campaign: Campaign;
  onClose: () => void;
};

const characterRoles = {
  player: 'Player character',
  npc: 'NPC',
  enemy: 'Enemy',
};

export function RunSheet({ campaign, onClose }: RunSheetProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  useEffect(() => {
    const sheet = dialog.current;
    if (!sheet) return;
    const opener = document.activeElement;
    sheet.showModal();
    closeButton.current?.focus();
    return () => {
      if (sheet.open) sheet.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);

  return createPortal(
    <dialog
      className="gm-run-sheet"
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={event => {
        event.preventDefault();
        onClose();
      }}
    >
      <header className="gm-run-sheet__toolbar">
        <span>Private run sheet</span>
        <div className="gm-run-sheet__actions">
          <button type="button" ref={closeButton} onClick={onClose}>Close</button>
          <button type="button" className="gm-run-sheet__primary" onClick={() => window.print()}>
            Print or save PDF
          </button>
        </div>
      </header>

      <article className="gm-run-sheet__paper">
        <header className="gm-run-sheet__intro">
          <p className="gm-run-sheet__label">GM only · Run sheet</p>
          <h1 id={titleId}>{campaign.name}</h1>
          {campaign.description.trim() && <p className="gm-run-sheet__prose">{campaign.description}</p>}
        </header>

        <section aria-label="Scene order">
          <h2>Scene order</h2>
          {campaign.scenes.length ? (
            <ol className="gm-run-sheet__scenes">
              {campaign.scenes.map(scene => (
                <li key={scene.id} className="gm-run-sheet__scene">
                  <h3>{scene.name}{scene.optional ? ' · Optional route' : ''}</h3>
                  {(scene.description.trim() || scene.rich?.description) && <RichText text={scene.description} html={scene.rich?.description} className="gm-run-sheet__prose" />}
                  {(scene.cue.trim() || scene.rich?.cue) && (
                    <blockquote className="gm-run-sheet__cue">
                      <p className="gm-run-sheet__label">Read aloud</p>
                      <RichText text={scene.cue} html={scene.rich?.cue} className="gm-run-sheet__prose" />
                    </blockquote>
                  )}
                  {scene.steps.some((step, index) => step.trim() || scene.rich?.steps?.[index]) && (
                    <ul className="gm-run-sheet__steps" aria-label="Scene steps">
                      {scene.steps.map((step, index) => (step.trim() || scene.rich?.steps?.[index]) && (
                        <li key={index}><RichText text={step} html={scene.rich?.steps?.[index]} className="gm-run-sheet__prose" /></li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ol>
          ) : (
            <p className="gm-run-sheet__empty">No prepared scenes.</p>
          )}
        </section>

        {campaign.characters.length > 0 && (
          <section aria-label="Characters">
            <h2>Characters</h2>
            <ul className="gm-run-sheet__entries">
              {campaign.characters.map(character => (
                <li key={character.id}>
                  <h3>{character.name}</h3>
                  <p className="gm-run-sheet__label">
                    {characterRoles[character.kind]}{character.player?.trim() && ` · ${character.player}`}
                  </p>
                  {character.description.trim() && <p className="gm-run-sheet__prose">{character.description}</p>}
                  {character.dialogue.trim() && (
                    <blockquote className="gm-run-sheet__cue">
                      <p className="gm-run-sheet__label">Dialogue</p>
                      <p className="gm-run-sheet__prose">{character.dialogue}</p>
                    </blockquote>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {campaign.rules.length > 0 && (
          <section aria-label="House rules">
            <h2>House rules</h2>
            <ul className="gm-run-sheet__entries">
              {campaign.rules.map(rule => (
                <li key={rule.id}>
                  <h3>{rule.name}</h3>
                  <RichText text={rule.text} html={rule.rich} className="gm-run-sheet__prose" />
                </li>
              ))}
            </ul>
          </section>
        )}
      </article>
    </dialog>,
    document.body,
  );
}
