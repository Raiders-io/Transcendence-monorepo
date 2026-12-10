import db from '@adonisjs/lucid/services/db'
import { MsgMinorError } from '@yosone/broker'

export default class UserEventsConsumer {
  async handleUserDeleted(userId: string): Promise<void> {
    if (!userId) throw new MsgMinorError('userId missing')
    await db.from('conversation_participants').where('user_id', userId).delete()
    await db
      .from('conversations')
      .whereNotExists((query) => {
        query
          .from('conversation_participants')
          .whereColumn('conversation_participants.conversation_id', 'conversations.id')
      })
      .delete()
  }
}
