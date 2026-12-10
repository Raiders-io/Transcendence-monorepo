import type User from '#models/user'
import { SortType } from '#constants/global_constants'

export const USER_CONSTRAINTS = {
  USERNAME_MAX_LENGTH: 20,
  EMAIL_MAX_LENGTH: 254,
  BIO_MAX_LENGTH: 5000,
  NAME_MAX_LENGTH: 30,
  ASSETS_MAX_SIZE_MB: 2,
  ASSETS_ALLOWED_EXTENSIONS: ['jpg', 'jpeg', 'png', 'webp'],
  RESERVED_USERNAMES: new Set([
    'me',
    'search',
    'u',
    'admin',
    'api',
    'avatar',
    'background',
    'friends',
    'lessons',
  ]),
} as const

export type PublicUser = Pick<
  User,
  | 'id'
  | 'username'
  | 'firstname'
  | 'lastname'
  | 'bio'
  | 'currentStreak'
  | 'longestStreak'
  | 'avatarUpdatedAt'
  | 'backgroundUpdatedAt'
> & {
  lessonsCompletedCount: number
  friendsCount: number
}

export const STREAK_TIMEZONE = 'UTC'

export type Me = PublicUser &
  Pick<User, 'lastExamDate'> & {
    streakDoneToday: boolean
  }

export const USER_SORT_COLUMNS: Record<SortType, string> = {
  [SortType.TITLE]: 'users.username',
  [SortType.CREATION_DATE]: 'users.created_at',
  [SortType.LAST_UPDATED]: 'users.created_at',
}
