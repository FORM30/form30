import { Fragment } from 'react';

/** Kort text som bryts mellan meningarna när den inte ryms på en rad. */
export function Sentences({ text }: { text: string }) {
  const parts = text.split('. ');
  return <>{parts.map((part, i) => <Fragment key={part}><span className="inline-block">{part}{i < parts.length - 1 && '.'}</span> </Fragment>)}</>;
}
