// GuinalzID/ServiceProvider · MPL-2.0 · RCF.md · FT-002
const { execFileSync } = require("node:child_process");
const { readFileSync } = require("node:fs");
const { resolve, join } = require("node:path");
const root = resolve(__dirname, "../..");
const pkg = require("../../package.json");
const { productPlan } = require("../core/runtime/scripts/release-trigger-policy");
const arquivos = [
  { name: "guinalzid.mjs", source: "dist/publico/guinalzid.mjs" },
  { name: "guinalzid-identidade.mjs", source: "dist/publico/guinalzid-identidade.mjs" },
  { name: "LICENSE", source: "LICENSE" },
  { name: "sdk.json", source: "config/sdk.json" }
];
const { deepStrictEqual, strictEqual } = require("node:assert");

function conferir({ version }) {
  strictEqual(version, pkg.version);
  strictEqual(pkg.license, "MPL-2.0");
  deepStrictEqual(pkg.agentsGovernance.release, { assembly: true, assets: arquivos });
}

function construir() {
  execFileSync(process.execPath, ["build.mjs", "--publico"], { cwd: root, windowsHide: true });
}

exports.prepare = ({ payload }) => {
  conferir(payload);
  execFileSync(process.execPath, ["--test", "test/franquia.test.mjs", "test/publico.test.mjs"],
    { cwd: root, windowsHide: true });
};
exports.assemble = ({ payload }) => {
  conferir(payload);
  construir();
};
exports.verify = exports.published = ({ payload }) => {
  conferir(payload);
  const plan = productPlan(root, payload.version, pkg.agentsGovernance.release);
  if (!plan.metadata) throw Error("Entrega ainda não montada");
  construir();
  for (const { name, source } of arquivos) {
    if (!readFileSync(join(root, source)).equals(readFileSync(join(root, plan.directory, name))))
      throw Error("Entrega divergente " + name);
  }
  return { ok: true, version: payload.version };
};
