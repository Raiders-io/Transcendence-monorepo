/*
|--------------------------------------------------------------------------
| Routes file
|--------------------------------------------------------------------------
|
| The routes file is used for defining the HTTP routes.
|
*/

import { middleware } from '#start/kernel'
import router from '@adonisjs/core/services/router'
import { controllers } from '#generated/controllers'

router
  .group(() => {
    router
      .group(() => {
        router.post('signup', [controllers.NewAccount, 'store'])
        router.post('login', [controllers.AccessTokens, 'store'])
        router.get('verify', [controllers.AccessTokens, 'verify']).use(middleware.auth())
      })
      .prefix('auth')
      .as('auth')

    router
      .group(() => {
        router.get('profile', [controllers.Profile, 'show'])
        router.post('logout', [controllers.AccessTokens, 'destroy'])
      })
      .prefix('account')
      .as('profile')
      .use(middleware.auth())
  })
  .prefix('/api/v1')

router
  .group(() => {
    router.resource('questions', controllers.Questions).apiOnly()
    router.get('exam-authorings/author/:authorId', [controllers.ExamAuthorings, 'byAuthor'])
    router.resource('exam-authorings', controllers.ExamAuthorings).apiOnly()
    router.resource('exam-papers', controllers.ExamPapers).apiOnly()
    router.get('exam-authorings/questions/:id', [controllers.ExamAuthorings, 'showQuestion'])
  })
  .prefix('/api/v1')
  .use(middleware.verifyToken())
