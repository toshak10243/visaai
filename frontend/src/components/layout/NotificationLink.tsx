'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { api } from '@/lib/axios'
import { BellIcon } from '@heroicons/react/24/outline'
export function NotificationLink() {
  const [unread, setUnread] = useState<number | null>(null)
  useEffect(() => {
    let active = true
    const load = () => {
      void api
        .get<{ unread: number }>('/notifications')
        .then((r) => {
          if (active) setUnread(r.data.unread)
        })
        .catch(() => {
          if (active) setUnread(null)
        })
    }
    load()
    const timer = setInterval(load, 60000)
    window.addEventListener('focus', load)
    window.addEventListener('abroados-notifications-read', load)
    return () => {
      active = false
      clearInterval(timer)
      window.removeEventListener('focus', load)
      window.removeEventListener('abroados-notifications-read', load)
    }
  }, [])
  return (
    <Link className="header-notifications" href="/notifications" aria-label={`Notifications${unread !== null && unread > 0 ? ` (${unread} unread)` : ''}`}>
      <BellIcon aria-hidden="true" />
      {unread !== null && unread > 0 && <span>{unread}</span>}
    </Link>
  )
}
