// Kiểm thử hạn và số lượng tuyển

require("ts-node/register");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { parseJobLimits, isDeadlineExpired } = require("../helpers/job-limits.helper");
const Jobs = require("../models/jobs.model").default;
const { applyPost } = require("../controllers/job.controller");
const { editJobPatch } = require("../controllers/company.controller");

test("Hạn được so sánh đúng tại thời điểm hết hạn", () => {
  const deadline = new Date("2026-12-30T17:00:00Z");
  assert.equal(isDeadlineExpired(deadline, new Date("2026-12-30T16:59:59Z")), false);
  assert.equal(isDeadlineExpired(deadline, deadline), true);
  assert.equal(isDeadlineExpired(null, deadline), false);
  assert.equal(isDeadlineExpired(undefined, deadline), false);
});

test("Đọc hạn có múi giờ và số lượng từ form", () => {
  const result = parseJobLimits({ applicationDeadline: "2026-12-31T00:00:00+07:00", openings: "5" });
  assert.equal(result.applicationDeadline.toISOString(), "2026-12-30T17:00:00.000Z");
  assert.equal(result.openings, 5);
  assert.deepEqual(parseJobLimits({}), {});
  assert.deepEqual(parseJobLimits({ applicationDeadline: "", openings: "" }), { applicationDeadline: null, openings: null });
});

test("Từ chối ngày sai và số lượng không nguyên dương", () => {
  for (const applicationDeadline of ["2026-02-30T10:00:00Z", "2026-01-01", "bad", "2026-01-01T25:00:00Z"]) {
    assert.throws(() => parseJobLimits({ applicationDeadline }));
  }
  for (const openings of [0, -1, 1.5, "abc", "1.5"]) assert.throws(() => parseJobLimits({ openings }));
});

test("Không lưu CV khi tin đã hết hạn", async (t) => {
  t.mock.method(Jobs, "findOne", async () => ({ applicationDeadline: new Date("2000-01-01T00:00:00Z") }));
  const res = { statusCode: 200, status(n) { this.statusCode = n; return this; }, json(body) { this.body = body; return this; } };
  await applyPost({ account: { id: "65def1234567890123456789" }, body: { jobId: "65abc1234567890123456789" }, file: { path: "cv.pdf" } }, res);
  assert.equal(res.statusCode, 400);
  assert.match(res.body.message, /hết hạn/);
});

test("Sửa một trường không xóa hạn và số lượng", async (t) => {
  t.mock.method(Jobs, "findOne", async () => ({ images: [] }));
  let update;
  t.mock.method(Jobs, "updateOne", async (_filter, value) => { update = value; });
  await editJobPatch({ params: { id: "job" }, account: { id: "company" }, body: { title: "Dev" } },
    { json() { return this; }, status() { return this; } });
  assert.deepEqual(update, { $set: { title: "Dev" } });
});
