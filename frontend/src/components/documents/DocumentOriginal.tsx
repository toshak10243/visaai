'use client'
import { useCallback, useEffect, useState } from 'react'
import Image from 'next/image'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

export function DocumentOriginal({
  endpoint,
  filename,
  pageNumber = 1,
  imageRegion,
  pdfPageEndpoint,
}: {
  endpoint: string
  filename: string
  pageNumber?: number
  imageRegion?: { width: number; height: number; bbox: number[][] } | null
  pdfPageEndpoint?: string
}) {
  const [loadedFile, setFile] = useState<{ url: string; type: string; endpoint: string } | null>(
    null
  )
  const file = loadedFile?.endpoint === endpoint ? loadedFile : null
  const [failure, setFailure] = useState<{ message: string; endpoint: string } | null>(null)
  const error = failure?.endpoint === endpoint ? failure.message : ''
  const setError = useCallback((message: string) => setFailure({ message, endpoint }), [endpoint])
  const [retry, setRetry] = useState(0)
  const [zoom, setZoom] = useState(100)
  const [rendered, setRendered] = useState<{ url: string; page: number; endpoint: string } | null>(
    null
  )
  useEffect(() => {
    if (
      !file ||
      !['application/pdf', DOCX].includes(file.type) ||
      (file.type === DOCX && pageNumber === 1) ||
      !pdfPageEndpoint
    )
      return
    let active = true,
      url = ''
    const abort = new AbortController()
    api
      .get<Blob>(`${pdfPageEndpoint}/${pageNumber}`, { responseType: 'blob', signal: abort.signal })
      .then((response) => {
        if (!active) return
        if (response.data.type !== 'image/png') throw new Error('Unsupported page preview')
        url = URL.createObjectURL(response.data)
        setRendered({ url, page: pageNumber, endpoint: pdfPageEndpoint })
        setError('')
      })
      .catch((cause) => {
        if (active)
          setError(
            apiErrorMessage(
              cause,
              'Page preview unavailable. Download the original or retry shortly.'
            )
          )
      })
    return () => {
      active = false
      abort.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [file, pdfPageEndpoint, pageNumber, retry, setError])
  useEffect(() => {
    let active = true,
      url = ''
    const abort = new AbortController()
    api
      .get<Blob>(endpoint, { responseType: 'blob', signal: abort.signal })
      .then((response) => {
        if (!active) return
        if (!['application/pdf', DOCX, 'image/png', 'image/jpeg'].includes(response.data.type))
          throw new Error('Unsupported preview format')
        url = URL.createObjectURL(response.data)
        setFile({ url, type: response.data.type, endpoint })
        setError('')
      })
      .catch((cause) => {
        if (active)
          setError(
            apiErrorMessage(
              cause,
              'Could not load the private original. Retry or download from the document list.'
            )
          )
      })
    return () => {
      active = false
      abort.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [endpoint, retry, setError])
  return (
    <section className="original-preview">
      <h3>Original document</h3>
      {error ? (
        <div role="alert">
          <p>{error}</p>
          {file && (
            <a className="ws-button secondary" href={file.url} download={filename}>
              Download original
            </a>
          )}
          <button className="ws-button secondary" onClick={() => setRetry((value) => value + 1)}>
            Retry preview
          </button>
        </div>
      ) : !file ? (
        <p role="status">Loading private document…</p>
      ) : (
        <>
          <a className="ws-button secondary" href={file.url} download={filename}>
            Download original
          </a>
          {file.type === DOCX && pageNumber === 1 ? (
            <p>
              Word text and tables are logical blocks, not rendered pages. Select an extracted
              embedded image to inspect it, or download the original Word document.
            </p>
          ) : file.type === 'application/pdf' && !pdfPageEndpoint ? (
            <>
              <iframe
                title="Original PDF document"
                src={`${file.url}#page=${pageNumber}`}
                sandbox=""
              />
              <p>If the browser cannot display this PDF, download it for inspection.</p>
            </>
          ) : ['application/pdf', DOCX].includes(file.type) &&
            (!rendered || rendered.page !== pageNumber || rendered.endpoint !== pdfPageEndpoint) ? (
            <p role="status">Rendering private PDF page…</p>
          ) : (
            <div>
              <div className="button-row preview-toolbar" aria-label="Image magnification">
                <button
                  type="button"
                  className="ws-button secondary"
                  disabled={zoom === 100}
                  onClick={() => setZoom((value) => Math.max(100, value - 50))}
                >
                  Zoom out
                </button>
                <span aria-live="polite">{zoom}%</span>
                <button
                  type="button"
                  className="ws-button secondary"
                  disabled={zoom === 400}
                  onClick={() => setZoom((value) => Math.min(400, value + 50))}
                >
                  Zoom in
                </button>
              </div>
              <div
                tabIndex={0}
                role="region"
                aria-label="Scrollable original document image"
                style={{ overflow: 'auto', maxHeight: 650, marginTop: 14 }}
              >
                <div style={{ position: 'relative', width: `${zoom}%` }}>
                  <Image
                    unoptimized
                    src={['application/pdf', DOCX].includes(file.type) ? rendered!.url : file.url}
                    alt={
                      file.type === DOCX
                        ? 'Original embedded Word document image'
                        : file.type === 'application/pdf'
                          ? 'Rendered PDF page for comparison'
                          : 'Uploaded document for comparison'
                    }
                    width={1200}
                    height={1600}
                    style={{
                      display: 'block',
                      width: '100%',
                      height: 'auto',
                      maxHeight: 'none',
                      marginTop: 0,
                    }}
                  />
                  {imageRegion && imageRegion.width > 0 && imageRegion.height > 0 && (
                    <svg
                      role="img"
                      aria-label="Detected source region"
                      viewBox={`0 0 ${imageRegion.width} ${imageRegion.height}`}
                      style={{
                        position: 'absolute',
                        inset: 0,
                        width: '100%',
                        height: '100%',
                        pointerEvents: 'none',
                      }}
                    >
                      <polygon
                        points={imageRegion.bbox.map((p) => p.join(',')).join(' ')}
                        fill="rgba(210,169,63,.15)"
                        stroke="#a87916"
                        strokeWidth={Math.max(imageRegion.width / 400, 2)}
                      />
                    </svg>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  )
}
