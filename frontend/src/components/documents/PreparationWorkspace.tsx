'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/axios';
import { useAuthStore } from '@/store/auth.store';
import { DocumentOriginal } from '@/components/documents/DocumentOriginal';
import { ReviewHistory } from '@/components/documents/ReviewHistory';
import { EvidenceChecks } from '@/components/documents/EvidenceChecks';
import { DocumentUsage } from '@/components/documents/DocumentUsage';
import { reviewLabels, documentNextAction } from '@/lib/document-review';
import type { ReviewEvent, ReviewReport } from '@/lib/document-review';
import { apiErrorMessage } from '@/lib/api-error';
import { ConfirmDialog } from '@/components/layout/ConfirmDialog';

type Report = ReviewReport & {
  intelligenceResultId?: string;
  stage?: string;
  rawText?: string;
  fields?: Record<string, string>;
  confirmedFields?: Record<string, string>;
  findings?: string[];
  error?: string;
  pageCount?: number;
  provider?: string;
};
type Document = {
  id: string;
  title: string;
  documentType: string;
  status: string;
  originalFileName: string;
  reviewRevision: number;
  verificationReport: Report | null;
};
const categories = [
  'passport',
  'marksheet_10',
  'marksheet_12',
  'transcript',
  'degree',
  'ielts_trf',
  'bank_statement',
  'loan_letter',
  'resume',
  'gap_letter',
  'pcc',
];
const categoryLabels: Record<string, string> = {
  passport: 'Passport',
  marksheet_10: 'Class 10 marksheet',
  marksheet_12: 'Class 12 marksheet',
  transcript: 'Academic transcript',
  degree: 'Degree certificate',
  ielts_trf: 'English test result',
  bank_statement: 'Bank statement',
  loan_letter: 'Education loan letter',
  resume: 'Resume / CV',
  gap_letter: 'Study gap explanation',
  pcc: 'Police clearance certificate',
};
const message = (error: unknown) =>
  apiErrorMessage(error, 'Request failed. Please retry.');
export default function DocumentsPage() {
  const user = useAuthStore((s) => s.user);
  const [docs, setDocs] = useState<Document[]>([]);
  const [jobs, setJobs] = useState<
    {
      id: string;
      documentId: string;
      status: string;
      attempts: number;
      errorCode: string | null;
    }[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [type, setType] = useState('passport');
  const [file, setFile] = useState<File | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Document | null>(null);
  const [selected, setSelected] = useState<Document | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [history, setHistory] = useState<ReviewEvent[]>([]);
  const [historyError, setHistoryError] = useState('');
  useEffect(() => {
    if (!selected) return;
    let active = true;
    api
      .get<ReviewEvent[]>(`/documents/${selected.id}/history`)
      .then((r) => {
        if (active) setHistory(r.data);
      })
      .catch(() => {
        if (active)
          setHistoryError(
            'Could not load review history. Close and reopen this document to retry.',
          );
      });
    return () => {
      active = false;
    };
  }, [selected]);
  const load = useCallback(() => {
    return Promise.all([
      api.get<Document[]>('/documents/my-docs'),
      api.get<typeof jobs>('/documents/extraction-jobs'),
    ])
      .then(([r, j]) => {
        setDocs(r.data);
        setJobs(j.data);
      })
      .catch((e) => setError(message(e)))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  const hasActiveJobs = jobs.some((j) =>
    ['pending', 'processing'].includes(j.status),
  );
  useEffect(() => {
    if (!hasActiveJobs) return;
    const timer = setInterval(() => {
      void Promise.all([
        api.get<Document[]>('/documents/my-docs'),
        api.get<typeof jobs>('/documents/extraction-jobs'),
      ])
        .then(([d, j]) => {
          setDocs(d.data);
          setJobs(j.data);
        })
        .catch((e) => setError(message(e)));
    }, 5000);
    return () => clearInterval(timer);
  }, [hasActiveJobs]);
  async function action(key: string, run: () => Promise<unknown>) {
    setBusy(key);
    setError('');
    try {
      await run();
      await load();
    } catch (e) {
      setError(message(e));
      await load();
    } finally {
      setBusy('');
    }
  }
  function review(doc: Document) {
    setHistory([]);
    setHistoryError('');
    setSelected(doc);
    setFields(
      doc.verificationReport?.confirmedFields ||
        doc.verificationReport?.fields ||
        {},
    );
  }
  return (
    <div className="workspace-page">
      <header className="workspace-title">
        <div>
          <p className="ws-eyebrow">DOCUMENT PREPARATION</p>
          <h1>Your document workspace</h1>
          <p>
            Upload a clear scan, extract its text, then check the details. Every
            document requires consultant review. Extraction and preparation
            checks do not certify authenticity or visa eligibility.
          </p>
        </div>
        <Link className="ws-button secondary" href="/checklist">
          View checklist
        </Link>
        {['admin', 'consultant'].includes(user?.role || '') && (
          <Link className="ws-button secondary" href="/reviews">
            Open consultant review queue
          </Link>
        )}
      </header>
      <ol className="document-steps" aria-label="Document preparation steps">
        <li>
          <span>1</span>Upload privately
        </li>
        <li>
          <span>2</span>Extract details
        </li>
        <li>
          <span>3</span>Check & confirm
        </li>
        <li>
          <span>4</span>Consultant review
        </li>
      </ol>
      <DocumentUsage />
      {error && (
        <div role="alert" className="p-4 border border-red-300 text-red-800">
          {error}
        </div>
      )}
      <form
        className="workspace-panel space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!file) return;
          const uploadForm = e.currentTarget;
          void action('upload', async () => {
            const body = new FormData();
            body.append('documentType', type);
            body.append('file', file);
            await api.post('/documents/upload', body, {
              headers: { 'Content-Type': 'multipart/form-data' },
            });
            setFile(null);
            uploadForm.reset();
          });
        }}
      >
        <h2>Upload a document</h2>
        <p>
          PDF, JPG or PNG. Maximum 10 MB; PDF maximum 5 pages. Use separate
          uploads for separate documents. Current OCR scope is printed English
          text; check every extracted field before submitting.
        </p>
        <label className="block">
          Document category
          <select
            className="block border p-3 w-full"
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {categoryLabels[c]}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          Scanned file
          <input
            className="block border p-3 w-full"
            type="file"
            accept="application/pdf,image/jpeg,image/png"
            required
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
        </label>
        <button
          className="ws-button"
          disabled={!!busy || !file || file.size > 10 * 1024 * 1024}
        >
          {busy === 'upload' ? 'Uploading…' : 'Upload privately'}
        </button>
        {file && file.size > 10 * 1024 * 1024 && (
          <p role="alert">Choose a file smaller than 10 MB.</p>
        )}
      </form>
      <ConfirmDialog
        open={!!deleteTarget}
        title="Remove this document?"
        description={`The stored file for “${deleteTarget?.title || 'this document'}” will be deleted. Review history is retained for audit.`}
        confirmLabel="Remove document"
        busy={!!busy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          const id = deleteTarget.id;
          void action('delete', async () => {
            await api.delete(`/documents/${id}`);
            if (selected?.id === id) setSelected(null);
          }).finally(() => setDeleteTarget(null));
        }}
      />
      <section className="space-y-3" aria-busy={loading || !!busy}>
        <h2>Your documents</h2>
        {loading ? (
          <p role="status">Loading documents…</p>
        ) : docs.length === 0 && error ? (
          <div className="workspace-panel ws-empty">
            <h3>Document list unavailable</h3>
            <p>
              Your files may still be saved. Reload the list before uploading
              again.
            </p>
            <button
              type="button"
              className="ws-button secondary"
              disabled={!!busy}
              onClick={() => {
                setError('');
                setLoading(true);
                void load();
              }}
            >
              Reload documents
            </button>
          </div>
        ) : docs.length === 0 ? (
          <div className="workspace-panel ws-empty">
            <h3>Your documents will appear here</h3>
            <p>
              Choose a category and upload your first scan using the form above.
            </p>
            <Link className="ws-text-button" href="/checklist">
              Review what to prepare
            </Link>
          </div>
        ) : (
          docs.map((doc) => (
            <article key={doc.id} className="workspace-panel space-y-3">
              <h3>{doc.title}</h3>
              <p>
                {doc.originalFileName ||
                  'Checklist item — upload a file to begin'}
              </p>
              <p>
                Status:{' '}
                {reviewLabels[doc.verificationReport?.stage || ''] ||
                  doc.verificationReport?.stage?.replaceAll('_', ' ') ||
                  doc.status.replaceAll('_', ' ')}
              </p>
              <p>{documentNextAction(doc.verificationReport?.stage)}</p>
              {doc.verificationReport?.intelligenceResultId && (
                <p>Processing finished. Review the original, extracted records and limitations before confirming. A completed job does not guarantee complete extraction.</p>
              )}
              {jobs
                .filter((j) => j.documentId === doc.id)
                .slice(0, 1)
                .map((j) => (
                  <p key={j.id} role="status">
                    Extraction job: {j.status} · attempts {j.attempts}
                    {j.errorCode ? ` · ${j.errorCode}` : ''}.{' '}
                    {j.status === 'pending'
                      ? 'Your file is saved. Processing will continue in the background.'
                      : ''}
                  </p>
                ))}
              {doc.verificationReport?.latestDecision && (
                <div className="review-reason">
                  <strong>Consultant feedback</strong>
                  <p>{doc.verificationReport.latestDecision.reason}</p>
                  <small>
                    {doc.verificationReport.latestDecision.reviewerName} ·{' '}
                    {new Date(
                      doc.verificationReport.latestDecision.reviewedAt,
                    ).toLocaleString()}
                  </small>
                </div>
              )}
              {doc.verificationReport?.error && (
                <p role="alert">{doc.verificationReport.error}</p>
              )}
              <div className="flex flex-wrap gap-3">
                {doc.originalFileName && (
                  <>
                    <button
                      disabled={
                        !!busy ||
                        jobs.some(
                          (j) =>
                            j.documentId === doc.id &&
                            ['pending', 'processing'].includes(j.status),
                        ) ||
                        ['review_requested', 'accepted', 'processing'].includes(
                          doc.verificationReport?.stage || '',
                        )
                      }
                      className="ws-button secondary"
                      onClick={() =>
                        void action(doc.id, async () => {
                          await api.post(
                            `/documents/${doc.id}/extract`,
                            {},
                            { timeout: 140000 },
                          );
                          setSelected(null);
                        })
                      }
                    >
                      {busy === doc.id ? 'Processing…' : 'Extract / retry'}
                    </button>
                    <button
                      disabled={!!busy}
                      className="ws-button secondary"
                      onClick={() =>
                        void action('download', async () => {
                          const response = await api.get(
                            `/documents/${doc.id}/file`,
                            { responseType: 'blob' },
                          );
                          const url = URL.createObjectURL(response.data);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = doc.originalFileName;
                          a.click();
                          setTimeout(() => URL.revokeObjectURL(url), 1000);
                        })
                      }
                    >
                      Download original
                    </button>
                    <button
                      className="ws-button secondary"
                      disabled={!!busy}
                      onClick={() =>
                        void action('report', async () => {
                          const response = await api.get(
                            `/documents/${doc.id}/report`,
                            { responseType: 'blob' },
                          );
                          const url = URL.createObjectURL(response.data);
                          const anchor = document.createElement('a');
                          anchor.href = url;
                          anchor.download = `DigiAbroad-report-${doc.id}.html`;
                          anchor.click();
                          setTimeout(() => URL.revokeObjectURL(url), 1000);
                        })
                      }
                    >
                      Download preparation report
                    </button>
                  </>
                )}
                {doc.verificationReport?.intelligenceResultId && (
                  <Link className="ws-button" href={`/documents/${doc.id}/review`}>
                    Review extracted details
                  </Link>
                )}
                {!doc.verificationReport?.intelligenceResultId && doc.verificationReport?.rawText !== undefined && (
                  <button
                    className="ws-button secondary"
                    onClick={() => review(doc)}
                  >
                    Review extraction
                  </button>
                )}
                <button
                  disabled={!!busy}
                  className="ws-button secondary"
                  onClick={() => setDeleteTarget(doc)}
                >
                  Delete
                </button>
              </div>
            </article>
          ))
        )}
      </section>
      {selected && (
        <section className="bg-white border rounded-md p-5 space-y-4">
          <h2>Review: {selected.title}</h2>
          <p>{documentNextAction(selected.verificationReport?.stage)}</p>
          <EvidenceChecks checks={selected.verificationReport?.checks} />
          {selected.originalFileName && (
            <DocumentOriginal
              key={selected.id}
              endpoint={`/documents/${selected.id}/file`}
              filename={selected.originalFileName}
            />
          )}
          <p>
            Provider: {selected.verificationReport?.provider}; pages:{' '}
            {selected.verificationReport?.pageCount}. OCR confidence is
            text-recognition confidence, not authenticity.
          </p>
          <ul>
            {selected.verificationReport?.findings?.map((f, i) => (
              <li key={i}>{f}</li>
            ))}
          </ul>
          <details>
            <summary>Read extracted text</summary>
            <pre className="whitespace-pre-wrap max-h-96 overflow-auto p-3">
              {selected.verificationReport?.rawText || 'No readable text'}
            </pre>
          </details>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void action('confirm', async () => {
                const response = await api.post(
                  `/documents/${selected.id}/confirm`,
                  { fields },
                );
                review(response.data);
              });
            }}
          >
            {['name', 'dateOfBirth', 'passportNumber', 'marks'].map((key) => (
              <label key={key} className="block">
                {key.replace(/([A-Z])/g, ' $1')}
                <input
                  className="block border p-3 w-full"
                  value={fields[key] || ''}
                  maxLength={150}
                  readOnly={
                    !['awaiting_confirmation', 'correction_required'].includes(
                      selected.verificationReport?.stage || '',
                    )
                  }
                  required={key === 'name'}
                  onChange={(e) =>
                    setFields({ ...fields, [key]: e.target.value })
                  }
                />
              </label>
            ))}
            <p>
              Confirm only information visible on the document. Corrections are
              stored separately from OCR output. Once submitted, these details
              are locked until a consultant requests corrections. Review
              outcomes appear here; email notifications are not yet enabled.
            </p>
            <button
              disabled={
                !!busy ||
                !['awaiting_confirmation', 'correction_required'].includes(
                  selected.verificationReport?.stage || '',
                )
              }
              className="ws-button secondary"
            >
              Confirm details & request review
            </button>
            <button
              type="button"
              className="border p-3 ml-3 rounded"
              onClick={() => setSelected(null)}
            >
              Close
            </button>
          </form>
          {historyError ? (
            <p role="alert">{historyError}</p>
          ) : (
            <ReviewHistory events={history} />
          )}
        </section>
      )}
    </div>
  );
}
