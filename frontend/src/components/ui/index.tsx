import Link from 'next/link'
import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function Button({
  variant = 'primary',
  loading = false,
  type = 'button',
  size,
  children,
  className,
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive' | 'text'
  loading?: boolean
  size?: 'icon'
}) {
  return (
    <button
      {...props}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn('ui-button', className)}
      data-variant={variant}
      data-size={size}
    >
      {children}
      {loading && <span className="sr-only">Working…</span>}
    </button>
  )
}
export function Card({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return <section {...props} className={cn('ui-card', className)} />
}
export function CardHeading({
  title,
  description,
  href,
  action = 'View all',
}: {
  title: string
  description?: string
  href?: string
  action?: string
}) {
  return (
    <div className="ui-card-heading">
      <div>
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {href && (
        <Link href={href}>
          {action}
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"><path d="M5 12h14m-6-6 6 6-6 6" /></svg>
        </Link>
      )}
    </div>
  )
}
export function StatusBadge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode
  tone?: 'neutral' | 'success' | 'warning' | 'error' | 'info'
}) {
  return (
    <span className="ui-badge" data-tone={tone}>
      {children}
    </span>
  )
}
export function Alert({
  children,
  tone = 'info',
  ...props
}: HTMLAttributes<HTMLDivElement> & {
  tone?: 'neutral' | 'success' | 'warning' | 'error' | 'info'
}) {
  return (
    <div
      {...props}
      className={cn('ui-alert', props.className)}
      data-tone={tone}
      role={tone === 'error' ? 'alert' : props.role}
    >
      {children}
    </div>
  )
}
export function EmptyState({
  title,
  children,
  action,
}: {
  title: string
  children: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="ui-empty">
      <h3>{title}</h3>
      <p>{children}</p>
      {action}
    </div>
  )
}
