import { publish } from '@yosone/broker'
import type { ApiEvent } from '@yosone/broker'
import type {
  ExamCreatedEvent,
  ExamDeletedEvent,
  ExamPaperDeletedEvent,
  ExamPaperStartedEvent,
  ExamPaperSubmittedEvent,
  ExamPayload,
  ExamPaperAnswerPayload,
  ExamPaperPayload,
  ExamQuestionLinkPayload,
  ExamQuestionPayload,
  QuestionDeletedEvent,
  QuestionSubmittedEvent,
} from '#services/exam_event_contracts'
import { EXAM_EVENTS_STREAM } from '#services/exam_event_contracts'
import type Exam from '#models/exam'
import type ExamPaper from '#models/exam_paper'
import type ExamPaperAnswer from '#models/exam_paper_answer'
import type ExamsQuestion from '#models/exams_question'
import type Question from '#models/question'

function iso(value: unknown): string | null {
  if (value === null || value === undefined) return null
  if (typeof value === 'string') return value
  if (value instanceof Date) return value.toISOString()
  const maybe = value as { toISO?: () => string | null; toJSDate?: () => Date }
  if (typeof maybe.toISO === 'function') return maybe.toISO()
  if (typeof maybe.toJSDate === 'function') return maybe.toJSDate().toISOString()
  return null
}

function asJson(value: unknown): unknown {
  if (value === null || value === undefined) return null
  if (typeof value === 'string') {
    try {
      return JSON.parse(value)
    } catch {
      return value
    }
  }
  return value
}

export function serializeQuestion(question: Question): ExamQuestionPayload {
  return {
    id: question.id,
    title: question.title ?? null,
    questionType: question.questionType ?? null,
    goodAnswers: asJson(question.goodAnswers as unknown),
    badAnswers: asJson(question.badAnswers as unknown),
    starterCode: question.starterCode ?? null,
    referenceCode: question.referenceCode ?? null,
    description: question.description ?? null,
  }
}

export function serializeExamQuestionLink(link: ExamsQuestion): ExamQuestionLinkPayload {
  const question = (link as ExamsQuestion & { question?: Question | null }).question
  return {
    id: link.id,
    position: link.position ?? null,
    points: link.points ?? null,
    question: question ? serializeQuestion(question) : null,
  }
}

export function serializeExam(exam: Exam): ExamPayload {
  const links = (exam as Exam & { examsQuestions?: ExamsQuestion[] }).examsQuestions ?? []
  const directQuestions = (exam as Exam & { questions?: Question[] }).questions ?? []
  return {
    id: exam.id,
    title: exam.title ?? null,
    description: exam.description ?? null,
    tags: (exam.tags as string[] | null) ?? null,
    lessonRelatedId: exam.lessonRelatedId ?? null,
    authorId: exam.userId ?? null,
    createdAt: iso((exam as any).createdAt),
    updatedAt: iso((exam as any).updatedAt),
    questions:
      links.length > 0
        ? links
            .slice()
            .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
            .map(serializeExamQuestionLink)
        : directQuestions.map((q, i) => ({
            id: '',
            position: i + 1,
            points: null,
            question: serializeQuestion(q),
          })),
  }
}

export function serializeExamPaperAnswer(answer: ExamPaperAnswer): ExamPaperAnswerPayload {
  return {
    id: answer.id,
    examPaperId: answer.examPaperId,
    examsQuestionId: answer.examsQuestionId ?? null,
    answer: answer.answer ?? null,
    isCorrect: (answer as any).isCorrect ?? null,
  }
}

export function serializeExamPaper(examPaper: ExamPaper): ExamPaperPayload {
  const exam = (examPaper as ExamPaper & { exam?: Exam | null }).exam
  const answers = (examPaper as ExamPaper & { answers?: ExamPaperAnswer[] }).answers ?? []
  return {
    id: examPaper.id,
    examId: examPaper.examId ?? null,
    userId: examPaper.userId ?? null,
    status: examPaper.status ?? null,
    score: examPaper.score ?? null,
    totalPoints: examPaper.totalPoints ?? null,
    startedAt: iso((examPaper as any).startedAt),
    completedAt: iso((examPaper as any).completedAt),
    exam: exam ? serializeExam(exam) : null,
    answers: answers.map(serializeExamPaperAnswer),
  }
}

function safePublish<T>(event: ApiEvent<T>) {
  try {
    void publish(EXAM_EVENTS_STREAM, event)
  } catch (error) {
    console.error(`[broker] failed to publish ${event.type} to ${EXAM_EVENTS_STREAM}:`, error)
  }
}

export function publishQuestionSubmitted(question: Question) {
  const now = new Date().toISOString()
  const event: QuestionSubmittedEvent = {
    type: 'exam.question.submitted',
    payload: { question: serializeQuestion(question), submissionDate: now },
  }
  safePublish(event)
}

export function publishQuestionDeleted(question: Question) {
  const now = new Date().toISOString()
  const event: QuestionDeletedEvent = {
    type: 'exam.question.deleted',
    payload: { question: serializeQuestion(question), submissionDate: now },
  }
  safePublish(event)
}

export function publishExamCreated(exam: Exam) {
  const now = new Date().toISOString()
  const event: ExamCreatedEvent = {
    type: 'exam.created',
    payload: { exam: serializeExam(exam), examCreationDate: now },
  }
  safePublish(event)
}

export function publishExamDeleted(exam: Exam, deletedBy: string | null) {
  const event: ExamDeletedEvent = {
    type: 'exam.deleted',
    payload: { exam: serializeExam(exam), deletedAt: new Date().toISOString(), deletedBy },
  }
  safePublish(event)
}

export function publishExamPaperStarted(examPaper: ExamPaper) {
  const startedAt = iso((examPaper as any).startedAt) ?? new Date().toISOString()
  const event: ExamPaperStartedEvent = {
    type: 'exam.paper.started',
    payload: { examPaper: serializeExamPaper(examPaper), startedAt },
  }
  safePublish(event)
}

export function publishExamPaperSubmitted(
  examPaper: ExamPaper,
  result: { scorePercent: number; earnedPoints: number; totalPoints: number }
) {
  const completedAt = iso((examPaper as any).completedAt) ?? new Date().toISOString()
  const exam = (examPaper as ExamPaper & { exam?: Exam | null }).exam ?? null
  const event: ExamPaperSubmittedEvent = {
    type: 'exam.paper.submitted',
    payload: {
      examPaper: serializeExamPaper(examPaper),
      exam: exam ? serializeExam(exam) : null,
      completedAt,
      studentId: String(examPaper.userId ?? ''),
      scorePercent: result.scorePercent,
      earnedPoints: result.earnedPoints,
      totalPoints: result.totalPoints,
    },
  }
  safePublish(event)
}

export function publishExamPaperDeleted(examPaper: ExamPaper, deletedBy: string | null) {
  const event: ExamPaperDeletedEvent = {
    type: 'exam.paper.deleted',
    payload: {
      examPaper: serializeExamPaper(examPaper),
      deletedAt: new Date().toISOString(),
      deletedBy,
    },
  }
  safePublish(event)
}
