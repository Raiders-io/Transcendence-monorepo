import type { ApiEvent } from '@yosone/broker'

// Single stream for the exam service, same nomenclature as other services (<service>.events).
export const EXAM_EVENTS_STREAM = 'exam.events'

export type ExamQuestionPayload = {
  id: string
  title: string | null
  questionType: string | null
  goodAnswers: unknown
  badAnswers: unknown
  starterCode: string | null
  referenceCode: string | null
  description: string | null
}

export type ExamQuestionLinkPayload = {
  id: string
  position: number | null
  points: number | null
  question: ExamQuestionPayload | null
}

export type ExamPayload = {
  id: string
  title: string | null
  description: string | null
  tags: string[] | null
  lessonRelatedId: string | null
  authorId: string | null
  createdAt: string | null
  updatedAt: string | null
  questions: ExamQuestionLinkPayload[]
}

export type ExamPaperAnswerPayload = {
  id: string
  examPaperId: string
  examsQuestionId: string | null
  answer: string | null
  isCorrect: boolean | null
}

export type ExamPaperPayload = {
  id: string
  examId: string | null
  userId: string | null
  status: string | null
  score: number | null
  totalPoints: number | null
  startedAt: string | null
  completedAt: string | null
  exam: ExamPayload | null
  answers: ExamPaperAnswerPayload[]
}

export interface QuestionSubmittedEvent extends ApiEvent<{
  question: ExamQuestionPayload
  submissionDate: string
}> {
  type: 'exam.question.submitted'
}

export interface QuestionDeletedEvent extends ApiEvent<{
  question: ExamQuestionPayload
  submissionDate: string
}> {
  type: 'exam.question.deleted'
}

export interface ExamCreatedEvent extends ApiEvent<{
  exam: ExamPayload
  examCreationDate: string
}> {
  type: 'exam.created'
}

export interface ExamDeletedEvent extends ApiEvent<{
  exam: ExamPayload
  deletedAt: string
  deletedBy: string | null
}> {
  type: 'exam.deleted'
}

export interface ExamPaperStartedEvent extends ApiEvent<{
  examPaper: ExamPaperPayload
  startedAt: string
}> {
  type: 'exam.paper.started'
}

export interface ExamPaperSubmittedEvent extends ApiEvent<{
  examPaper: ExamPaperPayload
  exam: ExamPayload | null
  completedAt: string
  studentId: string
  scorePercent: number
  earnedPoints: number
  totalPoints: number
}> {
  type: 'exam.paper.submitted'
}

export interface ExamPaperDeletedEvent extends ApiEvent<{
  examPaper: ExamPaperPayload
  deletedAt: string
  deletedBy: string | null
}> {
  type: 'exam.paper.deleted'
}

export type ExamEvent =
  | QuestionSubmittedEvent
  | QuestionDeletedEvent
  | ExamCreatedEvent
  | ExamDeletedEvent
  | ExamPaperStartedEvent
  | ExamPaperSubmittedEvent
  | ExamPaperDeletedEvent
