import type { ExamPaperSubmittedEvent, LessonDeletedPayload } from '#constants/events'
import LessonService from '#services/lesson_service'
import UserService from '#services/user_service'
import type { ApplicationService } from '@adonisjs/core/types'
import { type ApiEvent, Broker, consume, MsgCriticalError, LOGLEVEL } from '@yosone/broker'
import StreakService from '#services/streak_service'
import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'

export default class BrokerProvider {
  constructor(protected app: ApplicationService) {}

  /**
   * Register bindings to the container
   */
  register() {}

  /**
   * The container bindings have booted
   */
  async boot() {}

  /**
   * The application has been booted
   */
  async start() {
    Broker.init({
      group: 'user-api',
      consumer: 'user-consumer',
      redisUrl: process.env.REDIS_URL || 'redis://redis:6379',
      logLevel: LOGLEVEL.ERROR,
    })
  }

  async handleUserDeleted(event: ApiEvent<any>) {
    const userId: string = event.payload.userId
    if (!userId) return

    const results = await Promise.allSettled([
      UserService.delete(userId),
      LessonService.deleteAllLessonData(userId),
    ])

    const failures = results.filter(
      (result): result is PromiseRejectedResult => result.status === 'rejected'
    )

    if (failures.length > 0) {
      const reasons = failures.map((f) => f.reason?.message ?? f.reason).join(' | ')
      throw new MsgCriticalError(`Failed to fully process user deletion for ${userId}: ${reasons}`)
    }
  }

  async handleLessonStarted(event: ApiEvent<any>) {
    const { userId, lessonId } = event.payload
    if (!userId || !lessonId) return
    await LessonService.startLesson(userId, lessonId)
  }

  async handleLessonDeleted(event: ApiEvent<LessonDeletedPayload>) {
    const { lessonId } = event.payload
    if (!lessonId) return

    const lessonIds = Array.isArray(lessonId) ? lessonId : [lessonId]
    await LessonService.deleteByLessonIds(lessonIds.filter(Boolean))
  }

  async handleLessonCompleted(event: ApiEvent<ExamPaperSubmittedEvent>) {
    const { studentId, exam, scorePercent, completedAt } = event.payload
    if (!studentId || !exam) return

    if (!exam.lessonRelatedId) return

    if (exam.authorId === studentId) return

    await UserService.findEnsuredById(studentId)
    const at = completedAt ? DateTime.fromISO(completedAt) : DateTime.utc()

    const status = await LessonService.getStatus(studentId, exam.lessonRelatedId)
    const firstCompletion = status !== 'completed'

    await db.transaction(async (trx) => {
      await LessonService.completeLesson(
        studentId,
        exam.lessonRelatedId!,
        exam.id,
        scorePercent,
        trx
      )
      if (firstCompletion) {
        await StreakService.recordActivity(studentId, at, trx)
      }
    })

    await UserService.publishUpdated(studentId)
  }

  /**
   * The process has been started
   */
  async ready() {
    consume('auth.events')
      .on('auth.user.deleted', this.handleUserDeleted)
      .on('auth.user.created', async (event: ApiEvent<any>) => {
        const userId: string = event.payload.userId
        if (userId) await UserService.create(userId)
      })
      .start()
    consume('lesson.events')
      .on('lesson.started', (e: ApiEvent<any>) => this.handleLessonStarted(e))
      .on('lesson.lesson.deleted', (e: ApiEvent<LessonDeletedPayload>) =>
        this.handleLessonDeleted(e)
      )
      .start()
    consume('exam.events').on('exam.paper.submitted', this.handleLessonCompleted).start()
  }

  /**
   * Preparing to shutdown the app
   */
  async shutdown() {
    Broker.disconnect()
  }
}
