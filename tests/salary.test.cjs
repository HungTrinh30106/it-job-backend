// Kiểm thử khoảng lương

require("ts-node/register");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const controller = require("../controllers/company.controller");
const validation = require("../validates/company.validate");
const Jobs = require("../models/jobs.model").default;
const { isValidSalaryRange } = require("../helpers/salary.helper");

function response() {
  return {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(value) { this.payload = value; return this; },
  };
}

test("salary ranges allow equal, decimal and unspecified bounds", () => {
  for (const [min, max] of [[0, 0], [0, 2000], [1000, 0], [1500, 1500], [1000.5, 2000.75]]) {
    assert.equal(isValidSalaryRange(min, max), true);
  }
});

test("salary ranges reject reversed, negative and nonfinite values", () => {
  for (const [min, max] of [[2000, 1000], [-1, 1000], [0, -1], [NaN, 1000], [1000, Infinity]]) {
    assert.equal(isValidSalaryRange(min, max), false);
  }
});

test("create validation rejects nonnumeric and negative salaries", () => {
  for (const salaryMin of ["abc", "-1"]) {
    let next = false;
    validation.createJobPost({ body: { title: "Developer", salaryMin } },
      response(), () => { next = true; });
    assert.equal(next, false);
  }
});

test("creating a job rejects reversed salary bounds", async () => {
  const res = response();
  await controller.createJobPost({
    account: { id: "company" },
    body: { title: "Developer", salaryMin: "2000", salaryMax: "1000" },
    files: [],
  }, res);
  assert.equal(res.statusCode, 400);
});

test("creating a job preserves decimal salary bounds", async (t) => {
  let saved;
  t.mock.method(Jobs.prototype, "save", async function () { saved = this; });
  await controller.createJobPost({
    account: { id: "company" },
    body: { title: "Developer", salaryMin: "1000.5", salaryMax: "2000.75" },
    files: [],
  }, response());
  assert.equal(saved.salaryMin, 1000.5);
  assert.equal(saved.salaryMax, 2000.75);
});

test("partial edit rejects a minimum above the stored maximum", async (t) => {
  t.mock.method(Jobs, "findOne", async () => ({ salaryMin: 1000, salaryMax: 2000, images: [] }));
  let saved = false;
  t.mock.method(Jobs, "updateOne", async () => { saved = true; });
  const res = response();
  await controller.editJobPatch({
    params: { id: "job" }, account: { id: "company" }, body: { salaryMin: "2500" },
  }, res);
  assert.equal(res.statusCode, 400);
  assert.equal(saved, false);
});

test("partial edit keeps decimal salary values", async (t) => {
  t.mock.method(Jobs, "findOne", async () => ({ salaryMin: 1000, salaryMax: 2000, images: [] }));
  let update;
  t.mock.method(Jobs, "updateOne", async (_filter, value) => { update = value; });
  await controller.editJobPatch({
    params: { id: "job" }, account: { id: "company" }, body: { salaryMin: "1500.5" },
  }, response());
  assert.equal(update.$set.salaryMin, 1500.5);
});
