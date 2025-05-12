'use strict'
/** @typedef {import('@adonisjs/framework/src/Request')} Request */
/** @typedef {import('@adonisjs/framework/src/Response')} Response */
/** @typedef {import('@adonisjs/framework/src/View')} View */

class Admin {
  async handle({ auth, response }, next) {
    try {
      const user = await auth.getUser()
      
      if (!user) {
        return response.status(401).json({ error: 'Необходима авторизация' })
      }

      if (user.status !== 'admin') {
        return response.status(403).json({ error: 'Недостаточно прав' })
      }

      await next()
    } catch (error) {
      return response.status(401).json({ error: 'Необходима авторизация' })
    }
  }
}

module.exports = Admin
