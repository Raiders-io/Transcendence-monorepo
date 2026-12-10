import type { HttpContext } from '@adonisjs/core/http'
import Question from '#models/question'
import { createQuestionValidator, updateQuestionValidator } from '#validators/question'
import { validateCFunctionSources } from '#services/c_function_evaluator'
import { publishQuestionDeleted, publishQuestionSubmitted } from '#services/exam_events'

export default class QuestionsController {
  /**
   * Display a list of resource
   */
  async index({}: HttpContext) {
    const questions = await Question.all()
    return questions
  }

  /**
   * Handle form submission for the create action
   */
  async store({ request, response }: HttpContext) {
    const body = await request.validateUsing(createQuestionValidator)

    if (body.questionType === 'C_FUNCTION') {
      if (!body.starterCode || !body.referenceCode) {
        return response.badRequest({
          error: 'C function question requires main code and reference function code',
        })
      }
      try {
        await validateCFunctionSources(body.starterCode, body.referenceCode)
      } catch (error) {
        return response.badRequest({
          error: error instanceof Error ? error.message : 'C function compilation failed',
        })
      }
    }

    const question = await Question.create({
      title: body.title,
      questionType: body.questionType || 'DEFAULT',
      goodAnswers: body.goodAnswers ? JSON.stringify(body.goodAnswers) : JSON.stringify([]),
      badAnswers: body.badAnswers ? JSON.stringify(body.badAnswers) : JSON.stringify([]),
      starterCode: body.starterCode || null,
      referenceCode: body.referenceCode || null,
      description: body.description ?? null,
    })

    publishQuestionSubmitted(question)
    return question
  }

  /**
   * Show individual record
   */
  async show({ params }: HttpContext) {
    const question = await Question.find(params.id)
    if (!question) return { error: 'Question not found' }
    return question
  }

  /**
   * Handle form submission for the edit action
   */
  async update({ params, request, response }: HttpContext) {
    const question = await Question.find(params.id)
    if (!question) return response.notFound({ error: 'Question not found' })

    const body = await request.validateUsing(updateQuestionValidator)

    question.title = body.title ?? question.title
    question.questionType = body.questionType ?? question.questionType
    question.goodAnswers = body.goodAnswers ?? question.goodAnswers
    question.badAnswers = body.badAnswers ?? question.badAnswers
    question.starterCode = body.starterCode ?? question.starterCode
    question.referenceCode = body.referenceCode ?? question.referenceCode
    question.description = body.description ?? question.description

    const nextQuestionType = body.questionType ?? question.questionType
    if (nextQuestionType === 'C_FUNCTION') {
      if (!question.starterCode || !question.referenceCode) {
        return response.badRequest({
          error: 'C function question requires main code and reference function code',
        })
      }
      try {
        await validateCFunctionSources(question.starterCode, question.referenceCode)
      } catch (error) {
        return response.badRequest({
          error: error instanceof Error ? error.message : 'C function compilation failed',
        })
      }
    }

    await question.save()
    return question
  }

  /**
   * Delete record
   */
  async destroy({ params }: HttpContext) {
    const question = await Question.find(params.id)
    if (!question) return { error: 'Question not found' }

    const snapshot = question
    await question.delete()
    publishQuestionDeleted(snapshot)
    return { message: `Question ${params.id} deleted successfully` }
  }
}
