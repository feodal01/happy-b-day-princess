export type CharacterId = 'fry' | 'panda' | 'lena' | 'jessie' | 'zhenya'
export type QuestPhase = 'title' | 'intro' | 'explore' | 'dialogue' | 'success' | 'reveal' | 'finale' | 'completed'

export interface QuestState {
  phase: QuestPhase
  introStep: 'entry' | 'speech' | 'zhenyaExit' | null
  revealedCharacterIds: readonly CharacterId[]
  activeCharacterId: CharacterId | null
  pendingRevealId: CharacterId | null
  dialogueReturnPhase: 'explore' | 'completed' | null
}

export type QuestAction =
  | { type: 'START' }
  | { type: 'FINISH_INTRO_ENTRY' }
  | { type: 'BEGIN_INTRO_EXIT' }
  | { type: 'FINISH_INTRO' }
  | { type: 'OPEN_DIALOGUE'; characterId: CharacterId }
  | { type: 'CLOSE_DIALOGUE' }
  | { type: 'CONFIRM_RIDDLE' }
  | { type: 'BEGIN_REVEAL'; characterId: CharacterId }
  | { type: 'COMPLETE_REVEAL'; characterId: CharacterId }
  | { type: 'CLOSE_FINALE' }
  | { type: 'RESTART' }
