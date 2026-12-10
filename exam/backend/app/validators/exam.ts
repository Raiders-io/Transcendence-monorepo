import vine from '@vinejs/vine'
import type { Infer } from '@vinejs/vine/types'

export const createExamValidator = vine.create({
  title: vine.string().trim().minLength(1).maxLength(255),
  description: vine.string().trim().maxLength(10000).optional().nullable(),
  tags: vine.array(vine.string().trim().minLength(1).maxLength(255)).maxLength(128).optional(),
  lesson_related_id: vine.string().uuid().optional().nullable(),
  questions: vine.array(
    vine.object({
      id: vine.string().uuid(),
      position: vine.number().min(0),
      points: vine.number().min(0),
    })
  ),
})

export const listExamsValidator = vine.create({
  page: vine.number().withoutDecimals().min(1).optional(),
  limit: vine.number().withoutDecimals().min(1).max(50).optional(),
  q: vine.string().trim().maxLength(200).optional(),
  lesson_related_id: vine.string().uuid().optional(),
  author_id: vine.string().uuid().optional(),
})

export const listExamsByAuthorValidator = vine.create({
  params: vine.object({
    authorId: vine.string().uuid(),
  }),
  page: vine.number().withoutDecimals().min(1).optional(),
  limit: vine.number().withoutDecimals().min(1).max(50).optional(),
  q: vine.string().trim().maxLength(200).optional(),
})

export type CreateExamPayload = Infer<typeof createExamValidator>
