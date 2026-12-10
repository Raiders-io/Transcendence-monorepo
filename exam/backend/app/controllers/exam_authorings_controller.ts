import Exam from '#models/exam'
import Question from '#models/question'
import type { HttpContext } from '@adonisjs/core/http'
import {
  createExamValidator,
  listExamsByAuthorValidator,
  listExamsValidator,
} from '#validators/exam'
import { randomUUID } from 'node:crypto'
import { publishExamCreated, publishExamDeleted } from '#services/exam_events'

export default class ExamAuthoringsController {
  /**
   * Display a list of resource
   */
  async index({ request }: HttpContext) {
    const {
      page = 1,
      limit = 10,
      q = '',
      lesson_related_id: lessonRelatedId,
      author_id: authorId,
    } = await request.validateUsing(listExamsValidator, {
      data: request.qs(),
    })

    const exams = await Exam.query()
      .if(q.length > 0, (query) => {
        query.where((builder) => {
          builder.whereILike('title', `%${q}%`).orWhereILike('description', `%${q}%`)
        })
      })
      .if(lessonRelatedId, (query) => {
        query.where('lesson_related_id', lessonRelatedId!)
      })
      .if(authorId, (query) => {
        query.where('user_id', authorId!)
      })
      .preload('author')
      .orderBy('created_at', 'desc')
      .paginate(page, limit)

    return {
      data: exams.all().map((exam) => ({
        id: exam.id,
        title: exam.title,
        description: exam.description,
        createdAt: exam.createdAt?.toISO() ?? null,
        updatedAt: exam.updatedAt?.toISO() ?? null,
        authorId: exam.userId,
        authorNickname: exam.author?.fullName ?? null,
        lessonRelatedId: exam.lessonRelatedId,
        tags: exam.tags ?? [],
      })),
      meta: {
        total: exams.getMeta().total,
        page,
        limit,
      },
    }
  }

  /**
   * List exams by author (paginated)
   */
  async byAuthor({ params, request }: HttpContext) {
    const {
      page = 1,
      limit = 10,
      q = '',
      params: { authorId },
    } = await request.validateUsing(listExamsByAuthorValidator, {
      data: { ...request.qs(), params },
    })

    const exams = await Exam.query()
      .where('user_id', authorId)
      .if(q.length > 0, (query) => {
        query.where((builder) => {
          builder.whereILike('title', `%${q}%`).orWhereILike('description', `%${q}%`)
        })
      })
      .preload('author')
      .orderBy('created_at', 'desc')
      .paginate(page, limit)

    return {
      data: exams.all().map((exam) => ({
        id: exam.id,
        title: exam.title,
        description: exam.description,
        createdAt: exam.createdAt?.toISO() ?? null,
        updatedAt: exam.updatedAt?.toISO() ?? null,
        authorId: exam.userId,
        authorNickname: exam.author?.fullName ?? null,
        lessonRelatedId: exam.lessonRelatedId,
        tags: exam.tags ?? [],
      })),
      meta: {
        total: exams.getMeta().total,
        page,
        limit,
      },
    }
  }

  /**
   * Handle form submission for the create action
   */
  async store({ request, userId }: HttpContext) {
    const {
      title,
      description,
      tags,
      lesson_related_id: lessonRelatedId,
      questions,
    } = await request.validateUsing(createExamValidator)

    const exam = await Exam.create({
      title,
      description: description ?? null,
      lessonRelatedId: lessonRelatedId ?? null,
      userId,
      tags: tags ?? [],
    })

    // Attach questions with their position and points
    if (questions && Array.isArray(questions)) {
      for (const q of questions) {
        const question = await Question.find(q.id)
        if (!question) {
          return { error: `Question with ID ${q.id} not found`, status: 404 }
        }
        await exam.related('questions').attach({
          [q.id]: {
            id: randomUUID(),
            position: q.position ?? 0,
            points: q.points ?? 0,
          },
        })
      }
    }

    // Reload exam with questions (and question details) for the event payload
    await exam.load('examsQuestions', (q) => {
      q.preload('question').orderBy('position', 'asc')
    })

    publishExamCreated(exam)
    return exam
  }

  /**
   * Show individual record
   */
  async show({ params }: HttpContext) {
    const exam = await Exam.find(params.id)
    if (!exam) return { error: 'Exam not found' }
    return {
      id: exam.id,
      title: exam.title,
      description: exam.description,
      createdAt: exam.createdAt?.toISO() ?? null,
      updatedAt: exam.updatedAt?.toISO() ?? null,
      authorId: exam.userId,
      lessonRelatedId: exam.lessonRelatedId ?? null,
      tags: exam.tags ?? [],
    }
  }

  async showQuestion({ params }: HttpContext) {
    const question = await Question.find(params.id)
    if (!question) return { error: 'Question not found' }
    return question
  }

  /**
   * Handle form submission for the edit action
   */
  /*async update({ params, request }: HttpContext) {}*/

  /**
   * Delete record
   */
  async destroy({ params, userId, response }: HttpContext) {
    const exam = await Exam.query()
      .where('id', params.id)
      .preload('examsQuestions', (q) => {
        q.preload('question').orderBy('position', 'asc')
      })
      .first()
    if (!exam) return response.notFound({ error: 'Exam not found' })
    if (exam.userId !== userId)
      return response.forbidden({ error: 'You can only delete your own exams' })

    await exam.delete()
    publishExamDeleted(exam, userId ?? null)
    return { message: 'Exam ' + exam.id + ' deleted successfully' }
  }
}
