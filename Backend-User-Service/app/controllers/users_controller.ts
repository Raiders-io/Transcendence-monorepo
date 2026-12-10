import { DEFAULT_PAGINATION, SortOrder, SortType } from '#constants/global_constants'
import { USER_CONSTRAINTS } from '#constants/user_constants'
import UserAssetNotFoundException from '#exceptions/assets_exception'
import UserNotFoundException from '#exceptions/user_not_found_exception'
import UserService from '#services/user_service'
import { getUserId } from '#services/utils_service'
import { checkUsernameValidator, searchUsersValidator, updateUserValidator } from '#validators/user'
import type { HttpContext } from '@adonisjs/core/http'
import drive from '@adonisjs/drive/services/main'

export default class UsersController {
  async showMe(ctx: HttpContext) {
    const userId = getUserId(ctx)

    return UserService.getMe(userId)
  }

  async show({ params, response }: HttpContext) {
    const user = await UserService.findById(params.id)
    if (!user) {
      throw new UserNotFoundException()
    }
    return response.ok(user)
  }

  async showByUsername({ params, response }: HttpContext) {
    const user = await UserService.findByUsername(params.username)
    if (!user) {
      throw new UserNotFoundException()
    }
    return response.ok(user)
  }

  async update(ctx: HttpContext) {
    const { request } = ctx
    const userId = getUserId(ctx)

    const payload = await request.validateUsing(updateUserValidator, {
      meta: { userId },
    })

    return UserService.update(userId, payload)
  }

  async usernameAvailable({ request, response }: HttpContext) {
    const usernameQuery = request.qs().username ?? ''
    const lowerUsername = String(usernameQuery).trim().toLowerCase()

    if (USER_CONSTRAINTS.RESERVED_USERNAMES.has(lowerUsername)) {
      return response.ok({ available: false, reason: 'reserved' })
    }

    try {
      await checkUsernameValidator.validate({ username: usernameQuery })
      return response.ok({ available: true })
    } catch (error) {
      return response.ok({ available: false, reason: 'Invalid or already taken' })
    }
  }

  async getAvatar({ params, response }: HttpContext) {
    const user = await UserService.queryById(params.id)

    if (!user) {
      throw new UserNotFoundException()
    }

    const path = user.avatarUrl
    const disk = drive.use()

    if (!path || !(await disk.exists(path))) {
      throw new UserAssetNotFoundException()
    }

    response.type('image/webp')
    response.header('Cache-Control', 'public, max-age=300, stale-while-revalidate=86400')

    const stream = await disk.getStream(path)
    return response.stream(stream)
  }

  async getBackground({ params, response }: HttpContext) {
    const user = await UserService.queryById(params.id)

    if (!user) {
      throw new UserNotFoundException()
    }

    const path = user.backgroundUrl
    const disk = drive.use()

    if (!path || !(await disk.exists(path))) {
      throw new UserAssetNotFoundException()
    }

    response.type('image/webp')
    response.header('Cache-Control', 'public, max-age=300, stale-while-revalidate=86400')

    const stream = await disk.getStream(path)
    return response.stream(stream)
  }

  async search({ request }: HttpContext) {
    const data = Object.fromEntries(
      Object.entries(request.qs()).filter(([, value]) => value !== '')
    )

    const {
      query,
      page = DEFAULT_PAGINATION.DEFAULT_PAGE,
      limit = DEFAULT_PAGINATION.DEFAULT_LIMIT,
      sortBy = SortType.TITLE,
      direction = SortOrder.ASC,
    } = await request.validateUsing(searchUsersValidator, { data })

    return UserService.searchByUsername(query, page, limit, sortBy, direction)
  }
}
