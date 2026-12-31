import { useEffect, useRef } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useMeta, useRefreshAll } from './api/hooks'
import { Layout } from './components/Layout'
import { MetaProvider } from './components/MetaContext'
import { ErrorPanel, LoadingPanel } from './components/states'
import { ThemeSwitch } from './components/ThemeSwitch'
import { Contacts } from './pages/Contacts'
import { Dashboard } from './pages/Dashboard'
import { Deals } from './pages/Deals'
import { Organizations } from './pages/Organizations'
import { Pipeline } from './pages/Pipeline'
import { ContactDetail, DealDetail, OrganizationDetail } from './pages/detail'

export default function App() {
  const meta = useMeta()
  const refresh = useRefreshAll()
  const today = meta.data?.today
  const seen = useRef(today)
  useEffect(() => {
    // A new day changes what is late or overdue, so fetch everything again.
    if (seen.current && today !== seen.current) refresh()
    seen.current = today
  }, [today, refresh])
  // A failed background check must not replace a working screen (and any open form).
  if (!meta.data)
    return (
      <div className="relative min-h-screen">
        <ThemeSwitch />
        <div className="mx-auto max-w-lg p-10">
          {meta.isError ? (
            <ErrorPanel
              message={meta.error instanceof Error ? meta.error.message : 'Try again.'}
              onRetry={() => meta.refetch()}
            />
          ) : (
            <LoadingPanel rows={3} />
          )}
        </div>
      </div>
    )
  return (
    <MetaProvider meta={meta.data}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="organizations" element={<Organizations />} />
          <Route path="organizations/:id" element={<OrganizationDetail />} />
          <Route path="contacts" element={<Contacts />} />
          <Route path="contacts/:id" element={<ContactDetail />} />
          <Route path="deals" element={<Deals />} />
          <Route path="deals/:id" element={<DealDetail />} />
          <Route path="pipeline" element={<Pipeline />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Route>
      </Routes>
    </MetaProvider>
  )
}
