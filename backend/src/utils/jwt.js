const jwt = require("jsonwebtoken");

function createAccessToken(user) {
  return jwt.sign(
    { id: user.id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: "1d" }
  );
}

module.exports = { createAccessToken };