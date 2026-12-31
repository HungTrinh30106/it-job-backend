// Kiểm thử bộ lọc tìm việc

require("ts-node/register");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  parseJobSearchFilters,
  getJobSearchConditions,
} = require("../helpers/job-search-filter.helper");
const { search } = require("../controllers/search.controller");
const Jobs = require("../models/jobs.model").default;

test("optional filters parse and validate query values", () => {
  assert.deepEqual(parseJobSearchFilters({}), { valid: true, filters: {} });
  assert.deepEqual(parseJobSearchFilters({ salaryMin: "1000", salaryMax: "2000.5", postedWithin: "7" }),
    { valid: true, filters: { salaryMin: 1000, salaryMax: 2000.5, postedWithin: 7 } });
  for (const query of [
    { salaryMin: "-1" }, { salaryMin: "0" }, { salaryMax: "Infinity" },
    { salaryMin: "abc" }, { salaryMin: ["1000", "2000"] },
    { salaryMin: "2000", salaryMax: "1000" }, { postedWithin: "14" },
    { postedWithin: ["7"] }, { salaryMin: "" },
  ]) assert.equal(parseJobSearchFilters(query).valid, false, JSON.stringify(query));
});

test("salary overlap and rolling date conditions are combined", () => {
  const now = new Date("2026-12-24T12:00:00Z");
  assert.deepEqual(getJobSearchConditions({}, now), []);
  assert.deepEqual(getJobSearchConditions({ salaryMin: 1000, salaryMax: 2000, postedWithin: 7 }, now), [
    { $or: [{ salaryMin: { $gt: 0 } }, { salaryMax: { $gt: 0 } }] },
    { $or: [{ salaryMax: { $gte: 1000 } }, { salaryMax: 0 }, { salaryMax: null }] },
    { $or: [{ salaryMin: { $lte: 2000 } }, { salaryMin: 0 }, { salaryMin: null }] },
    { createdAt: { $gte: new Date("2026-12-17T12:00:00Z") } },
  ]);
  assert.equal(getJobSearchConditions({ salaryMin: 1000 }, now).length, 2);
  assert.equal(getJobSearchConditions({ salaryMax: 2000 }, now).length, 2);
});

test("search keeps existing filters and publication status with new filters", async (t) => {
  let filter;
  t.mock.method(Jobs, "countDocuments", async (value) => { filter = value; return 0; });
  t.mock.method(Jobs, "find", () => ({
    limit() { return this; }, skip() { return this; }, async sort() { return []; },
  }));
  let result;
  await search({ query: { position: "Junior", salaryMin: "1000", postedWithin: "7" } },
    { json(value) { result = value; } });
  assert.equal(result.code, "success");
  assert.deepEqual(filter.$or, [{ status: "published" }, { status: { $exists: false } }]);
  assert.equal(filter.position, "Junior");
  assert.equal(filter.$and.length, 3);
});

test("search rejects invalid filters with HTTP 400 before querying", async (t) => {
  const count = t.mock.method(Jobs, "countDocuments", async () => 0);
  let status, result;
  const response = { status(value) { status = value; return this; }, json(value) { result = value; } };
  await search({ query: { salaryMin: "2000", salaryMax: "1000" } }, response);
  assert.equal(status, 400);
  assert.equal(result.code, "error");
  assert.equal(count.mock.callCount(), 0);
});
