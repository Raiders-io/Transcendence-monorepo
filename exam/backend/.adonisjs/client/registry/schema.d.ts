/* eslint-disable prettier/prettier */
/// <reference path="../manifest.d.ts" />

import type {
  ExtractBody,
  ExtractErrorResponse,
  ExtractQuery,
  ExtractQueryForGet,
  ExtractResponse,
} from '@tuyau/core/types'
import type { InferInput, SimpleError } from '@vinejs/vine/types'

export type ParamValue = string | number | bigint | boolean

export interface Registry {
  'auth.new_account.store': {
    methods: ['POST']
    pattern: '/api/v1/auth/signup'
    types: {
      body: ExtractBody<InferInput<typeof import('#validators/user').signupValidator>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<typeof import('#validators/user').signupValidator>>
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/new_account_controller').default['store']>>
      >
      errorResponse:
        | ExtractErrorResponse<
            Awaited<ReturnType<import('#controllers/new_account_controller').default['store']>>
          >
        | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'auth.access_tokens.store': {
    methods: ['POST']
    pattern: '/api/v1/auth/login'
    types: {
      body: ExtractBody<InferInput<typeof import('#validators/user').loginValidator>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<typeof import('#validators/user').loginValidator>>
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/access_tokens_controller').default['store']>>
      >
      errorResponse:
        | ExtractErrorResponse<
            Awaited<ReturnType<import('#controllers/access_tokens_controller').default['store']>>
          >
        | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'auth.access_tokens.verify': {
    methods: ['GET', 'HEAD']
    pattern: '/api/v1/auth/verify'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/access_tokens_controller').default['verify']>>
      >
      errorResponse: ExtractErrorResponse<
        Awaited<ReturnType<import('#controllers/access_tokens_controller').default['verify']>>
      >
    }
  }
  'profile.profile.show': {
    methods: ['GET', 'HEAD']
    pattern: '/api/v1/account/profile'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/profile_controller').default['show']>>
      >
      errorResponse: ExtractErrorResponse<
        Awaited<ReturnType<import('#controllers/profile_controller').default['show']>>
      >
    }
  }
  'profile.access_tokens.destroy': {
    methods: ['POST']
    pattern: '/api/v1/account/logout'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/access_tokens_controller').default['destroy']>>
      >
      errorResponse: ExtractErrorResponse<
        Awaited<ReturnType<import('#controllers/access_tokens_controller').default['destroy']>>
      >
    }
  }
  'questions.index': {
    methods: ['GET', 'HEAD']
    pattern: '/api/v1/questions'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/questions_controller').default['index']>>
      >
      errorResponse: ExtractErrorResponse<
        Awaited<ReturnType<import('#controllers/questions_controller').default['index']>>
      >
    }
  }
  'questions.store': {
    methods: ['POST']
    pattern: '/api/v1/questions'
    types: {
      body: ExtractBody<InferInput<typeof import('#validators/question').createQuestionValidator>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<typeof import('#validators/question').createQuestionValidator>>
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/questions_controller').default['store']>>
      >
      errorResponse:
        | ExtractErrorResponse<
            Awaited<ReturnType<import('#controllers/questions_controller').default['store']>>
          >
        | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'questions.show': {
    methods: ['GET', 'HEAD']
    pattern: '/api/v1/questions/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/questions_controller').default['show']>>
      >
      errorResponse: ExtractErrorResponse<
        Awaited<ReturnType<import('#controllers/questions_controller').default['show']>>
      >
    }
  }
  'questions.update': {
    methods: ['PUT', 'PATCH']
    pattern: '/api/v1/questions/:id'
    types: {
      body: ExtractBody<InferInput<typeof import('#validators/question').updateQuestionValidator>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<typeof import('#validators/question').updateQuestionValidator>>
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/questions_controller').default['update']>>
      >
      errorResponse:
        | ExtractErrorResponse<
            Awaited<ReturnType<import('#controllers/questions_controller').default['update']>>
          >
        | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'questions.destroy': {
    methods: ['DELETE']
    pattern: '/api/v1/questions/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/questions_controller').default['destroy']>>
      >
      errorResponse: ExtractErrorResponse<
        Awaited<ReturnType<import('#controllers/questions_controller').default['destroy']>>
      >
    }
  }
  'exam_authorings.index': {
    methods: ['GET', 'HEAD']
    pattern: '/api/v1/exam-authorings'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<typeof import('#validators/exam').listExamsValidator>>
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/exam_authorings_controller').default['index']>>
      >
      errorResponse:
        | ExtractErrorResponse<
            Awaited<ReturnType<import('#controllers/exam_authorings_controller').default['index']>>
          >
        | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'exam_authorings.store': {
    methods: ['POST']
    pattern: '/api/v1/exam-authorings'
    types: {
      body: ExtractBody<InferInput<typeof import('#validators/exam').createExamValidator>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<typeof import('#validators/exam').createExamValidator>>
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/exam_authorings_controller').default['store']>>
      >
      errorResponse:
        | ExtractErrorResponse<
            Awaited<ReturnType<import('#controllers/exam_authorings_controller').default['store']>>
          >
        | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'exam_authorings.show': {
    methods: ['GET', 'HEAD']
    pattern: '/api/v1/exam-authorings/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/exam_authorings_controller').default['show']>>
      >
      errorResponse: ExtractErrorResponse<
        Awaited<ReturnType<import('#controllers/exam_authorings_controller').default['show']>>
      >
    }
  }
  'exam_authorings.update': {
    methods: ['PUT', 'PATCH']
    pattern: '/api/v1/exam-authorings/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/exam_authorings_controller').default['update']>>
      >
      errorResponse: ExtractErrorResponse<
        Awaited<ReturnType<import('#controllers/exam_authorings_controller').default['update']>>
      >
    }
  }
  'exam_authorings.destroy': {
    methods: ['DELETE']
    pattern: '/api/v1/exam-authorings/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/exam_authorings_controller').default['destroy']>>
      >
      errorResponse: ExtractErrorResponse<
        Awaited<ReturnType<import('#controllers/exam_authorings_controller').default['destroy']>>
      >
    }
  }
  'exam_papers.index': {
    methods: ['GET', 'HEAD']
    pattern: '/api/v1/exam-papers'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/exam_papers_controller').default['index']>>
      >
      errorResponse: ExtractErrorResponse<
        Awaited<ReturnType<import('#controllers/exam_papers_controller').default['index']>>
      >
    }
  }
  'exam_papers.store': {
    methods: ['POST']
    pattern: '/api/v1/exam-papers'
    types: {
      body: ExtractBody<
        InferInput<typeof import('#validators/exam_paper').createExamPaperValidator>
      >
      paramsTuple: []
      params: {}
      query: ExtractQuery<
        InferInput<typeof import('#validators/exam_paper').createExamPaperValidator>
      >
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/exam_papers_controller').default['store']>>
      >
      errorResponse:
        | ExtractErrorResponse<
            Awaited<ReturnType<import('#controllers/exam_papers_controller').default['store']>>
          >
        | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'exam_papers.show': {
    methods: ['GET', 'HEAD']
    pattern: '/api/v1/exam-papers/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/exam_papers_controller').default['show']>>
      >
      errorResponse: ExtractErrorResponse<
        Awaited<ReturnType<import('#controllers/exam_papers_controller').default['show']>>
      >
    }
  }
  'exam_papers.update': {
    methods: ['PUT', 'PATCH']
    pattern: '/api/v1/exam-papers/:id'
    types: {
      body: ExtractBody<
        InferInput<typeof import('#validators/exam_paper').updateExamPaperValidator>
      >
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<
        InferInput<typeof import('#validators/exam_paper').updateExamPaperValidator>
      >
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/exam_papers_controller').default['update']>>
      >
      errorResponse:
        | ExtractErrorResponse<
            Awaited<ReturnType<import('#controllers/exam_papers_controller').default['update']>>
          >
        | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'exam_papers.destroy': {
    methods: ['DELETE']
    pattern: '/api/v1/exam-papers/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/exam_papers_controller').default['destroy']>>
      >
      errorResponse: ExtractErrorResponse<
        Awaited<ReturnType<import('#controllers/exam_papers_controller').default['destroy']>>
      >
    }
  }
  'exam_authorings.show_question': {
    methods: ['GET', 'HEAD']
    pattern: '/api/v1/exam-authorings/questions/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<
        Awaited<
          ReturnType<import('#controllers/exam_authorings_controller').default['showQuestion']>
        >
      >
      errorResponse: ExtractErrorResponse<
        Awaited<
          ReturnType<import('#controllers/exam_authorings_controller').default['showQuestion']>
        >
      >
    }
  }
}
