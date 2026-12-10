import vine from '@vinejs/vine'

const questionType = () => vine.enum(['DEFAULT', 'MCQ', 'TEXT', 'C_FUNCTION'] as const)
const answers = () => vine.array(vine.string().trim().minLength(1).maxLength(10000))

export const createQuestionValidator = vine.create({
  title: vine.string().trim().minLength(1).maxLength(10000),
  questionType: questionType().optional(),
  goodAnswers: answers().optional(),
  badAnswers: answers().optional(),
  starterCode: vine.string().maxLength(10000).optional(),
  referenceCode: vine.string().maxLength(10000).optional(),
  description: vine.string().maxLength(10000).optional(),
})

export const updateQuestionValidator = vine.create({
  title: vine.string().trim().minLength(1).maxLength(10000).optional(),
  questionType: questionType().optional(),
  goodAnswers: answers().optional(),
  badAnswers: answers().optional(),
  starterCode: vine.string().maxLength(10000).optional(),
  referenceCode: vine.string().maxLength(10000).optional(),
  description: vine.string().maxLength(10000).optional(),
})
