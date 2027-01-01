import { Suspense } from 'react';
import { GuideView } from '@/components/guide/guide-view';

export default function GuidePage() {
  return (
    <Suspense>
      <GuideView />
    </Suspense>
  );
}
