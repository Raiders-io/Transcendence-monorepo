import User from '#models/user'
import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import { DateTime } from 'luxon'
import { STREAK_TIMEZONE } from '#constants/user_constants'

class StreakService {
  private toDay(date: DateTime) {
    return date.setZone(STREAK_TIMEZONE).startOf('day')
  }

  private fromDbDate(date: DateTime) {
    return DateTime.fromISO(date.toISODate()!, { zone: STREAK_TIMEZONE })
  }

  private today() {
    return this.toDay(DateTime.now())
  }

  private daysSinceLast(user: User): number | null {
    if (!user.lastExamDate) return null
    return Math.round(this.today().diff(this.fromDbDate(user.lastExamDate), 'days').days)
  }

  getCurrentStreak(user: User): number {
    const diff = this.daysSinceLast(user)
    return diff !== null && diff <= 1 ? user.currentStreak : 0
  }

  isDoneToday(user: User): boolean {
    return this.daysSinceLast(user) === 0
  }

  async recordActivity(
    userId: string,
    at: DateTime = DateTime.now(),
    trx?: TransactionClientContract
  ) {
    const run = async (client: TransactionClientContract) => {
      const user = await User.query({ client }).where('id', userId).forUpdate().first()
      if (!user) return null

      const day = this.toDay(at.isValid ? at : DateTime.now())

      if (user.lastExamDate) {
        const last = this.fromDbDate(user.lastExamDate)
        const diff = Math.round(day.diff(last, 'days').days)

        if (diff <= 0) return user
        user.currentStreak = diff === 1 ? user.currentStreak + 1 : 1
      } else {
        user.currentStreak = 1
      }

      user.longestStreak = Math.max(user.longestStreak, user.currentStreak)
      user.lastExamDate = day
      await user.useTransaction(client).save()
      return user
    }

    return trx ? run(trx) : db.transaction(run)
  }
}

export default new StreakService()
