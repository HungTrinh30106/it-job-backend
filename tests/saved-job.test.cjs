require("ts-node/register");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const controller = require("../controllers/saved-job.controller");
const Jobs = require("../models/jobs.model").default;
const SavedJob = require("../models/saved-job.model").default;

const jobId = "65abc1234567890123456789";
const userId = "65def1234567890123456789";
async function request(handler, id = jobId, user = userId) {
  const result = { status: 200 };
  const res = {
    status(n) { result.status = n; return this; },
    json(body) { result.body = body; return this; },
  };
  await handler({ params: { id }, account: { id: user }, query: {} }, res);
  return result;
}

test("Từ chối ID sai và công việc không tồn tại", async (t) => {
  t.mock.method(Jobs, "exists", async () => null);
  const invalid = await request(controller.saveJob, "bad");
  assert.equal(invalid.status, 400);
  const missing = await request(controller.saveJob);
  assert.equal(missing.status, 404);
});

test("Lưu nhiều lần dùng cùng cặp ID và upsert", async (t) => {
  t.mock.method(Jobs, "exists", async () => ({ _id: jobId }));
  t.mock.method(SavedJob, "init", async () => SavedJob);
  const calls = [];
  t.mock.method(SavedJob, "updateOne", async (...args) => { calls.push(args); });
  assert.equal((await request(controller.saveJob)).body.code, "success");
  assert.equal((await request(controller.saveJob)).body.code, "success");
  assert.deepEqual(calls[0], [
    { userId, jobId }, { $setOnInsert: { userId, jobId } }, { upsert: true },
  ]);
  assert.deepEqual(calls[1], calls[0]);
  assert.ok(SavedJob.schema.indexes().some(([keys, options]) =>
    keys.userId === 1 && keys.jobId === 1 && options.unique === true));
});

test("Xử lý trùng khóa khi hai request đến đồng thời", async (t) => {
  t.mock.method(Jobs, "exists", async () => ({ _id: jobId }));
  t.mock.method(SavedJob, "init", async () => SavedJob);
  t.mock.method(SavedJob, "updateOne", async () => { throw { code: 11000 }; });
  assert.equal((await request(controller.saveJob)).body.code, "success");
});

test("Bỏ lưu và kiểm tra trạng thái luôn giới hạn theo ứng viên", async (t) => {
  let filter;
  t.mock.method(SavedJob, "deleteOne", async (value) => { filter = value; });
  await request(controller.removeSavedJob);
  assert.deepEqual(filter, { userId, jobId });
  t.mock.method(SavedJob, "exists", async (value) => { filter = value; return null; });
  const status = await request(controller.savedJobStatus);
  assert.deepEqual(filter, { userId, jobId });
  assert.equal(status.body.saved, false);
});

test("Danh sách phân trang và bỏ qua tin đã bị xóa", async (t) => {
  let filter;
  t.mock.method(SavedJob, "countDocuments", async () => 2);
  t.mock.method(SavedJob, "find", (value) => {
    filter = value;
    return {
      sort() { return this; }, skip() { return this; }, limit() { return this; },
      populate() { return this; },
      async lean() { return [{ jobId: { _id: jobId } }, { jobId: null }]; },
    };
  });
  const result = await request(controller.savedJobList);
  assert.deepEqual(filter, { userId });
  assert.equal(result.body.jobs.length, 1);
  assert.equal(result.body.pagination.totalRecord, 2);
});
