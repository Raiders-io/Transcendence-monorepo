import vine from '@vinejs/vine'

export const createExamPaperValidator = vine.create({
  examId: vine.string().uuid(),
})

export const updateExamPaperValidator = vine.create({
  answers: vine
    .array(
      vine.object({
        id: vine.string().uuid(),
        answer: vine.string().trim().maxLength(10000).nullable(),
      })
    )
    .optional(),
  submit: vine.boolean().optional(),
})
