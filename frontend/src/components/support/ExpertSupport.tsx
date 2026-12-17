'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { api } from '@/lib/axios'
import { useAuthStore } from '@/store/auth.store'
export interface SupportContacts {
  whatsapp: string
  email: string
  hours: string
}
export function ContactOptions({ contacts }: { contacts: SupportContacts | null }) {
  const number = contacts?.whatsapp.replace(/[^0-9]/g, '')
  return (
    <div className="support-contact-options">
      {number && /^\d{8,15}$/.test(number) && (
        <a
          href={
            'https://wa.me/' +
            number +
            '?text=' +
            encodeURIComponent('Hello DigiAbroad, I need assistance with my study abroad journey.')
          }
          target="_blank"
          rel="noopener noreferrer"
          className="ws-button secondary"
        >
          Chat on WhatsApp
        </a>
      )}
      <Link href="/support#callback" className="ws-button secondary">
        Request a callback
      </Link>
      {contacts?.email && (
        <a className="ws-button secondary" href={'mailto:' + contacts.email}>
          Email support
        </a>
      )}
      <Link href="/support">Assigned consultant and support workspace</Link>
      <p className="ws-muted">
        Support hours: {contacts?.hours || 'Loading'}. Callback timing depends on staff
        availability.
      </p>
    </div>
  )
}
export function ExpertSupport() {
  const user = useAuthStore((s) => s.user),
    pathname = usePathname(),
    dialog = useRef<HTMLDialogElement>(null),
    trigger = useRef<HTMLButtonElement>(null)
  const [contacts, setContacts] = useState<SupportContacts | null>(null)
  const [bottom, setBottom] = useState<number | null>(24)
  useEffect(() => {
    let frame = 0
    const position = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const button = trigger.current
        if (!button || dialog.current?.open) return
        const bounds = button.getBoundingClientRect()
        const controls = Array.from(document.querySelectorAll('.workspace-content button, .workspace-content a, .workspace-content input, .workspace-content select, .workspace-content textarea, .mobile-shortcuts'))
          .map(element => element.getBoundingClientRect())
          .filter(rect => rect.width > 0 && rect.height > 0)
        const safe = [24, 88, 152].find(offset => {
          const top = window.innerHeight - offset - bounds.height
          return !controls.some(rect => rect.left < bounds.right + 8 && rect.right > bounds.left - 8 && rect.top < top + bounds.height + 8 && rect.bottom > top - 8)
        })
        setBottom(safe ?? null)
      })
    }
    const observer = new ResizeObserver(position)
    const content = document.querySelector('.workspace-container')
    if (content) observer.observe(content)
    document.addEventListener('scroll', position, true)
    window.addEventListener('resize', position)
    position()
    return () => { cancelAnimationFrame(frame); observer.disconnect(); document.removeEventListener('scroll', position, true); window.removeEventListener('resize', position) }
  }, [pathname, user?.role])
  useEffect(() => {
    if (user?.role === 'student')
      void api
        .get('/document-workflow/contacts')
        .then((r) => setContacts(r.data))
        .catch(() => {})
  }, [user?.role])
  if (
    user?.role !== 'student' ||
    /^\/(documents|visa-preparation|onboarding|profile|settings|support)(\/|$)/.test(pathname)
  )
    return null
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="expert-support-trigger"
        style={{ bottom: bottom ?? 24, visibility: bottom === null ? 'hidden' : undefined }}
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        Talk to Expert
      </button>
      <dialog
        ref={dialog}
        className="expert-support-dialog"
        aria-labelledby="expert-support-title"
        onClose={() => trigger.current?.focus()}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close()
        }}
      >
        <div className="section-row">
          <h2 id="expert-support-title">Talk to a DigiAbroad expert</h2>
          <button
            type="button"
            className="ws-button secondary"
            onClick={() => dialog.current?.close()}
          >
            Close
          </button>
        </div>
        <p>
          Need help with your study abroad journey? Do not send passports or financial documents
          through chat.
        </p>
        <ContactOptions contacts={contacts} />
      </dialog>
    </>
  )
}
