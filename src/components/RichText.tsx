import { Fragment, ReactNode } from 'react';
import { Tex } from './Tex';

/** Inline markup: **bold**, `code`, $tex$. */
export function Inline({ text }: { text: string }) {
  const out: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\$[^$]+\$)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(<Fragment key={k++}>{text.slice(last, m.index)}</Fragment>);
    const t = m[0];
    if (t.startsWith('**')) out.push(<strong key={k++}>{t.slice(2, -2)}</strong>);
    else if (t.startsWith('`'))
      out.push(
        <code key={k++} className="rounded bg-neutral-100 px-1 font-mono text-[0.9em] dark:bg-neutral-800">
          {t.slice(1, -1)}
        </code>,
      );
    else out.push(<Tex key={k++} tex={t.slice(1, -1)} />);
    last = m.index + t.length;
  }
  if (last < text.length) out.push(<Fragment key={k++}>{text.slice(last)}</Fragment>);
  return <>{out}</>;
}

/** Paragraph list; consecutive "- " lines become a bullet list. */
export function RichParagraphs({ paras }: { paras: string[] }) {
  const blocks: ReactNode[] = [];
  let bullets: string[] = [];
  const flush = (key: number) => {
    if (bullets.length) {
      blocks.push(
        <ul key={`u${key}`} className="ml-5 list-disc space-y-1">
          {bullets.map((b, i) => (
            <li key={i}>
              <Inline text={b} />
            </li>
          ))}
        </ul>,
      );
      bullets = [];
    }
  };
  paras.forEach((p, i) => {
    if (p.startsWith('- ')) bullets.push(p.slice(2));
    else {
      flush(i);
      blocks.push(
        <p key={i}>
          <Inline text={p} />
        </p>,
      );
    }
  });
  flush(paras.length);
  return <div className="space-y-3 leading-relaxed">{blocks}</div>;
}
