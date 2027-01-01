import type { FieldErrors, FieldValues } from 'react-hook-form';

/** An empty number field is "not filled in". As NaN it would stop the whole form from saving. */
export const numberField = {
  setValueAs: (value: unknown): number | undefined => {
    if (value === '' || value === null || value === undefined) return undefined;
    const number = Number(value);
    return Number.isNaN(number) ? undefined : number;
  },
};

/** The first problem in a form, for a message next to the save button. */
export function firstProblem<T extends FieldValues>(errors: FieldErrors<T>): string {
  const find = (node: unknown): string | null => {
    if (!node || typeof node !== 'object') return null;
    const { message } = node as { message?: unknown };
    if (typeof message === 'string' && message) return message;
    for (const [key, child] of Object.entries(node)) {
      if (key === 'ref') continue;
      const found = find(child);
      if (found) return found;
    }
    return null;
  };
  return `Not saved. ${find(errors) ?? 'Please check the fields above'}.`;
}
