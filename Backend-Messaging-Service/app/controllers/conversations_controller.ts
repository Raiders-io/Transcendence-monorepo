import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import Conversation from '#models/conversation'
import Message from '#models/message'
import { getMessagesValidator } from '#validators/message'

export default class ConversationsController {
  async index(ctx: HttpContext) {
    const userId = ctx.userId
    const conversations = await Conversation.query()
      .whereIn(
        'id',
        db.from('conversation_participants').where('user_id', userId).select('conversation_id')
      )
      .orderBy('updated_at', 'desc')

    if (conversations.length === 0) return ctx.response.ok({ data: [] })

    const conversationIds = conversations.map((c) => c.id)
    const participants = await db
      .from('conversation_participants')
      .whereIn('conversation_id', conversationIds)
      .select('conversation_id', 'user_id')

    const data = conversations.map((c) => ({
      id: c.id,
      participantIds: participants.filter((p) => p.conversation_id === c.id).map((p) => p.user_id),
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    }))

    return ctx.response.ok({ data })
  }

  async messages(ctx: HttpContext) {
    const userId = ctx.userId
    const { id: conversationId, before } = await getMessagesValidator.validate({
      ...ctx.params,
      ...ctx.request.qs(),
    })

    const participant = await db
      .from('conversation_participants')
      .where('conversation_id', conversationId)
      .where('user_id', userId)
      .first()

    if (!participant) return ctx.response.forbidden({ message: 'Not a participant' })

    const PAGE_SIZE = 30

    const query = Message.query()
      .where('conversation_id', conversationId)
      .orderBy('id', 'desc')
      .limit(PAGE_SIZE)

    if (before) query.where('id', '<', before)

    const messages = await query
    return ctx.response.ok({ data: messages.reverse() })
  }
}
