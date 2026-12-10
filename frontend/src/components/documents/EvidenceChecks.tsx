import type { ReviewReport } from '@/lib/document-review';
export function EvidenceChecks({ checks }: Pick<ReviewReport, 'checks'>) {
  if (!checks?.length) return null;
  return (
    <section className="border rounded p-4 my-4">
      <h3>Evidence checks</h3>
      <p>
        These checks identify internal inconsistencies. They do not prove
        authenticity or visa eligibility. Compare each finding with the original
        scan.
      </p>
      {checks.map((c, i) => (
        <article key={c.code + ':' + i} className="border-t py-3">
          <strong>
            {c.code.replaceAll('_', ' ')}: {c.status}
          </strong>
          <p>{c.reason}</p>
          {c.evidence.map((e) => (
            <p className="break-words text-sm" key={e.line}>
              OCR line {e.line}: {e.text}
            </p>
          ))}
        </article>
      ))}
    </section>
  );
}
