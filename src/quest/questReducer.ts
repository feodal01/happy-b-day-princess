import type { CharacterId, QuestAction, QuestState } from './types'

const noReveals: readonly CharacterId[] = Object.freeze([])

export const initialQuestState: QuestState = Object.freeze({
  phase: 'title',
  introStep: null,
  revealedCharacterIds: noReveals,
  activeCharacterId: null,
  pendingRevealId: null,
  dialogueReturnPhase: null,
  giftInfoId: null,
  giftInfoReturnPhase: null,
})

export const questReducer = (state: QuestState, action: QuestAction): QuestState => {
  switch (action.type) {
    case 'START':
      if (state.phase !== 'title') return state
      return { ...initialQuestState, phase: 'intro', introStep: 'entry' }

    case 'FINISH_INTRO_ENTRY':
      if (state.phase !== 'intro' || state.introStep !== 'entry') return state
      return { ...state, introStep: 'speech' }

    case 'BEGIN_INTRO_EXIT':
      if (state.phase !== 'intro' || state.introStep !== 'speech') return state
      return { ...state, introStep: 'zhenyaExit' }

    case 'FINISH_INTRO':
      if (state.phase !== 'intro' || state.introStep !== 'zhenyaExit') return state
      return { ...state, phase: 'explore', introStep: null }

    case 'OPEN_DIALOGUE':
      if (state.phase !== 'explore' && state.phase !== 'completed') return state
      return {
        ...state,
        phase: 'dialogue',
        activeCharacterId: action.characterId,
        pendingRevealId: null,
        dialogueReturnPhase: state.phase,
      }

    case 'OPEN_GIFT_INFO':
      if (state.phase !== 'explore' && state.phase !== 'completed') return state
      return {
        ...state,
        phase: 'gift-info',
        giftInfoId: action.characterId,
        giftInfoReturnPhase: state.phase,
      }

    case 'CLOSE_DIALOGUE':
      if (state.phase !== 'dialogue' || state.dialogueReturnPhase === null) return state
      return {
        ...state,
        phase: state.dialogueReturnPhase,
        activeCharacterId: null,
        pendingRevealId: null,
        dialogueReturnPhase: null,
      }

    case 'CONFIRM_RIDDLE':
      if (
        state.phase !== 'dialogue' ||
        state.activeCharacterId === null ||
        state.revealedCharacterIds.includes(state.activeCharacterId)
      ) {
        return state
      }
      return {
        ...state,
        phase: 'success',
        pendingRevealId: state.activeCharacterId,
      }

    case 'BEGIN_REVEAL':
      if (
        state.phase !== 'success' ||
        state.pendingRevealId !== action.characterId ||
        state.activeCharacterId !== action.characterId
      ) {
        return state
      }
      return { ...state, phase: 'reveal' }

    case 'COMPLETE_REVEAL': {
      if (state.phase !== 'reveal' || state.pendingRevealId !== action.characterId) return state
      const revealedCharacterIds = state.revealedCharacterIds.includes(action.characterId)
        ? state.revealedCharacterIds
        : [...state.revealedCharacterIds, action.characterId]
      return {
        ...state,
        phase: 'gift-info',
        revealedCharacterIds,
        activeCharacterId: null,
        pendingRevealId: null,
        dialogueReturnPhase: null,
        giftInfoId: action.characterId,
        giftInfoReturnPhase: revealedCharacterIds.length === 5 ? 'finale' : 'explore',
      }
    }

    case 'CLOSE_GIFT_INFO':
      if (state.phase !== 'gift-info' || state.giftInfoReturnPhase === null) return state
      return {
        ...state,
        phase: state.giftInfoReturnPhase,
        giftInfoId: null,
        giftInfoReturnPhase: null,
      }

    case 'CLOSE_FINALE':
      if (state.phase !== 'finale') return state
      return { ...state, phase: 'completed' }

    case 'RESTART':
      return initialQuestState
  }
}
