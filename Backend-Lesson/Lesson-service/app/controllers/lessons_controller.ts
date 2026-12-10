import type { HttpContext } from '@adonisjs/core/http'
import LessonHeader from '#models/lesson_header'
import Tag from '#models/tag'
import LessonOperations from '#service/lesson'
import { getUsername } from '#middleware/verify_token_middleware'
import type { LessonDataInterface } from '#utils/types'
import { ErrorMessage } from '#utils/message'
import User from '#models/user'
import { lessonCreationValidator, lessonUpdateValidator } from '#validators/lesson'
import { isUniqueViolation } from '#utils/errors'
import { slugify } from '#utils/slug'

export default class LessonsController {
  /**
   * Display a list of resource
   */
  async index({ request, response }: HttpContext) {
    const authorId = request.ctx?.userId
    const page = Math.max(1, Number(request.input('page', 1)) || 1)
    const limit = Math.min(Math.max(1, Number(request.input('limit', 10)) || 10), 100)
    const rawPrivate = request.input('visibility')
    const isPrivate = rawPrivate === 'private' ? true : rawPrivate === 'public' ? false : undefined

    if (authorId) {
      try {
        const lesson = await LessonOperations.getOwnLesson(authorId, page, limit, isPrivate)
        return lesson
      } catch (error) {
        return response.internalServerError(
          error instanceof Error ? { error: error.message } : { error: 'Failed to fetch lessons' }
        )
      }
    }

    const lessons = await LessonHeader.query()
      .preload('tags')
      .where('isPrivate', false)
      .paginate(page, limit)
    return response.ok(lessons)
  }

  /**
   * Show individual record
   */
  async showByContent({ request, params, response }: HttpContext) {
    const authorId = await User.query()
      .where('username', params.author)
      .firstOrFail()
      .then((user) => user.id)

    const lesson = await LessonOperations.getLessonByAuthorAndContent(
      authorId,
      params.content,
      request.ctx?.userId
    )
    if (!lesson) {
      return response.notFound(ErrorMessage.Lessons.NotFound)
    }

    return response.ok(lesson)
  }

  /**
   * Show lessons by author
   *
   */
  async showByAuthor({ request, params, response }: HttpContext) {
    const authorId = await User.query()
      .where('username', params.author)
      .orWhere('id', params.author)
      .firstOrFail()
      .then((user) => user.id)

    const page = Math.max(1, Number(request.input('page', 1)) || 1)
    const limit = Math.min(Math.max(1, Number(request.input('limit', 10)) || 10), 100)

    const lessons = await LessonOperations.getLessonByAuthorId(
      authorId,
      page,
      limit,
      request.ctx?.userId
    )

    if (!lessons) {
      return response.notFound(ErrorMessage.Lessons.NotFoundAuthor)
    }

    return response.ok(lessons)
  }

  /**
   *  Return the list of all tags avaible in the database. This endpoint is used to populate the tag selection in the frontend.
   */
  async showTags({ response }: HttpContext) {
    const tags = await Tag.all()

    // response.header('cache-control', 'public, max-age=3600') // Cache the response for 1 hour
    return response.ok(tags)
  }

  /**
   * Show individual record by ID
   */
  async showById({ request, params, response }: HttpContext) {
    const lesson = await LessonOperations.getLessonByIdWithRelations(params.id, request.ctx?.userId)
    if (!lesson) {
      return response.notFound(ErrorMessage.Lessons.NotFound)
    }
    return response.ok(lesson)
  }

  /**
   * Handle form submission for the create action
   */
  async store({ request, response }: HttpContext) {
    const lessonData = await request.validateUsing(lessonCreationValidator)

    const userId: string | undefined = request.ctx?.userId
    if (!userId) return response.unauthorized(ErrorMessage.User.Logout)

    let user = await User.find(userId)
    if (!user) {
      //In this case i may want to store the lesson and post a msg so when the user-service is up again it can tell me the relation
      const username = await getUsername(
        request.header('authorization')?.replace('Bearer ', '') ?? ''
      )
      if (!username) return response.internalServerError(ErrorMessage.User.Fetch)
      user = await User.create({ id: userId, username })
    }

    const slug = slugify(lessonData.title)
    if (!slug) return response.badRequest(ErrorMessage.Lessons.NoTitle)

    const lessonModel = new LessonHeader()

    const query = await LessonHeader.query().where('authorId', userId).where('slug', slug).first()
    if (query) {
      return response.conflict(ErrorMessage.Lessons.Collision)
    }

    lessonModel.title = lessonData.title
    lessonModel.slug = slug
    lessonModel.isPrivate = lessonData.privacy ?? false
    lessonModel.authorId = userId
    lessonModel.description = lessonData.description ?? ''

    try {
      let lessonId: string
      lessonId = await LessonOperations.storeLesson(
        lessonModel,
        lessonData.tags.map((tag) => tag.id)
      )

      return response.created({ lessonId })
    } catch (error) {
      if (isUniqueViolation(error)) {
        return response.conflict(ErrorMessage.Lessons.Collision)
      }
      return response.badRequest(ErrorMessage.Lessons.BadRequest)
    }
  }

  /**
   * Handle form submission for the edit action by author/content
   */
  async updateByContent({ params, request, response }: HttpContext) {
    const authorId = request.ctx?.userId
    if (!authorId) return response.unauthorized(ErrorMessage.User.Logout)

    const author = await User.query().where('username', params.author).first()
    if (!author) return response.notFound(ErrorMessage.Lessons.NotFoundAuthor)
    if (author.id !== authorId) return response.forbidden(ErrorMessage.Lessons.NotAllowed)

    const lesson = await LessonHeader.query()
      .where('author_id', author.id)
      .where('slug', params.content)
      .preload('tags')
      .first()
    if (!lesson) {
      return response.notFound(ErrorMessage.Lessons.NotFound)
    }

    const lessonDataInterface = await request.validateUsing(lessonUpdateValidator)
    try {
      await LessonOperations.updateLesson(lesson, lessonDataInterface)
    } catch (error) {
      if (
        isUniqueViolation(error) ||
        (error instanceof Error && error.message === ErrorMessage.Lessons.Collision)
      ) {
        return response.conflict(ErrorMessage.Lessons.Collision)
      }
      return response.badRequest(
        error instanceof Error ? { error: error.message } : { error: 'Failed to update lesson' }
      )
    }
    return response.ok(ErrorMessage.Lessons.Ok)
  }
  /**
   * Handle form submission for the edit action
   */
  async updateById({ params, request, response }: HttpContext) {
    const authorId = request.ctx?.userId
    if (!authorId) return response.unauthorized(ErrorMessage.User.Logout)

    const lesson = await LessonHeader.findOrFail(params.id)
    if (lesson.authorId !== authorId) return response.forbidden(ErrorMessage.Lessons.NotAllowed)

    const lessonUpdateData: LessonDataInterface = await request.validateUsing(lessonUpdateValidator)

    await lesson.load('tags')
    try {
      await LessonOperations.updateLesson(lesson, lessonUpdateData)
    } catch (error) {
      if (
        isUniqueViolation(error) ||
        (error instanceof Error && error.message === ErrorMessage.Lessons.Collision)
      ) {
        return response.conflict(ErrorMessage.Lessons.Collision)
      }
      return response.badRequest(
        error instanceof Error ? { error: error.message } : { error: 'Failed to update lesson' }
      )
    }
    return response.ok(ErrorMessage.Lessons.Ok)
  }

  /**
   * Delete record
   */
  async destroyById({ request, params, response }: HttpContext) {
    const authorId = request.ctx?.userId
    if (!authorId) return response.unauthorized(ErrorMessage.User.Logout)

    const lesson = await LessonHeader.findOrFail(params.id)
    if (lesson.authorId !== authorId) return response.forbidden(ErrorMessage.Lessons.NotAllowed)

    await LessonOperations.deleteLessonById(lesson.lessonId)
    return response.ok(ErrorMessage.Lessons.Ok)
  }

  async destroyByContent({ request, params, response }: HttpContext) {
    const authorId = request.ctx?.userId
    if (!authorId) return response.unauthorized(ErrorMessage.User.Logout)

    const author = await User.query().where('username', params.author).first()
    if (!author) return response.notFound(ErrorMessage.Lessons.NotFoundAuthor)
    if (author.id !== authorId) return response.forbidden(ErrorMessage.Lessons.NotAllowed)

    const lesson = await LessonHeader.query()
      .where('author_id', author.id)
      .where('slug', params.content)
      .first()
    if (!lesson) {
      return response.notFound(ErrorMessage.Lessons.NotFound)
    }

    await LessonOperations.deleteLessonById(lesson.lessonId)
    return response.ok(ErrorMessage.Lessons.Ok)
  }
}
