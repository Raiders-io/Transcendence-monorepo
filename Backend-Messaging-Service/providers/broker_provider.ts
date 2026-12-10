import type { ApplicationService } from '@adonisjs/core/types'
import { consume, Broker, LOGLEVEL } from '@yosone/broker'
import UserEventsConsumer from '#services/user_events_consumer'
import type { UserDeletedEvent } from '#types/broker_events'
import env from '#start/env'

export default class BrokerProvider {
  constructor(protected app: ApplicationService) {}

  async ready(): Promise<void> {
    Broker.init({
      redisUrl: env.get('BROKER_REDIS_URL'),
      group: env.get('BROKER_GROUP'),
      consumer: env.get('BROKER_CONSUMER'),
      logLevel: LOGLEVEL.INFO,
    })

    const consumer = new UserEventsConsumer()

    void consume('auth.events')
      .on('auth.user.deleted', async (event) => {
        const payload = (event as UserDeletedEvent).payload
        await consumer.handleUserDeleted(payload.userId)
      })
      .start()
  }

  async shutdown() {
    await Broker.shutdown()
  }
}
