// Lets command-line scripts use server-only modules (lib/lyrics/provider etc.): `node --require
// ./scripts/lib/server-only.cjs`. The "server-only" guard keeps code out of browser bundles; a
// script run with node is a server too, so the guard resolves to an empty module here.
const Module = require("node:module");
const path = require("node:path");
const empty = path.join(__dirname, "empty.cjs");
const resolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  return request === "server-only" ? empty : resolve.call(this, request, ...rest);
};
