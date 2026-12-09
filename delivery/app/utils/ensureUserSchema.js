async function ensureUserSchema(sequelize) {
  await sequelize.query(`
    ALTER TABLE users
    ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;
  `);
  await sequelize.query(`
    ALTER TABLE users
    ADD COLUMN IF NOT EXISTS fcm_token TEXT;
  `);
  await sequelize.query(`
    CREATE TABLE IF NOT EXISTS push_notifications (
      id SERIAL PRIMARY KEY,
      user_id INTEGER,
      title TEXT,
      body TEXT,
      type VARCHAR(64),
      data TEXT,
      is_read BOOLEAN NOT NULL DEFAULT false,
      "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
    );
  `);
}

module.exports = { ensureUserSchema };
