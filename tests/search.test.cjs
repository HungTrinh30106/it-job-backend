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
  assert.deepEqual(calls.find, {});
  assert.deepEqual(calls.sort, { createdAt: "desc" });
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
  assert.deepEqual(calls.find, { technologies: "ReactJS" });
  assert.equal(calls.limit, 2);
  assert.equal(calls.skip, 2);
  assert.equal(result.pagination.currentPage, 2);
});
