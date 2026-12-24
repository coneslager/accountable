import type { QueryClient } from '@tanstack/react-query'
import { applyMove } from '../lib/boardTotals'
import type { Pipeline, StageKey } from '../lib/types'
import { errorMessage } from './client'

/**
 * Moves a card in the cached board straight away, then saves it. If the save fails the old board
 * is put back and the message to show is returned. The caller refreshes from the server afterwards.
 */
export async function optimisticMove(
  qc: QueryClient,
  move: { dealId: number; stage: StageKey; index: number },
  probabilities: Record<StageKey, number>,
  save: (m: { id: number; stage: StageKey; index: number }) => Promise<unknown>,
): Promise<string | null> {
  const previous = qc.getQueryData<Pipeline>(['pipeline'])
  if (!previous) return null
  await qc.cancelQueries({ queryKey: ['pipeline'] })
  qc.setQueryData<Pipeline>(['pipeline'], {
    ...previous,
    columns: applyMove(previous.columns, move.dealId, move.stage, move.index, probabilities),
  })
  try {
    await save({ id: move.dealId, stage: move.stage, index: move.index })
    return null
  } catch (e) {
    qc.setQueryData(['pipeline'], previous)
    return `That move wasn't saved, so the card is back where it was. ${errorMessage(e)}`
  }
}
