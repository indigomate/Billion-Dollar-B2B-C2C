process.env.API_ONLY = process.env.API_ONLY || "true";
process.env.SERVE_STATIC = process.env.SERVE_STATIC || "false";
require("../dist/server.cjs");
