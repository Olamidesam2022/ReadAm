import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import type { SummaryDoc } from './summaryDoc';

/** The lawyer summary as a plain page. Only visible on paper: see `.print-root` in index.css. */
export function PrintSummary({ content, onDone }: { content: SummaryDoc; onDone: () => void }) {
  useEffect(() => {
    window.addEventListener('afterprint', onDone);
    const timer = window.setTimeout(() => window.print(), 50);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('afterprint', onDone);
    };
  }, [onDone]);

  const table = (rows: Array<{ label: string; value: string }>) => (
    <table>
      <tbody>
        {rows.map((row, index) => (
          <tr key={index}>
            <th scope="row">{row.label}</th>
            <td>{row.value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  return createPortal(
    <div className="print-root" aria-hidden="true">
      <p className="font-semibold">ReadAm</p>
      <h1>{content.title}</h1>
      {content.meta.map((row) => (
        <p key={row.label}>
          {row.label}: {row.value}
        </p>
      ))}
      <div className="print-risk">
        <p className="print-risk-title">{content.risk.title}</p>
        <p>{content.risk.reason}</p>
        <p className="font-semibold">{content.risk.next}</p>
      </div>

      <h2>{content.summary.heading}</h2>
      <p>{content.summary.text}</p>

      <h2>{content.details.heading}</h2>
      {table(content.details.rows)}

      <h2>{content.flags.heading}</h2>
      {content.flags.items.length === 0 ? <p>{content.flags.empty}</p> : null}
      <ol>
        {content.flags.items.map((flag, index) => (
          <li key={index}>
            <p className="font-semibold">
              {flag.severity}: {flag.title}
            </p>
            <p>{flag.explanation}</p>
            <p>
              {flag.quoteLabel}: {flag.quote}
            </p>
          </li>
        ))}
      </ol>

      {content.dates ? (
        <>
          <h2>{content.dates.heading}</h2>
          {table(content.dates.rows)}
          <p>{content.dates.note}</p>
        </>
      ) : null}

      <h2>{content.checklist.heading}</h2>
      {content.checklist.items.length === 0 ? <p>{content.checklist.empty}</p> : null}
      <ul>
        {content.checklist.items.map((item, index) => (
          <li key={index}>
            <span className="print-box" />
            {item}
          </li>
        ))}
      </ul>

      {content.notes ? (
        <>
          <h2>{content.notes.heading}</h2>
          <p className="whitespace-pre-wrap">{content.notes.text}</p>
        </>
      ) : null}
      <p className="print-footer">{content.footer}</p>
    </div>,
    document.body,
  );
}
