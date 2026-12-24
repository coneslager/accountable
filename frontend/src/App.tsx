import { Navigate, Route, Routes } from 'react-router-dom'
import { useMeta } from './api/hooks'
import { Layout } from './components/Layout'
import { MetaProvider } from './components/MetaContext'
import { ErrorPanel, LoadingPanel } from './components/states'
import { Contacts } from './pages/Contacts'
import { Dashboard } from './pages/Dashboard'
import { Deals } from './pages/Deals'
import { Organizations } from './pages/Organizations'
import { Pipeline } from './pages/Pipeline'
import { ContactDetail, DealDetail, OrganizationDetail } from './pages/detail'

export default function App() {
  const meta = useMeta()
  if (meta.isError)
    return (
      <div className="mx-auto max-w-lg p-10">
        <ErrorPanel message={meta.error instanceof Error ? meta.error.message : 'Try again.'} onRetry={() => meta.refetch()} />
      </div>
    )
  if (!meta.data)
    return (
      <div className="mx-auto max-w-lg p-10">
        <LoadingPanel rows={3} />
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
