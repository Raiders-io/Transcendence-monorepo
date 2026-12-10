/* eslint-disable prettier/prettier */
/// <reference path="../manifest.d.ts" />

import type {
  ExtractBody,
  ExtractErrorResponse,
  ExtractQuery,
  ExtractQueryForGet,
  ExtractRawResponse,
  ExtractResponse,
  Method,
  PathWithRegistry,
  PatternsByMethod,
  RouteWithRegistry,
} from '@tuyau/core/types'
import type { InferInput, SimpleError } from '@vinejs/vine/types'
import type { routes } from './index.ts'

export type ParamValue = string | number | bigint | boolean

export interface Registry {
  'drive.fs.serve': {
    methods: ['GET', 'HEAD']
    pattern: '/api/v1/profile/assets/*'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { '*': ParamValue[] }
      query: {}
      response: unknown
      errorResponse: unknown
      rawResponse: ExtractRawResponse<unknown>
    }
  }
  'prometheus.metrics': {
    methods: ['GET', 'HEAD']
    pattern: '/private/profile/metrics'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: unknown
      errorResponse: unknown
      rawResponse: ExtractRawResponse<unknown>
    }
  }
  'users.show_me': {
    methods: ['GET', 'HEAD']
    pattern: '/api/v1/profile/me'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/users_controller').default['showMe']>>
      >
      errorResponse: ExtractErrorResponse<
        Awaited<ReturnType<import('#controllers/users_controller').default['showMe']>>
      >
      rawResponse: ExtractRawResponse<
        Awaited<ReturnType<import('#controllers/users_controller').default['showMe']>>
      >
    }
  }
  'users.update': {
    methods: ['PATCH']
    pattern: '/api/v1/profile/me'
    types: {
      body: ExtractBody<InferInput<typeof import('#validators/user').updateUserValidator>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<typeof import('#validators/user').updateUserValidator>>
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/users_controller').default['update']>>
      >
      errorResponse:
        | ExtractErrorResponse<
            Awaited<ReturnType<import('#controllers/users_controller').default['update']>>
          >
        | { status: 422; response: { errors: SimpleError[] } }
      rawResponse:
        | ExtractRawResponse<
            Awaited<ReturnType<import('#controllers/users_controller').default['update']>>
          >
        | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'lessons.completed': {
    methods: ['GET', 'HEAD']
    pattern: '/api/v1/profile/me/lessons/completed'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/lessons_controller').default['completed']>>
      >
      errorResponse: ExtractErrorResponse<
        Awaited<ReturnType<import('#controllers/lessons_controller').default['completed']>>
      >
      rawResponse: ExtractRawResponse<
        Awaited<ReturnType<import('#controllers/lessons_controller').default['completed']>>
      >
    }
  }
  'lessons.ongoing': {
    methods: ['GET', 'HEAD']
    pattern: '/api/v1/profile/me/lessons/ongoing'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/lessons_controller').default['ongoing']>>
      >
      errorResponse: ExtractErrorResponse<
        Awaited<ReturnType<import('#controllers/lessons_controller').default['ongoing']>>
      >
      rawResponse: ExtractRawResponse<
        Awaited<ReturnType<import('#controllers/lessons_controller').default['ongoing']>>
      >
    }
  }
  'lessons.status': {
    methods: ['GET', 'HEAD']
    pattern: '/api/v1/profile/me/lessons/:lessonId'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { lessonId: ParamValue }
      query: {}
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/lessons_controller').default['status']>>
      >
      errorResponse: ExtractErrorResponse<
        Awaited<ReturnType<import('#controllers/lessons_controller').default['status']>>
      >
      rawResponse: ExtractRawResponse<
        Awaited<ReturnType<import('#controllers/lessons_controller').default['status']>>
      >
    }
  }
  'lessons.subscribe': {
    methods: ['POST']
    pattern: '/api/v1/profile/me/lessons/:lessonId/subscribe'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { lessonId: ParamValue }
      query: {}
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/lessons_controller').default['subscribe']>>
      >
      errorResponse: ExtractErrorResponse<
        Awaited<ReturnType<import('#controllers/lessons_controller').default['subscribe']>>
      >
      rawResponse: ExtractRawResponse<
        Awaited<ReturnType<import('#controllers/lessons_controller').default['subscribe']>>
      >
    }
  }
  'lessons.unsubscribe': {
    methods: ['DELETE']
    pattern: '/api/v1/profile/me/lessons/:lessonId/unsubscribe'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { lessonId: ParamValue }
      query: {}
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/lessons_controller').default['unsubscribe']>>
      >
      errorResponse: ExtractErrorResponse<
        Awaited<ReturnType<import('#controllers/lessons_controller').default['unsubscribe']>>
      >
      rawResponse: ExtractRawResponse<
        Awaited<ReturnType<import('#controllers/lessons_controller').default['unsubscribe']>>
      >
    }
  }
  'friends.index': {
    methods: ['GET', 'HEAD']
    pattern: '/api/v1/profile/me/friends'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/friends_controller').default['index']>>
      >
      errorResponse: ExtractErrorResponse<
        Awaited<ReturnType<import('#controllers/friends_controller').default['index']>>
      >
      rawResponse: ExtractRawResponse<
        Awaited<ReturnType<import('#controllers/friends_controller').default['index']>>
      >
    }
  }
  'friends.pending_requests': {
    methods: ['GET', 'HEAD']
    pattern: '/api/v1/profile/me/friends/requests'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/friends_controller').default['pendingRequests']>>
      >
      errorResponse: ExtractErrorResponse<
        Awaited<ReturnType<import('#controllers/friends_controller').default['pendingRequests']>>
      >
      rawResponse: ExtractRawResponse<
        Awaited<ReturnType<import('#controllers/friends_controller').default['pendingRequests']>>
      >
    }
  }
  'friends.sent_requests': {
    methods: ['GET', 'HEAD']
    pattern: '/api/v1/profile/me/friends/requests/sent'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/friends_controller').default['sentRequests']>>
      >
      errorResponse: ExtractErrorResponse<
        Awaited<ReturnType<import('#controllers/friends_controller').default['sentRequests']>>
      >
      rawResponse: ExtractRawResponse<
        Awaited<ReturnType<import('#controllers/friends_controller').default['sentRequests']>>
      >
    }
  }
  'friends.send_request': {
    methods: ['POST']
    pattern: '/api/v1/profile/me/friends/requests/:friendId'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { friendId: ParamValue }
      query: {}
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/friends_controller').default['sendRequest']>>
      >
      errorResponse: ExtractErrorResponse<
        Awaited<ReturnType<import('#controllers/friends_controller').default['sendRequest']>>
      >
      rawResponse: ExtractRawResponse<
        Awaited<ReturnType<import('#controllers/friends_controller').default['sendRequest']>>
      >
    }
  }
  'friends.cancel_request': {
    methods: ['DELETE']
    pattern: '/api/v1/profile/me/friends/requests/:friendId'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { friendId: ParamValue }
      query: {}
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/friends_controller').default['cancelRequest']>>
      >
      errorResponse: ExtractErrorResponse<
        Awaited<ReturnType<import('#controllers/friends_controller').default['cancelRequest']>>
      >
      rawResponse: ExtractRawResponse<
        Awaited<ReturnType<import('#controllers/friends_controller').default['cancelRequest']>>
      >
    }
  }
  'friends.get_status': {
    methods: ['GET', 'HEAD']
    pattern: '/api/v1/profile/me/friends/:friendId'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { friendId: ParamValue }
      query: {}
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/friends_controller').default['getStatus']>>
      >
      errorResponse: ExtractErrorResponse<
        Awaited<ReturnType<import('#controllers/friends_controller').default['getStatus']>>
      >
      rawResponse: ExtractRawResponse<
        Awaited<ReturnType<import('#controllers/friends_controller').default['getStatus']>>
      >
    }
  }
  'friends.destroy': {
    methods: ['DELETE']
    pattern: '/api/v1/profile/me/friends/:friendId'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { friendId: ParamValue }
      query: {}
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/friends_controller').default['destroy']>>
      >
      errorResponse: ExtractErrorResponse<
        Awaited<ReturnType<import('#controllers/friends_controller').default['destroy']>>
      >
      rawResponse: ExtractRawResponse<
        Awaited<ReturnType<import('#controllers/friends_controller').default['destroy']>>
      >
    }
  }
  'friends.accept_request': {
    methods: ['PATCH']
    pattern: '/api/v1/profile/me/friends/requests/:askingId/accept'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { askingId: ParamValue }
      query: {}
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/friends_controller').default['acceptRequest']>>
      >
      errorResponse: ExtractErrorResponse<
        Awaited<ReturnType<import('#controllers/friends_controller').default['acceptRequest']>>
      >
      rawResponse: ExtractRawResponse<
        Awaited<ReturnType<import('#controllers/friends_controller').default['acceptRequest']>>
      >
    }
  }
  'friends.decline_request': {
    methods: ['PATCH']
    pattern: '/api/v1/profile/me/friends/requests/:askingId/decline'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { askingId: ParamValue }
      query: {}
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/friends_controller').default['declineRequest']>>
      >
      errorResponse: ExtractErrorResponse<
        Awaited<ReturnType<import('#controllers/friends_controller').default['declineRequest']>>
      >
      rawResponse: ExtractRawResponse<
        Awaited<ReturnType<import('#controllers/friends_controller').default['declineRequest']>>
      >
    }
  }
  'users.search': {
    methods: ['GET', 'HEAD']
    pattern: '/api/v1/profile/search'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<typeof import('#validators/user').searchUsersValidator>>
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/users_controller').default['search']>>
      >
      errorResponse:
        | ExtractErrorResponse<
            Awaited<ReturnType<import('#controllers/users_controller').default['search']>>
          >
        | { status: 422; response: { errors: SimpleError[] } }
      rawResponse:
        | ExtractRawResponse<
            Awaited<ReturnType<import('#controllers/users_controller').default['search']>>
          >
        | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'users.show_by_username': {
    methods: ['GET', 'HEAD']
    pattern: '/api/v1/profile/u/:username'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { username: ParamValue }
      query: {}
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/users_controller').default['showByUsername']>>
      >
      errorResponse: ExtractErrorResponse<
        Awaited<ReturnType<import('#controllers/users_controller').default['showByUsername']>>
      >
      rawResponse: ExtractRawResponse<
        Awaited<ReturnType<import('#controllers/users_controller').default['showByUsername']>>
      >
    }
  }
  'users.show': {
    methods: ['GET', 'HEAD']
    pattern: '/api/v1/profile/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/users_controller').default['show']>>
      >
      errorResponse: ExtractErrorResponse<
        Awaited<ReturnType<import('#controllers/users_controller').default['show']>>
      >
      rawResponse: ExtractRawResponse<
        Awaited<ReturnType<import('#controllers/users_controller').default['show']>>
      >
    }
  }
  'users.get_avatar': {
    methods: ['GET', 'HEAD']
    pattern: '/api/v1/profile/:id/avatar'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/users_controller').default['getAvatar']>>
      >
      errorResponse: ExtractErrorResponse<
        Awaited<ReturnType<import('#controllers/users_controller').default['getAvatar']>>
      >
      rawResponse: ExtractRawResponse<
        Awaited<ReturnType<import('#controllers/users_controller').default['getAvatar']>>
      >
    }
  }
  'users.get_background': {
    methods: ['GET', 'HEAD']
    pattern: '/api/v1/profile/:id/background'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/users_controller').default['getBackground']>>
      >
      errorResponse: ExtractErrorResponse<
        Awaited<ReturnType<import('#controllers/users_controller').default['getBackground']>>
      >
      rawResponse: ExtractRawResponse<
        Awaited<ReturnType<import('#controllers/users_controller').default['getBackground']>>
      >
    }
  }
  'users.username_available': {
    methods: ['GET', 'HEAD']
    pattern: '/api/v1/profile/username/available'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<
        InferInput<typeof import('#validators/user').checkUsernameValidator>
      >
      response: ExtractResponse<
        Awaited<ReturnType<import('#controllers/users_controller').default['usernameAvailable']>>
      >
      errorResponse:
        | ExtractErrorResponse<
            Awaited<
              ReturnType<import('#controllers/users_controller').default['usernameAvailable']>
            >
          >
        | { status: 422; response: { errors: SimpleError[] } }
      rawResponse:
        | ExtractRawResponse<
            Awaited<
              ReturnType<import('#controllers/users_controller').default['usernameAvailable']>
            >
          >
        | { status: 422; response: { errors: SimpleError[] } }
    }
  }
}

export namespace Route {
  export type Request<Name extends keyof typeof routes> = RouteWithRegistry.Request<
    typeof routes,
    Name
  >
  export type Response<Name extends keyof typeof routes> = RouteWithRegistry.Response<
    typeof routes,
    Name
  >
  export type Params<Name extends keyof typeof routes> = RouteWithRegistry.Params<
    typeof routes,
    Name
  >
  export type Body<Name extends keyof typeof routes> = RouteWithRegistry.Body<typeof routes, Name>
  export type Query<Name extends keyof typeof routes> = RouteWithRegistry.Query<typeof routes, Name>
  export type Error<Name extends keyof typeof routes> = RouteWithRegistry.Error<typeof routes, Name>
}

export namespace Path {
  export type Request<
    M extends Method,
    P extends PatternsByMethod<typeof routes, M>,
  > = PathWithRegistry.Request<typeof routes, M, P>
  export type Response<
    M extends Method,
    P extends PatternsByMethod<typeof routes, M>,
  > = PathWithRegistry.Response<typeof routes, M, P>
  export type Params<
    M extends Method,
    P extends PatternsByMethod<typeof routes, M>,
  > = PathWithRegistry.Params<typeof routes, M, P>
  export type Body<
    M extends Method,
    P extends PatternsByMethod<typeof routes, M>,
  > = PathWithRegistry.Body<typeof routes, M, P>
  export type Query<
    M extends Method,
    P extends PatternsByMethod<typeof routes, M>,
  > = PathWithRegistry.Query<typeof routes, M, P>
  export type Error<
    M extends Method,
    P extends PatternsByMethod<typeof routes, M>,
  > = PathWithRegistry.Error<typeof routes, M, P>
}
