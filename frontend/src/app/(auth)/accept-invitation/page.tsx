'use client'
import { Suspense, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { api } from '@/lib/axios'
import { apiErrorMessage } from '@/lib/api-error'
function Invitation() {
  const token = useSearchParams().get('token') || '',
    [firstName, setFirst] = useState(''),
    [lastName, setLast] = useState(''),
    [password, setPassword] = useState(''),
    [confirm, setConfirm] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [done, setDone] = useState(false)
  if (done)
    return (
      <div>
        <h1 className="text-2xl font-semibold">Your account is ready</h1>
        <Link href="/login" className="text-primary underline">
          Sign in to DigiAbroad
        </Link>
      </div>
    )
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold">Accept consultant invitation</h1>
      <p className="text-text-muted text-sm">
        Your account role is assigned by the administrator. This invitation expires and can only be
        used once.
      </p>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault()
          if (password !== confirm) {
            setError('Passwords must match.')
            return
          }
          setBusy(true)
          setError('')
          try {
            await api.post('/auth/invitations/accept', { token, firstName, lastName, password })
            setPassword('')
            setConfirm('')
            setDone(true)
          } catch (e) {
            setError(apiErrorMessage(e, 'Could not accept the invitation.'))
          } finally {
            setBusy(false)
          }
        }}
      >
        {[
          {
            id: 'invite-first',
            label: 'First name',
            value: firstName,
            change: setFirst,
            type: 'text',
          },
          {
            id: 'invite-last',
            label: 'Last name (optional)',
            value: lastName,
            change: setLast,
            type: 'text',
          },
          {
            id: 'invite-password',
            label: 'Passphrase (15–128 characters)',
            value: password,
            change: setPassword,
            type: 'password',
          },
          {
            id: 'invite-confirm',
            label: 'Confirm passphrase',
            value: confirm,
            change: setConfirm,
            type: 'password',
          },
        ].map((f) => (
          <div key={f.id}>
            <label htmlFor={f.id} className="block text-sm">
              {f.label}
            </label>
            <input
              id={f.id}
              type={f.type}
              value={f.value}
              required={f.id !== 'invite-last'}
              autoComplete={
                f.type === 'password'
                  ? 'new-password'
                  : f.id === 'invite-first'
                    ? 'given-name'
                    : 'family-name'
              }
              className="border-border-strong w-full rounded border p-3"
              onChange={(e) => f.change(e.target.value)}
            />
          </div>
        ))}
        {error && (
          <p role="alert" className="text-error text-sm">
            {error}
          </p>
        )}
        <button
          disabled={busy || !token}
          className="bg-primary w-full rounded p-3 text-white disabled:opacity-50"
        >
          {busy ? 'Creating account…' : 'Create consultant account'}
        </button>
      </form>
    </div>
  )
}
export default function Page() {
  return (
    <Suspense fallback={<p>Loading invitation…</p>}>
      <Invitation />
    </Suspense>
  )
}
