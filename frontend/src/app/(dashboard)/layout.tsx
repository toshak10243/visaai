import { ExpertSupport } from '@/components/support/ExpertSupport'
import type { Metadata } from 'next'
import { Sidebar } from '@/components/layout/Sidebar'
import { Header } from '@/components/layout/Header'
import { RequireAuth } from '@/components/providers/RequireAuth'
import { StudentProfileProvider } from '@/components/providers/StudentProfileProvider'
import './workspace.css'

export const metadata: Metadata = {
  robots: { index: false, follow: false },
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <RequireAuth><StudentProfileProvider><div className="workspace-shell">
      {/* Sidebar */}
      <Sidebar />

      {/* Main Area */}
      <div className="workspace-main">
        {/* Header */}
        <Header />

        {/* Scrollable Content View */}
        <main className="workspace-content" id="main-content">
          <div className="workspace-container">
            {children}
          </div>
        </main>
      </div>
    <ExpertSupport/></div></StudentProfileProvider></RequireAuth>
  )
}
