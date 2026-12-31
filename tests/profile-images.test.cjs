// Kiểm thử cập nhật ảnh hồ sơ

require("ts-node/register");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const users = require("../controllers/user.controller");
const companies = require("../controllers/company.controller");
const User = require("../models/account-user.model").default;
const Company = require("../models/account-company.model").default;

for (const [name, controller, model, image] of [
  ["user", users, User, "avatar"],
  ["company", companies, Company, "logo"],
]) {
  test(name + " preserves the existing image when no file is provided", async (t) => {
    let update;
    t.mock.method(model, "updateOne", async (_filter, value) => { update = value; });
    const response = { json: () => {} };
    await controller.profilePatch({
      account: { id: "example" },
      body: { phone: "0123456789", [image]: "null" },
    }, response);
    const fields = update.$set || update;
    assert.equal(Object.hasOwn(fields, image), false);
    assert.equal(fields.phone, "0123456789");
  });

  test(name + " saves a newly uploaded image", async (t) => {
    let update;
    t.mock.method(model, "updateOne", async (_filter, value) => { update = value; });
    await controller.profilePatch({
      account: { id: "example" },
      body: { phone: "0123456789" },
      file: { path: "new-image.jpg" },
    }, { json: () => {} });
    assert.equal((update.$set || update)[image], "new-image.jpg");
  });
}
