// Kiểm thử chống trùng đơn ứng tuyển

require("ts-node/register");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const CV = require("../models/cv.model").default;
const Jobs = require("../models/jobs.model").default;
const index = require("../helpers/application-index.helper");
const policy = require("../helpers/application-status.helper");
const { applyPost, applicationStatus } = require("../controllers/job.controller");
const { changeStatusPatch } = require("../controllers/company.controller");
const { prepare } = require("../scripts/prepare-application-index.cjs");

const userId = "65def1234567890123456789";
const jobId = "65abc1234567890123456789";
const companyId = "65aaa1234567890123456789";
const applicationId = "65bbb1234567890123456789";
const response = () => ({ statusCode: 200, status(n) { this.statusCode = n; return this; },
  json(body) { this.body = body; return this; } });
const request = () => ({ account: { id: userId, fullName: "An", email: "an@example.com" },
  body: { jobId, phone: "0912345678" }, file: { path: "cv.pdf" } });

test("Chỉ mục duy nhất chỉ áp dụng cho đơn đang hiệu lực có đủ ID", () => {
  const found = CV.schema.indexes().find(([, options]) => options.name === policy.applicationIndexName);
  assert.deepEqual(found[0], { userId: 1, jobId: 1 });
  assert.equal(found[1].unique, true);
  assert.deepEqual(found[1].partialFilterExpression, policy.applicationIndexFilter);
  assert.equal(policy.isActiveApplicationStatus("initial"), true);
  assert.equal(policy.isActiveApplicationStatus("approved"), true);
  assert.equal(policy.isActiveApplicationStatus("rejected"), false);
});

test("Không nhận đơn khi chưa có chỉ mục", async (t) => {
  t.mock.method(Jobs, "findOne", async () => ({ id: jobId, companyId }));
  t.mock.method(index, "isApplicationIndexReadyForPair", async () => false);
  const res = response();
  await applyPost(request(), res);
  assert.equal(res.statusCode, 503);
});

test("Trả đơn hiện có cho đúng ứng viên khi kiểm tra và khi nộp trùng", async (t) => {
  t.mock.method(index, "isApplicationIndexReadyForPair", async () => true);
  t.mock.method(Jobs, "findOne", async () => ({ id: jobId, companyId }));
  let filter;
  t.mock.method(CV, "findOne", (f) => { filter = f; return { select: async () => ({ id: applicationId }) }; });
  const status = response();
  await applicationStatus({ account: { id: userId }, params: { id: jobId } }, status);
  assert.deepEqual(filter, { userId, jobId, isActive: true });
  assert.equal(status.body.applicationId, applicationId);
  const res = response();
  await applyPost(request(), res);
  assert.equal(res.statusCode, 409);
  assert.equal(res.body.applicationId, applicationId);
});

test("Hai yêu cầu đồng thời bị chặn bằng lỗi khóa trùng của MongoDB", async (t) => {
  t.mock.method(index, "isApplicationIndexReadyForPair", async () => true);
  t.mock.method(Jobs, "findOne", async () => ({ id: jobId, companyId }));
  let calls = 0;
  t.mock.method(CV, "findOne", () => ({ select: async () => ++calls === 1 ? null : { id: applicationId } }));
  t.mock.method(CV.prototype, "save", async () => { throw { code: 11000, keyPattern: { userId: 1, jobId: 1 } }; });
  const res = response();
  await applyPost(request(), res);
  assert.equal(res.statusCode, 409);
  assert.equal(res.body.applicationId, applicationId);
  assert.equal(policy.isApplicationDuplicateError({ code: 11000, keyPattern: { _id: 1 } }), false);
});

test("Từ chối giải phóng đơn, mở lại không được tạo trùng", async (t) => {
  let currentStatus = "initial";
  t.mock.method(CV, "findById", async () => ({ _id: applicationId, userId, jobId, companyId, status: currentStatus }));
  t.mock.method(Jobs, "findOne", async () => ({ id: jobId }));
  t.mock.method(index, "isApplicationIndexReadyForPair", async () => true);
  const updates = [];
  t.mock.method(CV, "updateOne", async (_filter, update) => {
    updates.push(update);
    if (update.$set.isActive) throw { code: 11000, keyPattern: { userId  : 1, jobId: 1 } };
    currentStatus = update.$set.status;
    return { matchedCount: 1 };
  });
  const req = { account: { id: companyId }, params: { id: applicationId }, body: { status: "rejected" } };
  const rejected = response();
  await changeStatusPatch(req, rejected);
  assert.deepEqual(updates[0].$set, { status: "rejected", isActive: false });
  assert.equal(updates[0].$push.notifications.recipientId, userId);
  req.body.status = "initial";
  const reopened = response();
  await changeStatusPatch(req, reopened);
  assert.equal(reopened.statusCode, 409);
});

test("Chuẩn bị dữ liệu dừng khi có đơn trùng và không xóa dữ liệu", async () => {
  const collection = {
    countDocuments: async () => 0,
    aggregate: () => ({ toArray: async () => [{ _id: { userId, jobId }, count: 2 }] }),
    updateMany: async () => { throw new Error("Không được sửa"); },
    createIndex: async () => { throw new Error("Không được tạo chỉ mục"); },
  };
  const report = await prepare(collection, true);
  assert.equal(report.blocked, true);
  assert.equal(report.applied, false);
});

test("Kiểm tra mặc định chỉ đọc, chế độ áp dụng thêm cờ trước khi tạo chỉ mục", async () => {
  const calls = [];
  const collection = {
    countDocuments: async () => 0,
    aggregate: () => ({ toArray: async () => [] }),
    updateMany: async (_filter, pipeline) => { calls.push(["update", pipeline]); return { modifiedCount: 2 }; },
    createIndex: async (keys, options) => { calls.push(["index", keys, options]); },
  };
  assert.equal((await prepare(collection)).applied, false);
  assert.equal(calls.length, 0);
  assert.equal((await prepare(collection, true)).applied, true);
  assert.equal(calls[0][0], "update");
  assert.equal(calls[1][2].unique, true);
});
