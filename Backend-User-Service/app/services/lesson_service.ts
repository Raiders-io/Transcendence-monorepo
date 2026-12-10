import LessonCompleted from '#models/lesson_completion'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import LessonOngoing from '#models/lesson_ongoing'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'

export type LessonStatus = 'none' | 'ongoing' | 'completed'

class LessonService {
  async getStatus(userId: string, lessonId: string): Promise<LessonStatus> {
    const [completed, ongoing] = await Promise.all([
      LessonCompleted.query().where('user_id', userId).where('lesson_id', lessonId).first(),
      LessonOngoing.query().where('user_id', userId).where('lesson_id', lessonId).first(),
    ])

    if (completed) return 'completed'
    return ongoing ? 'ongoing' : 'none'
  }

  async startLesson(userId: string, lessonId: string) {
    return LessonOngoing.firstOrCreate({
      userId,
      lessonId,
    })
  }

  async completeLesson(
    userId: string,
    lessonId: string,
    examId: string,
    scorePercent: number,
    trx?: TransactionClientContract
  ) {
    const run = async (client: TransactionClientContract) => {
      await LessonOngoing.query({ client })
        .where('user_id', userId)
        .where('lesson_id', lessonId)
        .delete()

      return LessonCompleted.updateOrCreate(
        { userId, lessonId },
        { examId, scorePercent, completedAt: DateTime.utc() },
        { client }
      )
    }
    return trx ? run(trx) : db.transaction(run)
  }

  async lessonsCompleted(userId: string, page: number, limit: number) {
    return LessonCompleted.query()
      .where('user_id', userId)
      .orderBy('completed_at', 'desc')
      .paginate(page, limit)
  }

  async lessonsOngoing(userId: string, page: number, limit: number) {
    return LessonOngoing.query()
      .where('user_id', userId)
      .orderBy('started_at', 'desc')
      .paginate(page, limit)
  }

  async deleteOngoingLesson(userId: string, lessonId: string) {
    await LessonOngoing.query().where('user_id', userId).where('lesson_id', lessonId).delete()
  }

  async resetOngoingLessons(userId: string) {
    await LessonOngoing.query().where('user_id', userId).delete()
  }

  async deleteAllLessonData(userId: string) {
    await Promise.all([
      LessonCompleted.query().where('user_id', userId).delete(),
      LessonOngoing.query().where('user_id', userId).delete(),
    ])
  }

  async deleteByLessonIds(lessonIds: string[]) {
    if (lessonIds.length === 0) return

    await db.transaction(async (trx) => {
      await LessonCompleted.query({ client: trx }).whereIn('lesson_id', lessonIds).delete()
      await LessonOngoing.query({ client: trx }).whereIn('lesson_id', lessonIds).delete()
    })
  }
}

export default new LessonService()
