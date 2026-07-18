export const COMPANION_IDS = ['kapuchinator', 'pashtet'] as const
export type CompanionId = (typeof COMPANION_IDS)[number]

export interface CompanionContent {
  name: string
  inspectLabel: string
  initialText: string
  pettedText: string
}

export const COMPANION_CONTENT: Readonly<Record<CompanionId, CompanionContent>> = {
  kapuchinator: {
    name: 'Капучинатор',
    inspectLabel: 'Погладить Капучинатора',
    initialText: 'Капучинатор сонно шевелит усами и доверчиво подставляет макушку.',
    pettedText: 'Капучинатор довольно прикрывает глазки.',
  },
  pashtet: {
    name: 'Паштет',
    inspectLabel: 'Погладить Паштета',
    initialText: 'Паштет важно расправляет ушки и ждёт королевских почёсываний.',
    pettedText: 'Паштет довольно попискивает и шевелит ушками.',
  },
}
