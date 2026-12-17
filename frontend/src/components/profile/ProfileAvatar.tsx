'use client'
import { useEffect, useState } from 'react'
import Image from 'next/image'
import { api } from '@/lib/axios'
export function ProfileAvatar({
  url,
  name,
  size = 36,
}: {
  url?: string | null
  name?: string
  size?: number
}) {
  const [source, setSource] = useState<{ url: string; src: string } | null>(null)
  useEffect(() => {
    if (!url || !url.startsWith('/uploads/avatars/')) return
    const controller = new AbortController()
    let objectUrl: string | undefined
    void api
      .get<Blob>('/profiles/avatar', { responseType: 'blob', signal: controller.signal })
      .then(({ data }) => {
        objectUrl = URL.createObjectURL(data)
        if (!controller.signal.aborted) setSource({ url, src: objectUrl })
        else URL.revokeObjectURL(objectUrl)
      })
      .catch(() => undefined)
    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [url])
  const src = source && source.url === url ? source.src : undefined
  return src ? (
    <Image unoptimized src={src} width={size} height={size} alt="Your profile photo" />
  ) : (
    <span
      className="account-initial"
      style={{ width: size, height: size }}
      role="img"
      aria-label="Profile initials"
    >
      {name?.trim().slice(0, 1) || 'S'}
    </span>
  )
}
