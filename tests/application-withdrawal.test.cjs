// Kiểm thử quy tắc rút đơn

require("ts-node/register");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const CV = require("../models/cv.model");
const Jobs = require("../models/jobs.model");
const user = require("../controllers/user.controller");
const company = require("../controllers/company.controller");
const { isActiveApplicationStatus } = require("../helpers/application-status.helper");

const id = "65bbb1234567890123456789";
const userId = "65def1234567890123456789";
const companyId = "65aaa1234567890123456789";
const jobId = "65abc1234567890123456789";
const request = () => ({ params: { id }, account: { id: userId } });
const response = () => ({ statusCode: 200, status(n) { this.statusCode = n; return this; },
  json(body) { this.body = body; return this; } });

test("Rút đơn chờ xét bằng ID chủ đơn và giữ lịch sử", async (t) => {
  let filter, update, options;
  t.mock.method(CV, "findOne", () => ({ select: async () => ({ companyId, status: "initial" }) }));
  t.mock.method(CV, "findOneAndUpdate", async (f, u, o) => {
    filter = f; update = u; options = o; return { status: "withdrawn" };
  });
  const res = response();
  await user.withdrawApplication(request(), res);
  assert.deepEqual(filter, { _id: id, userId, status: { $in: ["initial", null] } });
  assert.equal(update.$set.status, "withdrawn");
  assert.equal(update.$set.isActive, false);
  assert.ok(update.$set.withdrawnAt instanceof Date);
  assert.equal(update.$push.statusHistory.fromStatus, "initial");
  assert.equal(update.$push.statusHistory.toStatus, "withdrawn");
  assert.equal(update.$push.statusHistory.actorId, userId);
  assert.equal(update.$push.notifications.recipientId, companyId);
  assert.equal(update.$push.notifications.type, "application_withdrawn");
  assert.deepEqual(options, { new: true });
  assert.equal(res.body.status, "withdrawn");
  assert.equal(isActiveApplicationStatus("withdrawn"), false);
});

test("Không rút đơn đã xử lý hoặc đơn của người khác", async (t) => {
  let owned = true, filter;
  t.mock.method(CV, "findOne", (f) => { filter = f; return { select: async () => owned ? { _id: id, status: "approved" } : null }; });
  const conflict = response();
  await user.withdrawApplication(request(), conflict);
  assert.equal(conflict.statusCode, 409);
  owned = false;
  const missing = response();
  await user.withdrawApplication(request(), missing);
  assert.equal(missing.statusCode, 404);
  assert.deepEqual(filter, { _id: id, userId });
  const invalid = response();
  await user.withdrawApplication({ ...request(), params: { id: "bad" } }, invalid);
  assert.equal(invalid.statusCode, 400);
});

test("Doanh nghiệp không thể đổi trạng thái đơn đã rút", async (t) => {
  t.mock.method(CV, "findById", async () => ({ _id: id, userId, jobId, companyId, status: "withdrawn" }));
  t.mock.method(Jobs, "findOne", async () => ({ id: jobId }));
  const update = t.mock.method(CV, "updateOne", async () => { throw Error("Không được cập nhật"); });
  const res = response();
  await company.changeStatusPatch({ params: { id }, account: { id: companyId }, body: { status: "approved" } }, res);
  assert.equal(res.statusCode, 409);
  assert.equal(update.mock.callCount(), 0);
});

test("Khi rút cùng lúc với HR, cập nhật của HR có điều kiện chống ghi đè", async (t) => {
  t.mock.method(CV, "findById", async () => ({ _id: id, jobId, companyId, status: "initial" }));
  t.mock.method(Jobs, "findOne", async () => ({ id: jobId }));
  let filter;
  t.mock.method(CV, "updateOne", async (f) => { filter = f; return { matchedCount: 0 }; });
  const res = response();
  await company.changeStatusPatch({ params: { id }, account: { id: companyId }, body: { status: "approved" } }, res);
  assert.deepEqual(filter, { _id: id, status: { $in: ["initial", null] } });
  assert.equal(res.statusCode, 409);
});

test("Đường xóa của doanh nghiệp không xóa lịch sử", async (t) => {
  const del = t.mock.method(CV, "deleteOne", async () => { throw Error("Không được xóa"); });
  const res = response();
  await company.cvDelete({ params: { id }, account: { id: companyId } }, res);
  assert.equal(res.statusCode, 405);
  assert.equal(del.mock.callCount(), 0);
});
