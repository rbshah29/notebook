import { Suspense } from 'react';
import SharedNotePage from '@/components/SharedNotePage';

/** A shared note at its custom link, e.g. /abcd-1. Real pages such as /share take precedence. */
export default function CustomLinkPage({ params }: PageProps<'/[slug]'>) {
  return (
    <Suspense fallback={<SharedNotePage link={null} />}>
      {params.then(({ slug }) => <SharedNotePage key={slug} link={{ slug }} />)}
    </Suspense>
  );
}
