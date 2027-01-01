'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { primaryButton, quietButton } from '@/components/dashboard/ui';
import { Picker, type Choice } from '@/components/inbox/picker';
import { inputClass, Labelled, WorkDrawer } from '@/components/teamwork/shared';
import { errorMessage } from '@/lib/ops-api';
import { RULE_TOPICS, rulesApi, type RuleInput, type TeamRule } from '@/lib/rules-api';

const NEW: RuleInput = {
  topic: 'pets', title: '', body: '', propertyKeys: [], startsOn: null, endsOn: null, yearly: false, active: true,
};

export function RuleDrawer({
  rule,
  homes,
  onClose,
  onSaved,
}: {
  rule: TeamRule | null;
  homes: Choice[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<RuleInput>(() =>
    rule
      ? {
          topic: rule.topic, title: rule.title, body: rule.body, propertyKeys: rule.propertyKeys,
          startsOn: rule.startsOn, endsOn: rule.endsOn, yearly: rule.yearly, active: rule.active,
        }
      : NEW,
  );
  const [some, setSome] = useState(form.propertyKeys.length > 0);
  const [dated, setDated] = useState(!!(form.startsOn || form.endsOn));
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);
  const set = (patch: Partial<RuleInput>) => setForm((f) => ({ ...f, ...patch }));

  const missing =
    !form.title.trim() || !form.body.trim()
      ? 'Write a name and the rule itself.'
      : some && !form.propertyKeys.length
        ? 'Choose at least one home.'
        : dated && form.yearly && !(form.startsOn && form.endsOn)
          ? 'A rule that returns every year needs a first and a last day.'
          : dated && !form.startsOn && !form.endsOn
            ? 'Choose the dates.'
            : null;

  const run = async (work: () => Promise<void>, done: string) => {
    setBusy(true);
    try {
      await work();
      toast.success(done);
      onSaved();
      onClose();
    } catch (e) {
      toast.error(errorMessage(e, 'It was not saved. Try again.'));
      setBusy(false);
    }
  };
  const save = () =>
    run(
      () =>
        rulesApi.save(
          {
            ...form,
            propertyKeys: some ? form.propertyKeys : [],
            startsOn: dated ? form.startsOn : null,
            endsOn: dated ? form.endsOn : null,
            yearly: dated && form.yearly,
          },
          rule?.id,
        ),
      rule ? 'The rule is changed' : 'The rule is added',
    );
  const radio = 'flex items-center gap-2.5 py-1';

  return (
    <WorkDrawer
      title={rule ? 'Change rule' : 'Add a rule'}
      subtitle="Everyone in the team sees it, and every AI answer follows it"
      onClose={onClose}
      footer={
        <>
          {rule ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => (sure ? void run(() => rulesApi.remove(rule.id), 'The rule is deleted') : setSure(true))}
              className={quietButton}
            >
              {sure ? 'Yes, delete it for good' : 'Delete'}
            </button>
          ) : null}
          <button type="button" disabled={busy || !!missing} onClick={() => void save()} className={primaryButton}>
            {busy ? 'Saving…' : 'Save rule'}
          </button>
        </>
      }
    >
      <Labelled id="rule-topic" label="About">
        <select id="rule-topic" value={form.topic} onChange={(e) => set({ topic: e.target.value })} className={inputClass}>
          {RULE_TOPICS.map((t) => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>
      </Labelled>
      <Labelled id="rule-title" label="Name">
        <input id="rule-title" maxLength={140} value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="Pets are welcome at every home in winter" className={inputClass} />
      </Labelled>
      <Labelled id="rule-body" label="The rule" hint="Write what to do, what never to do, and any amounts.">
        <textarea id="rule-body" rows={6} maxLength={3000} value={form.body} onChange={(e) => set({ body: e.target.value })} className={inputClass} />
      </Labelled>
      <fieldset>
        <legend className="mb-1 font-semibold">Homes</legend>
        <label className={radio}>
          <input type="radio" name="rule-homes" checked={!some} onChange={() => setSome(false)} /> Every home
        </label>
        <label className={radio}>
          <input type="radio" name="rule-homes" checked={some} onChange={() => setSome(true)} /> Only some homes
        </label>
        {some ? (
          <div className="mt-2">
            <Picker label="Homes" any="None" multiple choices={homes} selected={form.propertyKeys} onChange={(propertyKeys) => set({ propertyKeys })} />
          </div>
        ) : null}
      </fieldset>
      <fieldset>
        <legend className="mb-1 font-semibold">When</legend>
        <label className={radio}>
          <input type="radio" name="rule-when" checked={!dated} onChange={() => setDated(false)} /> Always
        </label>
        <label className={radio}>
          <input type="radio" name="rule-when" checked={dated} onChange={() => setDated(true)} /> Between two dates
        </label>
        {dated ? (
          <div className="mt-2 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Labelled id="rule-from" label="First day">
                <input id="rule-from" type="date" value={form.startsOn ?? ''} onChange={(e) => set({ startsOn: e.target.value || null })} className={`${inputClass} dark:[color-scheme:dark]`} />
              </Labelled>
              <Labelled id="rule-to" label="Last day">
                <input id="rule-to" type="date" value={form.endsOn ?? ''} onChange={(e) => set({ endsOn: e.target.value || null })} className={`${inputClass} dark:[color-scheme:dark]`} />
              </Labelled>
            </div>
            <label className={radio}>
              <input type="checkbox" checked={form.yearly} onChange={(e) => set({ yearly: e.target.checked })} /> The same dates every year
            </label>
            <p className="text-sm text-[var(--cc-mute)]">The dates are compared with the nights of the guest&apos;s stay, not with the day they write.</p>
          </div>
        ) : null}
      </fieldset>
      <label className={radio}>
        <input type="checkbox" checked={form.active} onChange={(e) => set({ active: e.target.checked })} /> In use
      </label>
      {missing ? <p className="text-[var(--cc-mute)]">{missing}</p> : null}
    </WorkDrawer>
  );
}
