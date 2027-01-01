'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { primaryButton, quietButton } from '@/components/dashboard/ui';
import { WorkDrawer } from '@/components/teamwork/shared';
import { accessGroups, screensOf } from '@/lib/access';
import { errorMessage } from '@/lib/ops-api';
import { mayView, type AppScreenKey } from '@/lib/route-permissions';
import { usersApi, type ManagedUser } from '@/lib/users-api';
import { cn } from '@/lib/utils';

const box = 'h-4 w-4 shrink-0 accent-[var(--cc-teal)]';
const textButton = 'font-semibold text-[var(--cc-teal)] hover:underline disabled:opacity-50';

/** Which tabs and sub-tabs one person may open. */
export function AccessDrawer({ person, onClose, onSaved }: { person: ManagedUser; onClose: () => void; onSaved: () => void }) {
  const groups = accessGroups(person.role);
  const all = screensOf(groups);
  const [allowed, setAllowed] = useState(() => new Set(all.filter((s) => mayView(person.permissions, s))));
  const [busy, setBusy] = useState(false);

  const set = (screens: AppScreenKey[], on: boolean) =>
    setAllowed((now) => {
      const next = new Set(now);
      for (const s of screens) if (on) next.add(s);
      else next.delete(s);
      return next;
    });

  const save = async () => {
    setBusy(true);
    try {
      await usersApi.updatePermissions(person.id, Object.fromEntries(all.map((s) => [s, allowed.has(s)])));
      toast.success(`Access saved for ${person.name}`);
      onSaved();
    } catch (e) {
      toast.error(errorMessage(e, 'The access was not saved.'));
      setBusy(false);
    }
  };

  return (
    <WorkDrawer
      title={`What ${person.name} can open`}
      subtitle={`${allowed.size} of ${all.length} pages`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className={quietButton} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className={primaryButton} disabled={busy} onClick={() => void save()}>
            {busy ? 'Saving…' : 'Save'}
          </button>
        </>
      }
    >
      <div className="flex flex-wrap items-center gap-5">
        <button type="button" className={textButton} disabled={allowed.size === all.length} onClick={() => set(all, true)}>
          Allow all
        </button>
        <button type="button" className={textButton} disabled={!allowed.size} onClick={() => set(all, false)}>
          Clear all
        </button>
      </div>
      {groups.map((group) => (
        <section key={group.name}>
          <h3 className="mb-2 text-sm font-semibold text-[var(--cc-mute)]">{group.name}</h3>
          <div className="space-y-2">
            {group.sections.map((section) => {
              const screens = section.items.map((i) => i.screen);
              const on = screens.filter((s) => allowed.has(s)).length;
              // A tab with one page of the same name needs no second line.
              const single = section.items.length === 1 && section.items[0].name === section.name;
              return (
                <div key={section.name} className="rounded-xl border border-[var(--cc-line)]">
                  <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5">
                    <input
                      type="checkbox"
                      className={box}
                      checked={on === screens.length}
                      ref={(el) => {
                        if (el) el.indeterminate = on > 0 && on < screens.length;
                      }}
                      onChange={() => set(screens, on < screens.length)}
                    />
                    <span className="flex-1 font-semibold">{section.name}</span>
                    {single ? null : (
                      <span className="text-sm text-[var(--cc-mute)]">{on === screens.length ? 'All' : on ? `${on} of ${screens.length}` : 'None'}</span>
                    )}
                  </label>
                  {single ? null : (
                    <div className="grid gap-x-4 border-t border-[var(--cc-line)] py-1.5 pl-10 pr-3 sm:grid-cols-2">
                      {section.items.map((item) => (
                        <label key={item.screen} className={cn('flex cursor-pointer items-start gap-2.5 py-1.5', item.hint && 'sm:col-span-2')}>
                          <input type="checkbox" className={cn(box, 'mt-1')} checked={allowed.has(item.screen)} onChange={(e) => set([item.screen], e.target.checked)} />
                          <span>
                            {item.name}
                            {item.hint ? <span className="block text-sm text-[var(--cc-mute)]">{item.hint}</span> : null}
                          </span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ))}
      <p className="text-sm text-[var(--cc-mute)]">
        For you, Team chat, the team directory and the guide are always open. Only the account owner can add people and change access.
      </p>
    </WorkDrawer>
  );
}
