import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'
import ExamPaper from '#models/exam_paper'
import ExamPaperAnswer from '#models/exam_paper_answer'
import Exam from '#models/exam'
import ExamsQuestion from '#models/exams_question'
import type Question from '#models/question'
import { createExamPaperValidator, updateExamPaperValidator } from '#validators/exam_paper'
import { compareCFunctionOutputs } from '#services/c_function_evaluator'
import {
  publishExamPaperDeleted,
  publishExamPaperStarted,
  publishExamPaperSubmitted,
} from '#services/exam_events'

export default class ExamPapersController {
  /**
   * Display a list of exam papers for the authenticated user
   */
  async index({ userId, request }: HttpContext) {
    const authenticatedUserId = userId

    const page = request.input('page', 1)
    const limit = request.input('limit', 15)

    const papers = await ExamPaper.query()
      .where('user_id', authenticatedUserId)
      .preload('exam')
      .paginate(page, limit)

    return papers
  }

  /**
   * Create and start a new exam paper
   */
  async store({ userId, request }: HttpContext) {
    const authenticatedUserId = userId

    const { examId } = await request.validateUsing(createExamPaperValidator)

    // Verify exam exists
    const exam = await Exam.find(examId)
    if (!exam) {
      return { error: 'Exam not found' }
    }

    // Create exam paper
    const examPaper = await ExamPaper.create({
      userId: authenticatedUserId,
      examId,
      startedAt: DateTime.now(),
    })

    // Get all questions for this exam and create answer records
    const examsQuestions = await ExamsQuestion.query()
      .where('exam_id', examId)
      .orderBy('position', 'asc')

    for (const examQuestion of examsQuestions) {
      await ExamPaperAnswer.create({
        examPaperId: examPaper.id,
        examsQuestionId: examQuestion.id,
        answer: null,
        isCorrect: null,
      })
    }

    await examPaper.load('exam', (q) => {
      q.preload('examsQuestions', (eq) => {
        eq.preload('question').orderBy('position', 'asc')
      })
    })
    await examPaper.load('answers')
    publishExamPaperStarted(examPaper)

    return { id: examPaper.id, status: examPaper.status }
  }

  /**
   * Get a specific exam paper with all answers
   */
  async show({ userId, params }: HttpContext) {
    const authenticatedUserId = userId

    const examPaper = await ExamPaper.query()
      .where('id', params.id)
      .where('user_id', authenticatedUserId)
      .preload('exam')
      .preload('answers', (query: any) => {
        query.preload('examsQuestion', (q: any) => {
          q.preload('question').orderBy('position', 'asc')
        })
      })
      .first()

    if (!examPaper) {
      return { error: 'Exam paper not found' }
    }

    examPaper.answers.sort(
      (left, right) => (left.examsQuestion.position ?? 0) - (right.examsQuestion.position ?? 0)
    )

    return {
      id: examPaper.id,
      examId: examPaper.examId,
      status: examPaper.status,
      score: examPaper.score,
      totalPoints: examPaper.totalPoints,
      startedAt: examPaper.startedAt,
      completedAt: examPaper.completedAt,
      exam: examPaper.exam
        ? {
            id: examPaper.exam.id,
            title: examPaper.exam.title,
            description: examPaper.exam.description,
            lessonRelatedId: examPaper.exam.lessonRelatedId ?? null,
          }
        : null,
      answers: examPaper.answers,
    }
  }

  /**
   * Check answers for an exam paper and returns a note
   */
  async update({ userId, params, request }: HttpContext) {
    const authenticatedUserId = userId

    const examPaper = await ExamPaper.query()
      .where('id', params.id)
      .where('user_id', authenticatedUserId)
      .preload('exam')
      .first()

    if (!examPaper) {
      return { error: 'Exam paper not found' }
    }

    const { answers, submit } = await request.validateUsing(updateExamPaperValidator)

    if (answers && Array.isArray(answers)) {
      for (const answerData of answers) {
        const answer = await ExamPaperAnswer.query()
          .where('id', answerData.id)
          .where('exam_paper_id', examPaper.id)
          .first()

        if (answer) {
          answer.answer = answerData.answer
          await answer.save()
        }
      }
    }

    // If submitting, calculate score and mark as submitted
    let goodAnswersId: string[] = []
    if (submit) {
      const updatedAnswers = await ExamPaperAnswer.query()
        .where('exam_paper_id', examPaper.id)
        .preload('examsQuestion', (q: any) => {
          q.preload('question')
        })

      let score = 0
      let totalPoints = 0

      for (const answer of updatedAnswers) {
        const examsQuestion = answer.examsQuestion
        const question = examsQuestion.question as Question
        const points = examsQuestion.points || 0
        totalPoints += points

        // Check if answer is correct
        const isCorrect = await this.checkAnswer(
          question,
          answer.answer,
          question.questionType || 'DEFAULT'
        )

        answer.isCorrect = isCorrect
        if (isCorrect) {
          score += points
          goodAnswersId.push(question.id)
        }

        await answer.save()
      }

      const scorePercent = totalPoints > 0 ? Math.floor((score / totalPoints) * 100) : 0
      const completedAt = DateTime.now()
      examPaper.score = scorePercent
      examPaper.totalPoints = totalPoints
      examPaper.status = 'submitted'
      examPaper.completedAt = completedAt
      await examPaper.save()

      // Reload full data for the event payload
      await examPaper.load('exam', (q) => {
        q.preload('examsQuestions', (eq) => {
          eq.preload('question').orderBy('position', 'asc')
        })
      })
      await examPaper.load('answers')

      publishExamPaperSubmitted(examPaper, {
        scorePercent,
        earnedPoints: score,
        totalPoints,
      })
    }
    return {
      success: true,
      score: examPaper.score,
      totalPoints: examPaper.totalPoints,
      goodAnswersId: goodAnswersId,
      examPaper,
    }
  }

  /**
   * Delete an exam paper
   */
  async destroy({ userId, params }: HttpContext) {
    const authenticatedUserId = userId

    const examPaper = await ExamPaper.query()
      .where('id', params.id)
      .where('user_id', authenticatedUserId)
      .preload('exam', (q) => {
        q.preload('examsQuestions', (eq) => {
          eq.preload('question').orderBy('position', 'asc')
        })
      })
      .preload('answers')
      .first()

    if (!examPaper) {
      return { error: 'Exam paper not found' }
    }

    await examPaper.delete()
    publishExamPaperDeleted(examPaper, authenticatedUserId ?? null)
    return { success: true }
  }

  /**
   * Helper method to check if an answer is correct
   */
  private async checkAnswer(
    question: Question,
    userAnswer: string | null,
    questionType: string
  ): Promise<boolean> {
    if (!userAnswer) {
      return false
    }

    const goodAnswers = (question.goodAnswers as string[]) || []

    if (questionType === 'MCQ') {
      let selectedAnswers: string[]
      try {
        const parsedAnswer = JSON.parse(userAnswer)
        selectedAnswers = Array.isArray(parsedAnswer) ? parsedAnswer : [userAnswer]
      } catch {
        selectedAnswers = [userAnswer]
      }

      const normalizedGoodAnswers = goodAnswers.map((answer) => answer.trim()).sort()
      const normalizedSelectedAnswers = selectedAnswers.map((answer) => answer.trim()).sort()

      return (
        normalizedGoodAnswers.length === normalizedSelectedAnswers.length &&
        normalizedGoodAnswers.every((answer, index) => answer === normalizedSelectedAnswers[index])
      )
    }

    // TEXT: compare normalized strings
    if (questionType === 'TEXT') {
      const normalizedAnswer = userAnswer.trim().toLowerCase()
      return goodAnswers.some((answer) => answer.trim().toLowerCase() === normalizedAnswer)
    }

    if (questionType === 'C_FUNCTION') {
      if (!question.starterCode || !question.referenceCode) {
        return false
      }
      return compareCFunctionOutputs(question.starterCode, userAnswer, question.referenceCode)
    }

    // DEFAULT: exact match
    return goodAnswers.includes(userAnswer)
  }
}
