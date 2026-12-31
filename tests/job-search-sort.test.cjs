// Kiểm thử sắp xếp tìm việc

require("ts-node/register");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { parseJobSearchSort, getSalarySortPipeline } = require("../helpers/job-search-sort.helper");
const { search } = require("../controllers/search.controller");
const Jobs = require("../models/jobs.model").default;
const Companies = require("../models/account-company.model").default;
const Cities = require("../models/city-list.model").default;

test("chỉ chấp nhận cách sắp xếp được hỗ trợ", () => {
  assert.equal(parseJobSearchSort(undefined), "newest");
  assert.equal(parseJobSearchSort("newest"), "newest");
  assert.equal(parseJobSearchSort("salary_desc"), "salary_desc");
  for (const value of [null, "", "salary_asc", ["newest"], { $ne: "newest" }]) {
    assert.equal(parseJobSearchSort(value), undefined);
  }
});

test("tính lương để sắp xếp trước khi phân trang", () => {
  const filter = { position: "Junior" };
  assert.deepEqual(getSalarySortPipeline(filter, 2, 2), [
    { $match: filter },
    { $set: { salarySort: { $cond: [
      { $gt: [{ $ifNull: ["$salaryMax", 0] }, 0] },
      "$salaryMax", { $max: [0, { $ifNull: ["$salaryMin", 0] }] },
    ] } } },
    { $sort: { salarySort: -1, createdAt: -1, _id: -1 } },
    { $skip: 2 }, { $limit: 2 },
  ]);
});

test("tìm theo lương giữ bộ lọc và trả dữ liệu từ aggregation", async (t) => {
  let countFilter, pipeline, result;
  t.mock.method(Jobs, "countDocuments", async (filter) => { countFilter = filter; return 3; });
  t.mock.method(Jobs, "aggregate", async (stages) => {
    pipeline = stages;
    return [{ _id: "job", companyId: "company", title: "Developer", salaryMax: 3000 }];
  });
  t.mock.method(Companies, "findOne", async () => ({ companyName: "Example", city: "city" }));
  t.mock.method(Cities, "findOne", async () => ({ name: "Hà Nội" }));
  await search({ query: { sortBy: "salary_desc", position: "Junior", salaryMin: "1000", page: "2" } },
    { json(value) { result = value; } });
  assert.equal(result.code, "success");
  assert.equal(result.jobs[0].salaryMax, 3000);
  assert.deepEqual(pipeline[0], { $match: countFilter });
  assert.equal(countFilter.position, "Junior");
  assert.ok(countFilter.$and.length);
  assert.deepEqual(pipeline.slice(-2), [{ $skip: 2 }, { $limit: 2 }]);
  assert.equal(result.pagination.currentPage, 2);
});

test("từ chối sortBy không hợp lệ trước khi truy vấn", async (t) => {
  const count = t.mock.method(Jobs, "countDocuments", async () => 0);
  let status, result;
  await search({ query: { sortBy: "invalid" } }, {
    status(value) { status = value; return this; }, json(value) { result = value; },
  });
  assert.equal(status, 400);
  assert.equal(result.code, "error");
  assert.equal(count.mock.callCount(), 0);
});
