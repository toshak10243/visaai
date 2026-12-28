"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/axios";
import { apiErrorMessage } from "@/lib/api-error";

type Status = {
  availability: string;
  authorized?: boolean;
  job?: { state: string; attempts: number } | null;
};
type Answer = {
  status: string;
  evidence?: { text: string; page?: number | null }[];
};
export function KnowledgePanel({ documentId }: { documentId: string }) {
  const [status, setStatus] = useState<Status | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [consent, setConsent] = useState(false),
    [question, setQuestion] = useState(""),
    [answer, setAnswer] = useState<Answer | null>(null);
  async function ask(event: React.FormEvent) {
    event.preventDefault();
    if (!question.trim()) return;
    setBusy(true);
    setError("");
    setAnswer(null);
    try {
      const response = await api.post<Answer>(
        `/documents/${documentId}/knowledge/retrieve`,
        { query: question.trim(), mode: "hybrid", purpose: "future-interview" },
      );
      setAnswer(response.data);
    } catch (e) {
      setError(apiErrorMessage(e, "Could not search this document."));
    } finally {
      setBusy(false);
    }
  }
  async function refresh() {
    try {
      setStatus(
        (await api.get<Status>(`/documents/${documentId}/knowledge`)).data,
      );
    } catch {
      setStatus(null);
    }
  }
  useEffect(() => {
    let active = true;
    void api
      .get<Status>(`/documents/${documentId}/knowledge`)
      .then((r) => {
        if (active) setStatus(r.data);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [documentId]);
  async function action(name: string) {
    setBusy(true);
    setError("");
    try {
      await api.post(
        `/documents/${documentId}/knowledge/${name}`,
        name === "authorize" ? { acknowledgeLocalIndexing: true } : {},
      );
      await refresh();
    } catch (e) {
      setError(apiErrorMessage(e, "Document search is unavailable."));
    } finally {
      setBusy(false);
    }
  }
  if (!status) return null;
  return (
    <section className="workspace-panel" aria-labelledby="knowledge-heading">
      <h2 id="knowledge-heading">Ask about this document</h2>
      <p>
        Ask a question and see the matching lines from your confirmed
        document. Search runs on this computer only and does not write answers
        of its own.
      </p>
      {status.availability === "DISABLED" ? (
        <p>
          Private document search is not enabled pending security and owner
          approval.
        </p>
      ) : (
        <>
          {!status.authorized ? (
            <>
              <label className="ws-checkbox-row">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                />
                Allow search inside this confirmed document
              </label>
              <div className="button-row">
                <button
                  className="ws-button"
                  disabled={busy || !consent}
                  onClick={() => void action("authorize")}
                >
                  Allow local document search
                </button>
              </div>
            </>
          ) : status.job?.state === "ready" ? (
            <form onSubmit={(event) => void ask(event)}>
              <label className="ws-field" htmlFor="knowledge-question">
                Your question
                <input
                  id="knowledge-question"
                  value={question}
                  maxLength={300}
                  placeholder="For example: Does the candidate know Python?"
                  onChange={(e) => setQuestion(e.target.value)}
                />
              </label>
              <div className="button-row">
                <button className="ws-button" disabled={busy || !question.trim()}>
                  {busy ? "Searching..." : "Ask"}
                </button>
              </div>
            </form>
          ) : null}
          {answer && (
            <div role="status">
              {answer.status === "STRUCTURED_SERVICE_REQUIRED" ? (
                <p>Exact numbers and identifiers are in the details list above.</p>
              ) : !answer.evidence?.length ? (
                <p>
                  No matching line was found. Try shorter words from the
                  document, such as a skill, subject or organisation name.
                </p>
              ) : (
                answer.evidence.map((item, index) => (
                  <blockquote key={index} className="knowledge-answer">
                    {item.text}
                    {item.page ? <small>Page {item.page}</small> : null}
                  </blockquote>
                ))
              )}
            </div>
          )}
          {status.authorized && (
            <div className="button-row">
              <button
                className="ws-text-button"
                disabled={busy}
                onClick={() => void action("index")}
              >
                Prepare search again
              </button>
              <button
                className="ws-text-button"
                disabled={busy}
                onClick={() => void action("revoke")}
              >
                Turn off search for this document
              </button>
              <button
                className="ws-text-button"
                disabled={busy}
                onClick={() => void refresh()}
              >
                Refresh
              </button>
            </div>
          )}
          <p role="status">
            {status.job
              ? `Search preparation: ${status.job.state}`
              : "Search has not been prepared for this document."}
          </p>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}

export function ExtractedContentSearch({
  pages,
}: {
  pages: { number: number; text: string; method: string }[];
}) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const groups = useRef<(HTMLDetailsElement | null)[]>([]);
  const selected = query.trim()
    ? pages.filter((p) =>
        p.text.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
      )
    : pages;
  function navigate(offset: number) {
    if (!selected.length) return;
    const next = (active + offset + selected.length) % selected.length;
    setActive(next);
    const group = groups.current[next];
    if (group) {
      group.open = true;
      group.scrollIntoView({ block: "center", behavior: "auto" });
      group.querySelector("summary")?.focus();
    }
  }
  return (
    <section
      className="workspace-panel"
      aria-labelledby="extracted-search-heading"
    >
      <h2 id="extracted-search-heading">Complete extracted text</h2>
      <label className="ws-field" htmlFor="extracted-content-query">
        Find text in this extraction
        <input
          id="extracted-content-query"
          type="search"
          maxLength={120}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
        />
      </label>
      <p role="status">
        {selected.length} matching page or logical block groups. Extraction
        limits and unreadable content remain listed below.
      </p>
      {query.trim() && (
        <div
          className="button-row"
          aria-label="Extracted text search navigation"
        >
          <button
            type="button"
            className="ws-button"
            disabled={!selected.length}
            onClick={() => navigate(-1)}
          >
            Previous matching group
          </button>
          <button
            type="button"
            className="ws-button"
            disabled={!selected.length}
            onClick={() => navigate(1)}
          >
            Next matching group
          </button>
          <span>
            {selected.length
              ? `Group ${active + 1} of ${selected.length}`
              : "No matching text"}
          </span>
        </div>
      )}
      {selected.map((p, i) => (
        <details
          key={p.number}
          ref={(element) => {
            groups.current[i] = element;
          }}
        >
          <summary>
            {p.method === "docx-text"
              ? "Word logical content"
              : `Source page ${p.number}`}{" "}
            · {p.method}
          </summary>
          <pre
            style={{
              whiteSpace: "pre-wrap",
              overflowWrap: "anywhere",
              fontFamily: "inherit",
              maxHeight: 480,
              overflow: "auto",
            }}
            tabIndex={0}
            aria-label={`Complete extracted content ${p.number}`}
          >
            {query.trim()
              ? p.text
                  .split(
                    new RegExp(
                      `(${query.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`,
                      "gi",
                    ),
                  )
                  .map((part, index) =>
                    part.toLocaleLowerCase() ===
                    query.trim().toLocaleLowerCase() ? (
                      <mark key={index}>{part}</mark>
                    ) : (
                      part
                    ),
                  )
              : p.text}
          </pre>
        </details>
      ))}
    </section>
  );
}
