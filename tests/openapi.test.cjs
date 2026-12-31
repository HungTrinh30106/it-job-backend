// Kiểm tra đặc tả OpenAPI

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { once } = require("node:events");
const express = require("express");
require("ts-node/register");
const docsRoute = require("../routes/docs.route").default;
const spec = require("../docs/openapi.json");

test("OpenAPI mô tả đủ phương thức và đường dẫn của các router", () => {
  const actual = [];
  for (const group of ["auth", "city", "company", "job", "search", "user"]) {
    const source = readFileSync(path.join(__dirname, "../routes", group + ".route.ts"), "utf8");
    for (const match of source.matchAll(/router\.(get|post|patch|delete|put)\(\s*"([^"]+)"/g)) {
      const route = ("/" + group + (match[2] === "/" ? "" : match[2]))
        .replace(/:([A-Za-z0-9_]+)/g, "{$1}");
      actual.push(match[1] + " " + route);
    }
  }
  const documented = Object.entries(spec.paths).flatMap(([route, methods]) =>
    Object.keys(methods).map((method) => method + " " + route)
  );
  assert.deepEqual(documented.sort(), actual.sort());
});

test("Tham chiếu và tham số đường dẫn trong OpenAPI hợp lệ", () => {
  assert.equal(spec.openapi, "3.0.3");
  function checkRefs(value) {
    if (!value || typeof value !== "object") return;
    if (value.$ref) {
      assert.ok(value.$ref.startsWith("#/"));
      const target = value.$ref.slice(2).split("/").reduce((obj, key) => obj?.[key], spec);
      assert.ok(target, value.$ref);
    }
    Object.values(value).forEach(checkRefs);
  }
  checkRefs(spec);
  for (const [route, methods] of Object.entries(spec.paths)) {
    for (const operation of Object.values(methods)) {
      assert.ok(operation.responses && Object.keys(operation.responses).length);
      for (const match of route.matchAll(/\{([^}]+)\}/g)) {
        assert.ok(operation.parameters?.some((p) =>
          p.in === "path" && p.name === match[1] && p.required === true
        ), route);
      }
    }
  }
});

test("Swagger UI và tài liệu JSON được phục vụ qua HTTP", async (t) => {
  const app = express();
  app.use("/api-docs", docsRoute);
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise((resolve, reject) => server.close((err) => err ? reject(err) : resolve())));
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port;
  const ui = await fetch(base + "/api-docs/");
  assert.equal(ui.status, 200);
  assert.match(await ui.text(), /Swagger UI/i);
  const json = await fetch(base + "/api-docs/openapi.json");
  assert.equal(json.status, 200);
  assert.deepEqual(await json.json(), spec);
  const asset = await fetch(base + "/api-docs/swagger-ui-bundle.js");
  assert.equal(asset.status, 200);
  await asset.body?.cancel();
});
