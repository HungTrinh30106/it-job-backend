// Kiểm thử lưu việc làm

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

test("Danh sách chỉ đếm và phân trang tin còn xuất bản của đúng ứng viên", async (t) => {
  const pipelines = [];
  t.mock.method(SavedJob, "aggregate", async (pipeline) => {
    pipelines.push(pipeline);
    return pipelines.length === 1 ? [{ total: 1 }] : [{ jobId: { _id: jobId } }];
  });
  const result = await request(controller.savedJobList);
  assert.equal(pipelines[0][0].$match.userId.toString(), userId);
  assert.deepEqual(pipelines[0][1].$lookup.pipeline[1], {
    $match: { $or: [{ status: "published" }, { status: { $exists: false } }] },
  });
  assert.deepEqual(pipelines[0][2], { $unwind: "$job" });
  assert.deepEqual(pipelines[0][3], { $count: "total" });
  assert.deepEqual(pipelines[1][0], pipelines[0][0]);
  assert.deepEqual(pipelines[1][1], { $sort: { createdAt: -1, _id: -1 } });
  assert.deepEqual(pipelines[1].slice(2, 4), pipelines[0].slice(1, 3));
  assert.deepEqual(pipelines[1].slice(4, 6), [{ $skip: 0 }, { $limit: 10 }]);
  assert.equal(result.body.jobs.length, 1);
  assert.equal(result.body.pagination.totalRecord, 1);
});

test("Danh sách rỗng và trang vượt giới hạn vẫn có phân trang hợp lệ", async (t) => {
  const pipelines = [];
  t.mock.method(SavedJob, "aggregate", async (pipeline) => { pipelines.push(pipeline); return []; });
  const res = { json(body) { this.body = body; return this; } };
  await controller.savedJobList({ account: { id: userId }, query: { page: "99" } }, res);
  assert.equal(res.body.pagination.totalRecord, 0);
  assert.equal(res.body.pagination.currentPage, 1);
  assert.deepEqual(pipelines[1].find((stage) => "$skip" in stage), { $skip: 0 });
});
