export interface ApiEvent<T> {
  type: string
  payload: T
}

export interface UserDeletedEvent extends ApiEvent<{
  userId: string
}> {
  type: 'auth.user.deleted'
}

export type UserEvent = UserDeletedEvent
