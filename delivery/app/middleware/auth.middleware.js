const jwt = require("jsonwebtoken");
const { JWT_SECRET } = require("../constants/jwt");

function extractBearerToken(req) {
  const header = req.headers.authorization || req.headers.Authorization;
  if (!header) return null;
  const value = String(header).trim();
  if (/^Bearer\s+/i.test(value)) {
    return value.replace(/^Bearer\s+/i, "").trim();
  }
  return value;
}

function authenticate(req, res, next) {
  const token = extractBearerToken(req);
  if (!token) {
    return res.status(401).json({ success: false, message: "Token is missing!" });
  }

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) {
      return res.status(401).json({ success: false, message: "Token is invalid!" });
    }
    req.user = decoded;
    next();
  });
}

module.exports = { authenticate, extractBearerToken };