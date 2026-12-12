/** Shared JWT settings for auth.controller and auth.middleware */
const JWT_SECRET = process.env.JWT_SECRET || "your_secret_key";

/** jsonwebtoken expiresIn, e.g. "7d", "24h", "30m" */
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "7d";

module.exports = {
  JWT_SECRET,
  JWT_EXPIRES_IN,
};