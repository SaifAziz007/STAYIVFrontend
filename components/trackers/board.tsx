'use client';

import { useState } from 'react';
import { MessageCircle, Plus } from 'lucide-react';
import type { TrackerColumn, TrackerDetail, TrackerRow } from '@/lib/trackers-api';
import { EMPTY, groupRows, titleOf, valueOf } from '@/lib/trackers-view';
import { cn } from '@/lib/utils';
import { CellView, Chip } from './cells';

/** One lane per choice. Drag a card to another lane, or open it, to change the choice. */
export function TrackerBoard({
  tracker,
  rows,
  column,
  height,
  onMove,
  onOpen,
  onAdd,
}: {
  tracker: TrackerDetail;
  rows: TrackerRow[];
  column: TrackerColumn;
  height?: number;
  onMove: (rowId: string, value: string | null) => void;
  onOpen: (rowId: string) => void;
  onAdd: (value: string | null) => void;
}) {
  const [over, setOver] = useState<string | null>(null);
  const lanes = groupRows(rows, column, tracker, true);
  const details = tracker.columns.slice(1).filter((c) => c.id !== column.id && c.type !== 'updated_by' && c.type !== 'updated_at');
  return (
    <div className="flex items-stretch gap-4 overflow-x-auto pb-2" style={{ height }}>
      {lanes.map((lane) => {
        const value = lane.key === EMPTY ? null : lane.key;
        return (
          <section
            key={lane.key}
            aria-label={lane.label}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(lane.key);
            }}
            onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(null)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(null);
              const id = e.dataTransfer.getData('text/plain');
              if (rows.some((r) => r.id === id) && !lane.rows.some((r) => r.id === id)) onMove(id, value);
            }}
            className={cn('flex w-72 shrink-0 flex-col rounded-2xl bg-[var(--cc-sky)] p-3', over === lane.key && 'ring-2 ring-[var(--cc-teal)]')}
          >
            <div className="flex items-center gap-2 pb-3">
              {lane.color ? <Chip color={lane.color}>{lane.label}</Chip> : <strong>{lane.label}</strong>}
              <span className="text-[var(--cc-mute)]">{lane.rows.length}</span>
              <button type="button" onClick={() => onAdd(value)} aria-label={`Add an item to ${lane.label}`} className="ml-auto rounded-lg p-1.5 hover:bg-[var(--cc-card)]">
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto">
              {lane.rows.map((row) => (
                <li key={row.id}>
                  <div
                    role="button"
                    tabIndex={0}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/plain', row.id);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onClick={() => onOpen(row.id)}
                    onKeyDown={(e) => {
                      if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        onOpen(row.id);
                      }
                    }}
                    className="cursor-pointer space-y-1.5 rounded-xl bg-[var(--cc-card)] p-3 shadow-sm hover:shadow"
                  >
                    <p className="break-words font-semibold">{titleOf(row, tracker)}</p>
                    {details
                      .filter((c) => valueOf(row, c) !== null)
                      .slice(0, 5)
                      .map((c) => (
                        <div key={c.id} className="flex min-w-0 items-center gap-2 text-sm">
                          <span className="w-20 shrink-0 truncate text-[var(--cc-mute)]">{c.name}</span>
                          <div className="flex min-w-0 flex-1 overflow-hidden">
                            <CellView row={row} column={c} look={tracker} />
                          </div>
                        </div>
                      ))}
                    {row.comments ? (
                      <p className="flex items-center gap-1 text-sm text-[var(--cc-mute)]">
                        <MessageCircle className="h-4 w-4" aria-hidden="true" /> {row.comments}
                      </p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
