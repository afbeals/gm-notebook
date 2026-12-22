import { type DragEvent, type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { Button } from './ui';

type Entry = { id: string; name: string };
type Drop = { id: string; edge: 'before' | 'after' };

function dropEdge(event: DragEvent<HTMLDivElement>): Drop['edge'] {
  const row = event.currentTarget.getBoundingClientRect();
  return event.clientY < row.top + row.height / 2 ? 'before' : 'after';
}

export function PrepOrder<T extends Entry>({ entries, noun, busy, filter, onReorder, children }: {
  entries: T[];
  noun: 'scene' | 'character' | 'rule';
  busy: boolean;
  filter?: (entry: T) => boolean;
  onReorder: (entries: T[]) => void;
  children: (entry: T, index: number) => ReactNode;
}) {
  const dragSource = useRef<string>(null);
  const moveControl = useRef<HTMLButtonElement>(null);
  const [drop, setDrop] = useState<Drop>();
  const [announcement, setAnnouncement] = useState<{ entries: T[]; text: string }>();
  const canReorder = !filter && entries.length > 1;
  const visible = filter ? entries.filter(filter) : entries;

  useLayoutEffect(() => {
    const control = moveControl.current;
    moveControl.current = null;
    if (!control) return;
    control.focus({ preventScroll: true });
    control.scrollIntoView({ block: 'nearest' });
  }, [entries]);

  function move(id: string, targetId: string, edge: Drop['edge'], control?: HTMLButtonElement) {
    if (!canReorder || busy || id === targetId) return;
    const from = entries.findIndex(entry => entry.id === id);
    const target = entries.findIndex(entry => entry.id === targetId);
    if (from < 0 || target < 0) return;
    const boundary = target + (edge === 'after' ? 1 : 0);
    const destination = boundary - Number(from < boundary);
    if (destination === from) return;

    const ordered = [...entries];
    const [entry] = ordered.splice(from, 1);
    ordered.splice(destination, 0, entry);
    moveControl.current = control ?? null;
    onReorder(ordered);
    setAnnouncement({ entries: ordered, text: entry.name + ' moved to position ' + (destination + 1) + ' of ' + ordered.length + '.' });
  }

  function clearDrag() {
    dragSource.current = null;
    setDrop(undefined);
  }

  return <>
    {entries.length > 1 && <small className="muted">{filter
      ? 'Clear the search to reorder the list.'
      : 'Drag a ' + noun + ' by its handle or use the arrows. Save changes to keep the new order.'}</small>}
    <span className="prep-order-status" role="status">{announcement?.entries === entries ? announcement.text : null}</span>
    <div className="editor-list" onDragLeave={event => {
      if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDrop(undefined);
    }}>
      {visible.map((entry, index) => <div
        className="prep-order-row"
        key={entry.id}
        data-drop-edge={canReorder && drop?.id === entry.id ? drop.edge : undefined}
        onDragOver={event => {
          const source = dragSource.current;
          if (!canReorder || busy || !source || source === entry.id) {
            if (drop) setDrop(undefined);
            return;
          }
          event.preventDefault();
          event.dataTransfer.dropEffect = 'move';
          const edge = dropEdge(event);
          if (drop?.id !== entry.id || drop.edge !== edge) setDrop({ id: entry.id, edge });
        }}
        onDrop={event => {
          const source = dragSource.current;
          if (!source) return;
          event.preventDefault();
          move(source, entry.id, dropEdge(event));
          clearDrag();
        }}
      >
        {canReorder && <div className="prep-order-controls" role="group" aria-label={'Reorder ' + entry.name}>
          <span aria-hidden="true" className="prep-drag-handle" title="Drag to reorder" draggable={!busy}
            onDragStart={event => {
              dragSource.current = entry.id;
              event.dataTransfer.effectAllowed = 'move';
              event.dataTransfer.setData('application/x-gm-notebook-prep-entry', entry.id);
            }} onDragEnd={clearDrag}>⠿</span>
          <Button tone="ghost" aria-label={'Move ' + entry.name + ' earlier'} title="Move earlier"
            aria-disabled={index === 0} onClick={event => {
              const previous = entries[index - 1];
              if (previous) move(entry.id, previous.id, 'before', event.currentTarget);
            }}>↑</Button>
          <Button tone="ghost" aria-label={'Move ' + entry.name + ' later'} title="Move later"
            aria-disabled={index === entries.length - 1} onClick={event => {
              const next = entries[index + 1];
              if (next) move(entry.id, next.id, 'after', event.currentTarget);
            }}>↓</Button>
        </div>}
        {children(entry, index)}
      </div>)}
      {!visible.length && filter && <p className="muted">No matching {noun}s.</p>}
    </div>
  </>;
}
