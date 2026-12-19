// Loaded by mocha (--require, see .mocharc.json): `require("vscode")` returns the fake in unit tests.
import Module = require("module");
import { vscodeApi } from "./fakeVscode";

type Loader = (request: string, ...rest: unknown[]) => unknown;
const m = Module as unknown as { _load: Loader };
const load = m._load;
m._load = function (this: unknown, request: string, ...rest: unknown[]) {
  return request === "vscode" ? vscodeApi : load.call(this, request, ...rest);
};
