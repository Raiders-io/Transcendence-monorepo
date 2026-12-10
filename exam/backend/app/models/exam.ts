import { ExamSchema } from '#database/schema'
import type { BelongsTo, HasMany, ManyToMany } from '@adonisjs/lucid/types/relations'
import { belongsTo, column, hasMany, manyToMany, beforeCreate } from '@adonisjs/lucid/orm'
import Question from './question.ts'
import User from './user.ts'
import ExamsQuestion from './exams_question.ts'
import { randomUUID } from 'node:crypto'

export default class Exam extends ExamSchema {
  @column({
    prepare: (value: string[] | null) => (value === null ? null : JSON.stringify(value)),
    consume: (value: unknown): string[] | null => {
      if (value === null || value === undefined) return null
      const parsed = typeof value === 'string' ? JSON.parse(value) : value
      return Array.isArray(parsed) ? parsed.map(String) : []
    },
  })
  declare tags: string[] | null

  @beforeCreate()
  static assignId(exam: Exam) {
    exam.id ??= randomUUID()
  }

  @belongsTo(() => User)
  declare author: BelongsTo<typeof User>

  @manyToMany(() => Question, {
    pivotTable: 'exams_questions',
    localKey: 'id',
    relatedKey: 'id',
    pivotForeignKey: 'exam_id',
    pivotRelatedForeignKey: 'question_id',
  })
  declare questions: ManyToMany<typeof Question>

  @hasMany(() => ExamsQuestion, {
    foreignKey: 'examId',
  })
  declare examsQuestions: HasMany<typeof ExamsQuestion>
}
