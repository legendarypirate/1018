async function ensureUserSchema(sequelize) {
  await sequelize.query(`
    ALTER TABLE users
    ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;
  `);
  await sequelize.query(`
    ALTER TABLE users
    ADD COLUMN IF NOT EXISTS fcm_token TEXT;
  `);
}

module.exports = { ensureUserSchema };
