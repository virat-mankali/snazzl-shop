import { useState, type ReactNode } from 'react';

// A keyed queue isolates late events when switching colours or replacing files.
export function PhotoSequence({ sources, children }: {
  sources: string[];
  children: (allowed: (url: string) => boolean, settled: (url: string) => void) => ReactNode;
}) {
  const unique = [...new Set(sources)];
  return <Queue key={JSON.stringify(unique)} sources={unique}>{children}</Queue>;
}

function Queue({ sources, children }: Parameters<typeof PhotoSequence>[0]) {
  const [index, setIndex] = useState(0);
  return children(
    url => sources.indexOf(url) <= index,
    url => setIndex(current => sources[current] === url ? current + 1 : current),
  );
}
