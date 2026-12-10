'use client'
import { useState, useEffect } from 'react'
import { api } from '@/lib/axios'
import { useAuthStore } from '@/store/auth.store'
export function AssignedConsultant() {
  const user = useAuthStore((s) => s.user),
    [name, setName] = useState<string | null>(null),
    [error, setError] = useState(false)
  useEffect(() => {
    if (user?.role !== 'student') return
    let active = true
    void api
      .get<{ consultant: { firstName: string; lastName: string } | null }>('/my-consultant')
      .then((r) => {
        if (active) {
          setName(
            r.data.consultant
              ? `${r.data.consultant.firstName} ${r.data.consultant.lastName}`
              : 'Not assigned yet'
          )
          setError(false)
        }
      })
      .catch(() => {
        if (active) setError(true)
      })
    return () => {
      active = false
    }
  }, [user?.role])
  if (user?.role !== 'student') return null
  return (
    <section className="workspace-panel">
      <h2>Your consultant</h2>
      <p>
        {error
          ? 'Consultant details unavailable. Refresh the page to retry.'
          : name || 'Loading consultant details...'}
      </p>
      <p>
        Administrative assignment connects your submitted document reviews and university
        application support to your consultant.
      </p>
    </section>
  )
}
