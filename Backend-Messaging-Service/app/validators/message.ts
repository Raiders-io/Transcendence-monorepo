import vine from '@vinejs/vine'

export const getMessagesValidator = vine.create({
  id: vine.number().positive(),
  before: vine.number().positive().withoutDecimals().optional(),
})

export const setMessageValidator = vine.create({
  conversationId: vine.number().positive(),
  content: vine.string().trim().minLength(1).maxLength(2000),
})
