"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/axios";
import { apiErrorMessage } from "@/lib/api-error";

type Status = {
  availability: string;
  authorized?: boolean;
  job?: { state: string; attempts: number } | null;
};
export function KnowledgePanel({ documentId }: { documentId: string }) {
  const [status, setStatus] = useState<Status | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [consent, setConsent] = useState(false);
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
      <h2 id="knowledge-heading">Related information</h2>
      <p>
        Document review and confirmation work independently from
        related-information search. Nothing is sent to an external AI provider.
      </p>
      {status.availability === "DISABLED" ? (
        <p>
          Private document search is not enabled pending security and owner
          approval.
        </p>
      ) : (
        <>
          <p>
            Local synthetic acceptance mode. This feature is not enabled for
            real student documents.
          </p>
          <label className="ws-field">
            <span>
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
              />{" "}
              Allow this confirmed specimen to be used in local
              related-information search.
            </span>
          </label>
          <div className="ws-actions">
            <button
              className="ws-button"
              disabled={busy || !consent}
              onClick={() => void action("authorize")}
            >
              Allow local document search
            </button>
            <button
              className="ws-button"
              disabled={busy || !status.authorized}
              onClick={() => void action("index")}
            >
              Prepare related information
            </button>
            <button
              className="ws-button"
              disabled={busy || !status.authorized}
              onClick={() => void action("revoke")}
            >
              Remove search authorization
            </button>
            <button
              className="ws-button"
              disabled={busy}
              onClick={() => void refresh()}
            >
              Refresh availability
            </button>
          </div>
          <p role="status">
            {status.job
              ? `Preparation: ${status.job.state}`
              : "Related information has not been prepared."}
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
  const selected = query.trim()
    ? pages.filter((p) =>
        p.text.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
      )
    : pages;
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
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <p role="status">
        {selected.length} matching page or logical block groups. Extraction
        limits and unreadable content remain listed below.
      </p>
      {selected.map((p) => (
        <details key={p.number}>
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
            {p.text}
          </pre>
        </details>
      ))}
    </section>
  );
}
