// Kiểm thử tìm kiếm việc làm

require("ts-node/register");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { search } = require("../controllers/search.controller");
const Jobs = require("../models/jobs.model").default;
const Companies = require("../models/account-company.model").default;
const Cities = require("../models/city-list.model").default;

function setup(t, jobs, total) {
  const calls = {};
  t.mock.method(Jobs, "countDocuments", async (find) => {
    calls.countFind = find;
    return total;
  });
  t.mock.method(Jobs, "find", (find) => {
    calls.find = find;
    return {
      limit(n) { calls.limit = n; return this; },
      skip(n) { calls.skip = n; return this; },
      sort(order) { calls.sort = order; return Promise.resolve(jobs); },
    };
  });
  t.mock.method(Companies, "findOne", async () => ({
    companyName: "Example", city: "city", logo: "logo.jpg",
  }));
  t.mock.method(Cities, "findOne", async () => ({ name: "Hà Nội" }));
  return calls;
}

async function request(query) {
  let result;
  await search({ query }, { json(value) { result = value; } });
  return result;
}

test("search without query returns the first page of jobs", async (t) => {
  const calls = setup(t, [{ _id: "job", companyId: "company", title: "Developer" }], 3);
  const result = await request({});
  assert.deepEqual(calls.find, { $or: [{ status: "published" }, { status: { $exists: false } }] });
  assert.deepEqual(calls.sort, { createdAt: -1, _id: -1 });
  assert.equal(result.jobs[0].title, "Developer");
  assert.deepEqual(result.pagination, { totalPage: 2, totalRecord: 3, currentPage: 1, skip: 0 });
});

test("empty database returns an empty list with pagination", async (t) => {
  setup(t, [], 0);
  const result = await request({});
  assert.deepEqual(result.jobs, []);
  assert.deepEqual(result.pagination, { totalPage: 0, totalRecord: 0, currentPage: 1, skip: 0 });
});

test("technology filter and page still work", async (t) => {
  const calls = setup(t, [], 5);
  const result = await request({ language: "ReactJS", page: "2" });
  assert.deepEqual(calls.find, {
    $or: [{ status: "published" }, { status: { $exists: false } }],
    technologies: "ReactJS",
  });
  assert.equal(calls.limit, 2);
  assert.equal(calls.skip, 2);
  assert.equal(result.pagination.currentPage, 2);
});

function setupCompanyFilters(t) {
  const companies = [
    { id: "abc", _id: "abc", companyName: "ABC", city: "hanoi" },
    { id: "xyz", _id: "xyz", companyName: "XYZ", city: "danang" },
  ];
  const cities = [
    { id: "hanoi", name: "Hà Nội" },
    { id: "danang", name: "Đà Nẵng" },
  ];
  let jobFilter;
  t.mock.method(Cities, "findOne", async (filter) =>
    cities.find((city) => city.name === filter.name) ?? null);
  t.mock.method(Companies, "findOne", async (filter) =>
    companies.find((company) => company.companyName === filter.companyName) ?? null);
  t.mock.method(Companies, "find", async (filter) =>
    companies.filter((company) =>
      (!filter.city || company.city === filter.city) &&
      (!filter.companyName || company.companyName === filter.companyName)));
  t.mock.method(Jobs, "countDocuments", async (filter) => {
    jobFilter = filter;
    return 0;
  });
  t.mock.method(Jobs, "find", () => ({
    limit() { return this; }, skip() { return this; },
    async sort() { return []; },
  }));
  return () => jobFilter;
}

test("company and city filters must match the same company", async (t) => {
  const filter = setupCompanyFilters(t);
  await request({ city: "Đà Nẵng", company: "ABC" });
  assert.deepEqual(filter().companyId, { $in: [] });
  await request({ city: "Hà Nội", company: "ABC" });
  assert.deepEqual(filter().companyId, { $in: ["abc"] });
});

test("unknown city or company returns no matching company IDs", async (t) => {
  const filter = setupCompanyFilters(t);
  await request({ city: "Không tồn tại" });
  assert.deepEqual(filter().companyId, { $in: [] });
  await request({ company: "Không tồn tại" });
  assert.deepEqual(filter().companyId, { $in: [] });
});

test("city-only and company-only filters still work", async (t) => {
  const filter = setupCompanyFilters(t);
  await request({ city: "Đà Nẵng" });
  assert.deepEqual(filter().companyId, { $in: ["xyz"] });
  await request({ company: "ABC" });
  assert.deepEqual(filter().companyId, { $in: ["abc"] });
});

test("search honors a requested page size and clamps pages beyond the last page", async (t) => {
  const calls = setup(t, [], 12);
  const result = await request({ limitItem: "5", page: "999" });
  assert.equal(calls.limit, 5);
  assert.equal(calls.skip, 10);
  assert.deepEqual(result.pagination, {
    totalPage: 3, totalRecord: 12, currentPage: 3, skip: 10,
  });
});

test("search falls back for malformed page and limits oversized requests", async (t) => {
  const calls = setup(t, [], 120);
  const result = await request({ limitItem: "999", page: "2abc" });
  assert.equal(calls.limit, 50);
  assert.equal(calls.skip, 0);
  assert.equal(result.pagination.currentPage, 1);
});
