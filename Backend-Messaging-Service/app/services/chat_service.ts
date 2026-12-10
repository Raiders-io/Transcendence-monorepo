import { type Server, type Socket } from 'socket.io'
import Message from '#models/message'
import Conversation from '#models/conversation'
import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import { setMessageValidator } from '#validators/message'
import { createConversationValidator, joinConversationValidator } from '#validators/conversation'
import { activeConnections, socketEvents } from '#metrics/socket_metrics'

export default class ChatService {
  private io: Server

  constructor(io: Server) {
    this.io = io
  }

  async handle(socket: Socket) {
    const userId: string = socket.handshake.auth.userId
    activeConnections.inc()

    socket.on('conversation:create', (data) => {
      socketEvents.inc({ event: 'conversation:create' })
      this.handleCreate(socket, userId, data)
    })
    socket.on('conversation:join', (data) => {
      socketEvents.inc({ event: 'conversation:join' })
      this.handleJoin(socket, userId, data)
    })
    socket.on('message:send', (data) => {
      socketEvents.inc({ event: 'message:send' })
      this.handleSend(socket, userId, data)
    })
    socket.on('disconnect', () => {
      activeConnections.dec()
    })

    socket.join(`user:${userId}`)
    const rows = await db
      .from('conversation_participants')
      .where('user_id', userId)
      .select('conversation_id')
    for (const row of rows) socket.join(`conversation:${row.conversation_id}`)
  }

  private async isParticipant(conversationId: number, userId: string): Promise<boolean> {
    const participant = await db
      .from('conversation_participants')
      .where('conversation_id', conversationId)
      .where('user_id', userId)
      .first()
    return !!participant
  }

  private async handleCreate(socket: Socket, userId: string, data: { participantIds: string[] }) {
    try {
      const payload = await createConversationValidator.validate(data)
      if (payload.participantIds[0] === userId) {
        socket.emit('error', { message: 'Cannot start a conversation with yourself' })
        return
      }
      const allIds = [userId, ...payload.participantIds]
      const uniqueIds = Array.from(new Set(allIds))

      const existing = await db
        .from('conversation_participants')
        .select('conversation_id')
        .whereIn('user_id', uniqueIds)
        .groupBy('conversation_id')
        .havingRaw('count(distinct user_id) = ?', [uniqueIds.length])

      let conversationId = existing.length > 0 ? existing[0].conversation_id : null

      if (conversationId === null) {
        const conversation = await Conversation.create({})
        conversationId = conversation.id
        const participants = uniqueIds.map((id) => ({
          conversation_id: conversationId,
          user_id: id,
          joined_at: DateTime.now().toISO(),
        }))
        await db.table('conversation_participants').insert(participants)
      }

      const userRooms = uniqueIds.map((id) => `user:${id}`)
      this.io.in(userRooms).socketsJoin(`conversation:${conversationId}`)
      this.io.to(userRooms).emit('conversation:created', { conversationId })
    } catch (error) {
      console.error('handleCreate error:', error)
      socket.emit('error', { message: 'Internal server error' })
    }
  }

  private async handleJoin(socket: Socket, userId: string, data: { conversationId: number }) {
    try {
      const payload = await joinConversationValidator.validate(data)
      if (!(await this.isParticipant(payload.conversationId, userId))) {
        socket.emit('error', { message: 'Not a participant' })
        return
      }
      socket.join(`conversation:${payload.conversationId}`)
      socket.emit('conversation:joined', { conversationId: payload.conversationId })
    } catch (error) {
      console.error('handleJoin error:', error)
      socket.emit('error', { message: 'Internal server error' })
    }
  }

  private async handleSend(
    socket: Socket,
    userId: string,
    data: { conversationId: number; content: string }
  ) {
    try {
      const payload = await setMessageValidator.validate(data)
      if (!(await this.isParticipant(payload.conversationId, userId))) {
        socket.emit('error', { message: 'Not a participant' })
        return
      }
      const message = await Message.create({
        conversationId: payload.conversationId,
        senderId: userId,
        content: payload.content,
      })
      await db
        .from('conversations')
        .where('id', payload.conversationId)
        .update({ updated_at: DateTime.now().toISO() })
      this.io.to(`conversation:${payload.conversationId}`).emit('message:received', message)
    } catch (error) {
      console.error('handleSend error:', error)
      socket.emit('error', { message: 'Internal server error' })
    }
  }
}
