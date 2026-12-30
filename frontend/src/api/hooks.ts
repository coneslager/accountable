import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './client'
import type {
  Activity,
  Contact,
  ContactDetail,
  Dashboard,
  Deal,
  DeleteImpact,
  DeleteKind,
  Meta,
  Organization,
  OrganizationDetail,
  Pipeline,
} from '../lib/types'

const qs = (params: Record<string, number | string | undefined>) => {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined)
  return entries.length ? '?' + entries.map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&') : ''
}

// Holds "today", so it is checked again each minute and on return to the tab.
export const useMeta = () =>
  useQuery({
    queryKey: ['meta'],
    queryFn: () => api.get<Meta>('/meta'),
    refetchInterval: 60_000,
    refetchOnWindowFocus: 'always',
  })
export const useOrganizations = () =>
  useQuery({ queryKey: ['organizations'], queryFn: () => api.get<Organization[]>('/organizations') })
export const useOrganization = (id: number) =>
  useQuery({ queryKey: ['organization', id], queryFn: () => api.get<OrganizationDetail>(`/organizations/${id}`) })
export const useContacts = () => useQuery({ queryKey: ['contacts'], queryFn: () => api.get<Contact[]>('/contacts') })
export const useContact = (id: number) =>
  useQuery({ queryKey: ['contact', id], queryFn: () => api.get<ContactDetail>(`/contacts/${id}`) })
export const useDeals = () => useQuery({ queryKey: ['deals'], queryFn: () => api.get<Deal[]>('/deals') })
export const useDeal = (id: number) =>
  useQuery({ queryKey: ['deal', id], queryFn: () => api.get<Deal>(`/deals/${id}`) })
export const usePipeline = () =>
  useQuery({ queryKey: ['pipeline'], queryFn: () => api.get<Pipeline>('/deals/pipeline') })
export const useDashboard = () => useQuery({ queryKey: ['dashboard'], queryFn: () => api.get<Dashboard>('/dashboard') })
export const useActivities = (filter: { contact_id?: number; deal_id?: number; organization_id?: number }) =>
  useQuery({ queryKey: ['activities', filter], queryFn: () => api.get<Activity[]>('/activities' + qs(filter)) })
export const useDeleteImpact = (kind: DeleteKind | null, id: number | null) =>
  useQuery({
    queryKey: ['delete-impact', kind, id],
    queryFn: () => api.get<DeleteImpact>(`/${kind}/${id}/delete-impact`),
    enabled: !!kind && kind !== 'activities' && id !== null,
    gcTime: 0,
  })

/** Any change can touch the lists, the board, the dashboard and the timelines, so refresh them all. */
export function useRefreshAll() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'meta' })
}

export function useSave<TBody extends object, TOut = unknown>(
  kind: 'organizations' | 'contacts' | 'deals' | 'activities',
  id?: number,
) {
  const refresh = useRefreshAll()
  return useMutation({
    mutationFn: (body: TBody) => (id ? api.patch<TOut>(`/${kind}/${id}`, body) : api.post<TOut>(`/${kind}`, body)),
    onSuccess: refresh,
  })
}

export function useDelete(kind: DeleteKind) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.del(`/${kind}/${id}`),
    onSuccess: (_data, id) => {
      // Refresh everything except what belongs to the record that is now gone, which would only answer 404.
      const single = { organizations: 'organization', contacts: 'contact', deals: 'deal', activities: '' }[kind]
      const filterKey = { organizations: 'organization_id', contacts: 'contact_id', deals: 'deal_id', activities: '' }[
        kind
      ]
      return qc.invalidateQueries({
        predicate: (q) => {
          const [name, arg] = q.queryKey as [string, unknown]
          if (name === 'meta' || name === 'delete-impact') return false
          if (single && name === single && arg === id) return false
          if (filterKey && name === 'activities' && (arg as Record<string, number> | undefined)?.[filterKey] === id)
            return false
          return true
        },
      })
    },
  })
}

export function useSetDone() {
  const refresh = useRefreshAll()
  return useMutation({
    mutationFn: ({ id, done }: { id: number; done: boolean }) => api.patch(`/activities/${id}`, { done }),
    onSuccess: refresh,
  })
}

export function useMoveDeal() {
  return useMutation({
    mutationFn: ({ id, stage, index }: { id: number; stage: string; index: number }) =>
      api.post<Deal[]>(`/deals/${id}/move`, { stage, index }),
  })
}
