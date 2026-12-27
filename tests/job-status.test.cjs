require("ts-node/register");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { canChangeJobStatus, effectiveJobStatus, publicJobFilter } = require("../helpers/job-status.helper");
const { changeJobStatus, createJobPost, deleteJobDel } = require("../controllers/company.controller");
const { applyPost, detail } = require("../controllers/job.controller");
const Jobs = require("../models/jobs.model").default;
const id = "65abc1234567890123456789";
const response = () => ({
  statusCode: 200,
  status(code) { this.statusCode = code; return this; },
  json(body) { this.body = body; return this; },
});
const request = (status) => ({ params: { id }, account: { id: "company" }, body: { status } });

test("Luồng chuyển trạng thái và tin cũ", () => {
  assert.equal(effectiveJobStatus(undefined), "published");
  assert.equal(effectiveJobStatus("invalid"), undefined);
  for (const [a, b] of [["draft", "published"], ["published", "paused"], ["paused", "published"], ["published", "closed"]]) {
    assert.equal(canChangeJobStatus(a, b), true);
  }
  assert.equal(canChangeJobStatus("closed", "published"), false);
  assert.equal(canChangeJobStatus("draft", "paused"), false);
  assert.deepEqual(publicJobFilter(), { $or: [{ status: "published" }, { status: { $exists: false } }] });
});

test("Tin mới luôn là bản nháp", async (t) => {
  let saved;
  t.mock.method(Jobs.prototype, "save", async function () { saved = this; });
  await createJobPost({ account: { id: "company" }, body: { title: "Dev", status: "published" }, files: [] }, response());
  assert.equal(saved.status, "draft");
});

test("Đổi trạng thái theo chủ tin và trạng thái cũ", async (t) => {
  let filter, update;
  t.mock.method(Jobs, "findOne", async (value) => { filter = value; return { status: "draft" }; });
  t.mock.method(Jobs, "updateOne", async (...args) => { update = args; return { matchedCount: 1 }; });
  const res = response();
  await changeJobStatus(request("published"), res);
  assert.deepEqual(filter, { _id: id, companyId: "company" });
  assert.deepEqual(update, [{ _id: id, companyId: "company", status: "draft" }, { $set: { status: "published" } }]);
  assert.equal(res.body.code, "success");
});

test("Từ chối tin không thuộc công ty, trạng thái sai và cập nhật đồng thời", async (t) => {
  const find = t.mock.method(Jobs, "findOne", async () => null);
  t.mock.method(Jobs, "updateOne", async () => ({ matchedCount: 0 }));
  let res = response();
  await changeJobStatus(request("published"), res);
  assert.equal(res.statusCode, 404);
  find.mock.mockImplementation(async () => ({ status: "closed" }));
  res = response();
  await changeJobStatus(request("published"), res);
  assert.equal(res.statusCode, 400);
  await deleteJobDel(request(), res);
  assert.equal(res.statusCode, 400);
  find.mock.mockImplementation(async () => ({ status: "paused" }));
  res = response();
  await changeJobStatus(request("published"), res);
  assert.equal(res.statusCode, 409);
});

test("Chi tiết và ứng tuyển chỉ truy vấn tin công khai", async (t) => {
  let filter;
  t.mock.method(Jobs, "findOne", async (value) => { filter = value; return null; });
  await detail({ params: { id } }, response());
  assert.deepEqual(filter, { _id: id, ...publicJobFilter() });
  t.mock.method(Jobs, "exists", async (value) => { filter = value; return null; });
  const res = response();
  await applyPost({ body: { jobId: id }, file: { path: "cv.pdf" } }, res);
  assert.deepEqual(filter, { _id: id, ...publicJobFilter() });
  assert.equal(res.statusCode, 400);
});
