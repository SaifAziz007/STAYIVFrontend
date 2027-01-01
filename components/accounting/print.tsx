import type { ReactNode } from 'react';

/** Prints only what is inside, without the menu of the app. */
export function PrintArea({ children }: { children: ReactNode }) {
  return (
    <>
      <style>{`@media print {
        body * { visibility: hidden; }
        #print-area, #print-area * { visibility: visible; }
        #print-area { position: absolute; inset: 0 auto auto 0; width: 100%; background: #fff; color: #000; }
        #print-area section, #print-area .print-wide { overflow: visible; border: 0; padding: 0; background: none; }
        #print-area tr { break-inside: avoid; }
        #print-area .no-print { display: none; }
        html, body, main, main * { overflow: visible !important; }
        body, body *:not(#print-area, #print-area *) { background: #fff !important; }
      }`}</style>
      <div id="print-area">{children}</div>
    </>
  );
}
