// Vercel Function: GET /api/admin/config
// Thin wrapper. All request handling (origin policy, auth, rate limits, AI proxy,
// ML gateway) lives in server/src/app.ts and is compiled to server/dist during
// the build (see vercel.json). The same handler serves the local Node server.
const { handleRequest } = require("../../server/dist/server/src/app");

module.exports = (req, res) => handleRequest(req, res);
