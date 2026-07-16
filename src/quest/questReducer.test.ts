import { describe, expect, it } from 'vitest'
import { CHARACTER_IDS, QUEST_CONTENT } from '../content/questContent'
import { initialQuestState, questReducer } from './questReducer'

const reveal = (state: ReturnType<typeof questReducer>, id: (typeof CHARACTER_IDS)[number]) => {
  const talking = questReducer(state, { type: 'OPEN_DIALOGUE', characterId: id })
  const success = questReducer(talking, { type: 'CONFIRM_RIDDLE' })
  const revealing = questReducer(success, { type: 'BEGIN_REVEAL', characterId: id })
  const giftInfo = questReducer(revealing, { type: 'COMPLETE_REVEAL', characterId: id })
  return questReducer(giftInfo, { type: 'CLOSE_GIFT_INFO' })
}

const permutations = <T,>(items: readonly T[]): T[][] =>
  items.length === 0
    ? [[]]
    : items.flatMap((item, index) =>
        permutations([...items.slice(0, index), ...items.slice(index + 1)]).map((tail) => [item, ...tail]),
      )

describe('questReducer', () => {
  it('starts with the castle entry before the intro speech', () => {
    expect(questReducer(initialQuestState, { type: 'START' })).toMatchObject({
      phase: 'intro',
      introStep: 'entry',
    })
  })

  it('advances from entry to speech exactly once and rejects out-of-order intro actions', () => {
    const entry = questReducer(initialQuestState, { type: 'START' })
    const speech = questReducer(entry, { type: 'FINISH_INTRO_ENTRY' })

    expect(speech).toMatchObject({ phase: 'intro', introStep: 'speech' })
    expect(questReducer(speech, { type: 'FINISH_INTRO_ENTRY' })).toEqual(speech)
    expect(questReducer(entry, { type: 'BEGIN_INTRO_EXIT' })).toEqual(entry)
    expect(questReducer(entry, { type: 'FINISH_INTRO' })).toEqual(entry)
  })

  it('starts a fresh entry after restart', () => {
    const entry = questReducer(initialQuestState, { type: 'START' })
    const speech = questReducer(entry, { type: 'FINISH_INTRO_ENTRY' })
    const restarted = questReducer(speech, { type: 'RESTART' })

    expect(questReducer(restarted, { type: 'START' })).toMatchObject({ phase: 'intro', introStep: 'entry' })
  })

  it('does not change progress when a dialogue is closed', () => {
    const talking = questReducer({ ...initialQuestState, phase: 'explore' }, { type: 'OPEN_DIALOGUE', characterId: 'fry' })
    expect(questReducer(talking, { type: 'CLOSE_DIALOGUE' })).toMatchObject({ phase: 'explore', revealedCharacterIds: [] })
  })

  it('counts a character only once', () => {
    const start = { ...initialQuestState, phase: 'explore' as const }
    const once = reveal(start, 'fry')
    expect(reveal({ ...once, phase: 'explore' }, 'fry').revealedCharacterIds).toEqual(['fry'])
  })

  it('keeps a locked gift inspection informational and returns to exploration', () => {
    const exploring = { ...initialQuestState, phase: 'explore' as const }
    const inspected = questReducer(exploring, { type: 'OPEN_GIFT_INFO', characterId: 'fry' })

    expect(inspected).toMatchObject({
      phase: 'gift-info',
      giftInfoId: 'fry',
      giftInfoReturnPhase: 'explore',
      revealedCharacterIds: [],
    })
    expect(questReducer(inspected, { type: 'CLOSE_GIFT_INFO' })).toEqual(exploring)
  })

  it('reopens an unlocked gift from completed mode and returns to completed mode', () => {
    const completed = {
      ...initialQuestState,
      phase: 'completed' as const,
      revealedCharacterIds: ['panda'] as const,
    }
    const inspected = questReducer(completed, { type: 'OPEN_GIFT_INFO', characterId: 'panda' })

    expect(inspected).toMatchObject({
      phase: 'gift-info',
      giftInfoId: 'panda',
      giftInfoReturnPhase: 'completed',
      revealedCharacterIds: ['panda'],
    })
    expect(questReducer(inspected, { type: 'CLOSE_GIFT_INFO' })).toEqual(completed)
  })

  it('shows the fifth gift information before starting the finale', () => {
    const order = ['zhenya', 'jessie', 'fry', 'lena', 'panda'] as const
    const beforeLast = order.slice(0, -1).reduce<ReturnType<typeof questReducer>>(
      (state, id) => reveal(state, id),
      { ...initialQuestState, phase: 'explore' as const },
    )
    const talking = questReducer(beforeLast, { type: 'OPEN_DIALOGUE', characterId: 'panda' })
    const success = questReducer(talking, { type: 'CONFIRM_RIDDLE' })
    const revealing = questReducer(success, { type: 'BEGIN_REVEAL', characterId: 'panda' })
    const giftInfo = questReducer(revealing, { type: 'COMPLETE_REVEAL', characterId: 'panda' })

    expect(giftInfo).toMatchObject({
      phase: 'gift-info',
      giftInfoId: 'panda',
      giftInfoReturnPhase: 'finale',
      revealedCharacterIds: expect.arrayContaining([...order]),
    })
    expect(questReducer(giftInfo, { type: 'CLOSE_GIFT_INFO' })).toMatchObject({
      phase: 'finale',
      giftInfoId: null,
      giftInfoReturnPhase: null,
    })
  })

  it('restarts without retained progress', () => {
    const revealed = reveal({ ...initialQuestState, phase: 'explore' }, 'panda')
    expect(questReducer(revealed, { type: 'RESTART' })).toEqual(initialQuestState)
  })

  it('ignores a stale reveal callback after restart', () => {
    const talking = questReducer({ ...initialQuestState, phase: 'explore' }, { type: 'OPEN_DIALOGUE', characterId: 'panda' })
    const success = questReducer(talking, { type: 'CONFIRM_RIDDLE' })
    const revealing = questReducer(success, { type: 'BEGIN_REVEAL', characterId: 'panda' })
    const restarted = questReducer(revealing, { type: 'RESTART' })
    expect(questReducer(restarted, { type: 'COMPLETE_REVEAL', characterId: 'panda' })).toEqual(initialQuestState)
  })

  it('ignores a stale completion from another reveal', () => {
    const talking = questReducer({ ...initialQuestState, phase: 'explore' }, { type: 'OPEN_DIALOGUE', characterId: 'lena' })
    const success = questReducer(talking, { type: 'CONFIRM_RIDDLE' })
    const revealing = questReducer(success, { type: 'BEGIN_REVEAL', characterId: 'lena' })
    expect(questReducer(revealing, { type: 'COMPLETE_REVEAL', characterId: 'fry' })).toEqual(revealing)
  })

  it('shows success before a reveal can start', () => {
    const talking = questReducer({ ...initialQuestState, phase: 'explore' }, { type: 'OPEN_DIALOGUE', characterId: 'jessie' })
    const success = questReducer(talking, { type: 'CONFIRM_RIDDLE' })
    expect(success).toMatchObject({ phase: 'success', pendingRevealId: 'jessie' })
    expect(questReducer(success, { type: 'BEGIN_REVEAL', characterId: 'fry' })).toEqual(success)
    expect(questReducer(success, { type: 'BEGIN_REVEAL', characterId: 'jessie' }).phase).toBe('reveal')
  })

  it('finishes for every possible reveal order', () => {
    const orders = permutations(CHARACTER_IDS)
    expect(orders).toHaveLength(120)
    for (const order of orders) {
      let state: ReturnType<typeof questReducer> = { ...initialQuestState, phase: 'explore' as const }
      for (const [index, id] of order.entries()) {
        const talking = questReducer(state, { type: 'OPEN_DIALOGUE', characterId: id })
        const success = questReducer(talking, { type: 'CONFIRM_RIDDLE' })
        const revealing = questReducer(success, { type: 'BEGIN_REVEAL', characterId: id })
        const giftInfo = questReducer(revealing, { type: 'COMPLETE_REVEAL', characterId: id })
        expect(giftInfo).toMatchObject({
          phase: 'gift-info',
          giftInfoId: id,
          giftInfoReturnPhase: index === CHARACTER_IDS.length - 1 ? 'finale' : 'explore',
        })
        state = questReducer(giftInfo, { type: 'CLOSE_GIFT_INFO' })
      }
      const end = state
      expect(end.phase).toBe('finale')
      expect(new Set(end.revealedCharacterIds)).toEqual(new Set(CHARACTER_IDS))
    }
  })
})

describe('quest content', () => {
  it('maps five unique characters to their gifts in stable rendering order', () => {
    expect(CHARACTER_IDS).toEqual(['fry', 'panda', 'lena', 'jessie', 'zhenya'])
    expect(new Set(CHARACTER_IDS)).toHaveLength(5)
    expect(CHARACTER_IDS.map((id) => QUEST_CONTENT[id].giftLabel)).toEqual([
      'Набор LEGO',
      'Книга про Майкла',
      'Алмазная мозаика',
      'Дарсонваль',
      'Ювелирный сертификат',
    ])
  })

  it('owns the five exact accessible conversation labels', () => {
    expect(CHARACTER_IDS.map((id) => QUEST_CONTENT[id].talkLabel)).toEqual([
      'Поговорить с Фраем',
      'Поговорить с Пандой',
      'Поговорить с Леной',
      'Поговорить с Джесси',
      'Поговорить с Женей',
    ])
  })
})
