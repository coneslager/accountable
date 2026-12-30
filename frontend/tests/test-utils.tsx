import type { ReactElement } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MetaProvider, TEST_META } from '../src/components/MetaContext'

export function renderWithApp(
  ui: ReactElement,
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
) {
  return {
    qc,
    ...render(
      <QueryClientProvider client={qc}>
        <MetaProvider meta={TEST_META}>
          <MemoryRouter>{ui}</MemoryRouter>
        </MetaProvider>
      </QueryClientProvider>,
    ),
  }
}
