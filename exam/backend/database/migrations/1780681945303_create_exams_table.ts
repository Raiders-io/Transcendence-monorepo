import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'exams'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary()
      table.string('title')
      table.text('description').nullable()
      table.json('tags').nullable()
      table.uuid('lesson_related_id').nullable()
      table.uuid('user_id').unsigned()
      table.json('questions').nullable()
      table.timestamp('created_at')
      table.timestamp('updated_at')

      // Foreign key constraint
      // table.foreign('user_id').references('id').inTable('users').onDelete('CASCADE')
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
