import { Broker, consume, LOGLEVEL } from '@yosone/broker'
import env from '#start/env'
import { EXAM_EVENTS_STREAM } from '#services/exam_event_contracts'

const REDIS_URL = `${env.get('REDIS_HOST').replace(/\/+$/, '')}:${env.get('REDIS_PORT')}`

function logEvent(event: { type: string; payload: unknown }) {
  console.log(`[broker] ${event.type} ${JSON.stringify(event.payload)}`)
}

export const initBroker = () => {
  Broker.init({
    group: env.get('CONSUMER_GROUP'),
    consumer: env.get('CONSUMER_NAME'),
    redisUrl: REDIS_URL,
    logLevel: LOGLEVEL.INFO,
  })

  console.log(`${Broker.getGroup()} is running with consumer ${Broker.getConsumer()}`)
  console.log(`Log level: ${Broker.getLogLevel()}`)

  // Single exam stream (same nomenclature as other services: <service>.events)
  consume(EXAM_EVENTS_STREAM)
    .on('exam.question.submitted', async (event: any) => logEvent(event))
    .on('exam.question.deleted', async (event: any) => logEvent(event))
    .on('exam.created', async (event: any) => logEvent(event))
    .on('exam.deleted', async (event: any) => logEvent(event))
    .on('exam.paper.started', async (event: any) => logEvent(event))
    .on('exam.paper.submitted', async (event: any) => logEvent(event))
    .on('exam.paper.deleted', async (event: any) => logEvent(event))
    .start()
}
