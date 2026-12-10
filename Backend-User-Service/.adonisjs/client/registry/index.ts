/* eslint-disable prettier/prettier */
import type { AdonisEndpoint } from '@tuyau/core/types'
import type { Registry } from './schema.d.ts'
import type { ApiDefinition } from './tree.d.ts'

export type { Route, Path } from './schema.d.ts'

const placeholder: any = {}

const routes = {
  'drive.fs.serve': {
    methods: ['GET', 'HEAD'],
    pattern: '/api/v1/profile/assets/*',
    tokens: [
      [0, 'api'],
      [0, 'v1'],
      [0, 'profile'],
      [0, 'assets'],
      [2, '*'],
    ],
    types: placeholder as Registry['drive.fs.serve']['types'],
  },
  'prometheus.metrics': {
    methods: ['GET', 'HEAD'],
    pattern: '/private/profile/metrics',
    tokens: [
      [0, 'private'],
      [0, 'profile'],
      [0, 'metrics'],
    ],
    types: placeholder as Registry['prometheus.metrics']['types'],
  },
  'users.show_me': {
    methods: ['GET', 'HEAD'],
    pattern: '/api/v1/profile/me',
    tokens: [
      [0, 'api'],
      [0, 'v1'],
      [0, 'profile'],
      [0, 'me'],
    ],
    types: placeholder as Registry['users.show_me']['types'],
  },
  'users.update': {
    methods: ['PATCH'],
    pattern: '/api/v1/profile/me',
    tokens: [
      [0, 'api'],
      [0, 'v1'],
      [0, 'profile'],
      [0, 'me'],
    ],
    types: placeholder as Registry['users.update']['types'],
  },
  'lessons.completed': {
    methods: ['GET', 'HEAD'],
    pattern: '/api/v1/profile/me/lessons/completed',
    tokens: [
      [0, 'api'],
      [0, 'v1'],
      [0, 'profile'],
      [0, 'me'],
      [0, 'lessons'],
      [0, 'completed'],
    ],
    types: placeholder as Registry['lessons.completed']['types'],
  },
  'lessons.ongoing': {
    methods: ['GET', 'HEAD'],
    pattern: '/api/v1/profile/me/lessons/ongoing',
    tokens: [
      [0, 'api'],
      [0, 'v1'],
      [0, 'profile'],
      [0, 'me'],
      [0, 'lessons'],
      [0, 'ongoing'],
    ],
    types: placeholder as Registry['lessons.ongoing']['types'],
  },
  'lessons.status': {
    methods: ['GET', 'HEAD'],
    pattern: '/api/v1/profile/me/lessons/:lessonId',
    tokens: [
      [0, 'api'],
      [0, 'v1'],
      [0, 'profile'],
      [0, 'me'],
      [0, 'lessons'],
      [1, 'lessonId'],
    ],
    types: placeholder as Registry['lessons.status']['types'],
  },
  'lessons.subscribe': {
    methods: ['POST'],
    pattern: '/api/v1/profile/me/lessons/:lessonId/subscribe',
    tokens: [
      [0, 'api'],
      [0, 'v1'],
      [0, 'profile'],
      [0, 'me'],
      [0, 'lessons'],
      [1, 'lessonId'],
      [0, 'subscribe'],
    ],
    types: placeholder as Registry['lessons.subscribe']['types'],
  },
  'lessons.unsubscribe': {
    methods: ['DELETE'],
    pattern: '/api/v1/profile/me/lessons/:lessonId/unsubscribe',
    tokens: [
      [0, 'api'],
      [0, 'v1'],
      [0, 'profile'],
      [0, 'me'],
      [0, 'lessons'],
      [1, 'lessonId'],
      [0, 'unsubscribe'],
    ],
    types: placeholder as Registry['lessons.unsubscribe']['types'],
  },
  'friends.index': {
    methods: ['GET', 'HEAD'],
    pattern: '/api/v1/profile/me/friends',
    tokens: [
      [0, 'api'],
      [0, 'v1'],
      [0, 'profile'],
      [0, 'me'],
      [0, 'friends'],
    ],
    types: placeholder as Registry['friends.index']['types'],
  },
  'friends.pending_requests': {
    methods: ['GET', 'HEAD'],
    pattern: '/api/v1/profile/me/friends/requests',
    tokens: [
      [0, 'api'],
      [0, 'v1'],
      [0, 'profile'],
      [0, 'me'],
      [0, 'friends'],
      [0, 'requests'],
    ],
    types: placeholder as Registry['friends.pending_requests']['types'],
  },
  'friends.sent_requests': {
    methods: ['GET', 'HEAD'],
    pattern: '/api/v1/profile/me/friends/requests/sent',
    tokens: [
      [0, 'api'],
      [0, 'v1'],
      [0, 'profile'],
      [0, 'me'],
      [0, 'friends'],
      [0, 'requests'],
      [0, 'sent'],
    ],
    types: placeholder as Registry['friends.sent_requests']['types'],
  },
  'friends.send_request': {
    methods: ['POST'],
    pattern: '/api/v1/profile/me/friends/requests/:friendId',
    tokens: [
      [0, 'api'],
      [0, 'v1'],
      [0, 'profile'],
      [0, 'me'],
      [0, 'friends'],
      [0, 'requests'],
      [1, 'friendId'],
    ],
    types: placeholder as Registry['friends.send_request']['types'],
  },
  'friends.cancel_request': {
    methods: ['DELETE'],
    pattern: '/api/v1/profile/me/friends/requests/:friendId',
    tokens: [
      [0, 'api'],
      [0, 'v1'],
      [0, 'profile'],
      [0, 'me'],
      [0, 'friends'],
      [0, 'requests'],
      [1, 'friendId'],
    ],
    types: placeholder as Registry['friends.cancel_request']['types'],
  },
  'friends.get_status': {
    methods: ['GET', 'HEAD'],
    pattern: '/api/v1/profile/me/friends/:friendId',
    tokens: [
      [0, 'api'],
      [0, 'v1'],
      [0, 'profile'],
      [0, 'me'],
      [0, 'friends'],
      [1, 'friendId'],
    ],
    types: placeholder as Registry['friends.get_status']['types'],
  },
  'friends.destroy': {
    methods: ['DELETE'],
    pattern: '/api/v1/profile/me/friends/:friendId',
    tokens: [
      [0, 'api'],
      [0, 'v1'],
      [0, 'profile'],
      [0, 'me'],
      [0, 'friends'],
      [1, 'friendId'],
    ],
    types: placeholder as Registry['friends.destroy']['types'],
  },
  'friends.accept_request': {
    methods: ['PATCH'],
    pattern: '/api/v1/profile/me/friends/requests/:askingId/accept',
    tokens: [
      [0, 'api'],
      [0, 'v1'],
      [0, 'profile'],
      [0, 'me'],
      [0, 'friends'],
      [0, 'requests'],
      [1, 'askingId'],
      [0, 'accept'],
    ],
    types: placeholder as Registry['friends.accept_request']['types'],
  },
  'friends.decline_request': {
    methods: ['PATCH'],
    pattern: '/api/v1/profile/me/friends/requests/:askingId/decline',
    tokens: [
      [0, 'api'],
      [0, 'v1'],
      [0, 'profile'],
      [0, 'me'],
      [0, 'friends'],
      [0, 'requests'],
      [1, 'askingId'],
      [0, 'decline'],
    ],
    types: placeholder as Registry['friends.decline_request']['types'],
  },
  'users.search': {
    methods: ['GET', 'HEAD'],
    pattern: '/api/v1/profile/search',
    tokens: [
      [0, 'api'],
      [0, 'v1'],
      [0, 'profile'],
      [0, 'search'],
    ],
    types: placeholder as Registry['users.search']['types'],
  },
  'users.show_by_username': {
    methods: ['GET', 'HEAD'],
    pattern: '/api/v1/profile/u/:username',
    tokens: [
      [0, 'api'],
      [0, 'v1'],
      [0, 'profile'],
      [0, 'u'],
      [1, 'username'],
    ],
    types: placeholder as Registry['users.show_by_username']['types'],
  },
  'users.show': {
    methods: ['GET', 'HEAD'],
    pattern: '/api/v1/profile/:id',
    tokens: [
      [0, 'api'],
      [0, 'v1'],
      [0, 'profile'],
      [1, 'id'],
    ],
    types: placeholder as Registry['users.show']['types'],
  },
  'users.get_avatar': {
    methods: ['GET', 'HEAD'],
    pattern: '/api/v1/profile/:id/avatar',
    tokens: [
      [0, 'api'],
      [0, 'v1'],
      [0, 'profile'],
      [1, 'id'],
      [0, 'avatar'],
    ],
    types: placeholder as Registry['users.get_avatar']['types'],
  },
  'users.get_background': {
    methods: ['GET', 'HEAD'],
    pattern: '/api/v1/profile/:id/background',
    tokens: [
      [0, 'api'],
      [0, 'v1'],
      [0, 'profile'],
      [1, 'id'],
      [0, 'background'],
    ],
    types: placeholder as Registry['users.get_background']['types'],
  },
  'users.username_available': {
    methods: ['GET', 'HEAD'],
    pattern: '/api/v1/profile/username/available',
    tokens: [
      [0, 'api'],
      [0, 'v1'],
      [0, 'profile'],
      [0, 'username'],
      [0, 'available'],
    ],
    types: placeholder as Registry['users.username_available']['types'],
  },
} as const satisfies Record<string, AdonisEndpoint>

export { routes }

export const registry = {
  routes,
  $tree: {} as ApiDefinition,
}

declare module '@tuyau/core/types' {
  export interface UserRegistry {
    routes: typeof routes
    $tree: ApiDefinition
  }
}
