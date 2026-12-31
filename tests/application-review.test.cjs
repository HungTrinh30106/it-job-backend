// Kiểm thử các vòng xét tuyển và lịch sử đơn.
require("ts-node/register");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const policy = require("../helpers/application-status.helper");
const CV = require("../models/cv.model");
const Jobs = require("../models/jobs.model");
const index = require("../helpers/application-index.helper");
const { applyPost } = require("../controllers/job.controller");
const { changeStatusPatch } = require("../controllers/company.controller");

const id = "65bbb1234567890123456789";
const userId = "65def1234567890123456789";
const companyId = "65aaa1234567890123456789";
const jobId = "65abc1234567890123456789";
const response = () => ({
  statusCode: 200,
  status(n) { this.statusCode = n; return this; },
  json(body) { this.body = body; return this; },
});
const request = (status) => ({ params: { id }, account: { id: companyId }, body: { status } });

test("Chỉ chuyển từng vòng theo thứ tự, có thể từ chối và mở lại", () => {
  const expected = {
    initial: ["approved", "rejected"],
    approved: ["technical_interview", "rejected"],
    technical_interview: ["hr_interview", "rejected"],
    hr_interview: ["offer", "rejected"],
    offer: ["hired", "rejected"],
    hired: [],
    rejected: ["initial"],
    withdrawn: [],
  };
  for (const [current, next] of Object.entries(expected)) {
    assert.deepEqual(policy.getNextApplicationStatuses(current), next);
    for (const target of policy.applicationStatuses) {
      assert.equal(policy.canChangeApplicationStatus(current, target), next.includes(target));
    }
  }
  assert.deepEqual(policy.getNextApplicationStatuses("__proto__"), []);
  assert.equal(policy.canChangeApplicationStatus(null, "approved"), false);
  assert.equal(policy.isApplicationStatus({}), false);
  for (const status of policy.applicationStatuses) {
    assert.equal(policy.isActiveApplicationStatus(status), !["rejected", "withdrawn"].includes(status));
  }
});

test("Đơn mới ghi mốc nộp cùng thông báo", async (t) => {
  t.mock.method(Jobs, "findOne", async () => ({ id: jobId, companyId, title: "Developer" }));
  t.mock.method(index, "isApplicationIndexReadyForPair", async () => true);
  t.mock.method(CV, "findOne", () => ({ select: async () => null }));
  let saved;
  t.mock.method(CV.prototype, "save", async function () { saved = this; return this; });
  const res = response();
  await applyPost({
    account: { id: userId, fullName: "An", email: "an@example.com" },
    body: { jobId, phone: "0912345678" }, file: { path: "cv.pdf" },
  }, res);
  assert.equal(res.body.code, "success");
  assert.equal(saved.statusHistory.length, 1);
  assert.equal(saved.statusHistory[0].fromStatus, null);
  assert.equal(saved.statusHistory[0].toStatus, "initial");
  assert.equal(saved.statusHistory[0].actorId, userId);
  assert.equal(saved.statusHistory[0].actorRole, "user");
  assert.ok(saved.statusHistory[0].changedAt instanceof Date);
  assert.equal(saved.notifications[0].recipientId, companyId);
});

test("Chuyển vòng ghi trạng thái, lịch sử và thông báo cùng một cập nhật", async (t) => {
  t.mock.method(CV, "findById", async () => ({ _id: id, userId, jobId, companyId, status: "approved" }));
  t.mock.method(Jobs, "findOne", async () => ({ id: jobId, title: "Developer" }));
  t.mock.method(index, "isApplicationIndexReadyForPair", async () => true);
  let filter, update;
  t.mock.method(CV, "updateOne", async (f, u) => { filter = f; update = u; return { matchedCount: 1 }; });
  const res = response();
  await changeStatusPatch(request("technical_interview"), res);
  assert.equal(res.body.code, "success");
  assert.deepEqual(filter, { _id: id, status: "approved" });
  assert.deepEqual(update.$set, { status: "technical_interview", isActive: true });
  assert.equal(update.$push.statusHistory.fromStatus, "approved");
  assert.equal(update.$push.statusHistory.toStatus, "technical_interview");
  assert.equal(update.$push.statusHistory.actorId, companyId);
  assert.equal(update.$push.statusHistory.actorRole, "company");
  assert.equal(update.$push.notifications.recipientId, userId);
});

test("Chặn nhảy vòng, kết thúc và yêu cầu doanh nghiệp rút đơn", async (t) => {
  let current = "initial";
  t.mock.method(CV, "findById", async () => ({ _id: id, userId, jobId, companyId, status: current }));
  t.mock.method(Jobs, "findOne", async () => ({ id: jobId }));
  const update = t.mock.method(CV, "updateOne", async () => { throw Error("Không được cập nhật"); });
  for (const [from, to, code] of [
    ["initial", "hired", 409], ["hired", "rejected", 409],
    ["withdrawn", "initial", 409], ["initial", "withdrawn", 400],
  ]) {
    current = from;
    const res = response();
    await changeStatusPatch(request(to), res);
    assert.equal(res.statusCode, code);
  }
  assert.equal(update.mock.callCount(), 0);
});

test("Đơn cũ không được tự tạo lịch sử giả và yêu cầu lặp không ghi thêm", async (t) => {
  t.mock.method(CV, "findById", async () => ({ _id: id, userId, jobId, companyId, status: "approved" }));
  t.mock.method(Jobs, "findOne", async () => ({ id: jobId }));
  const update = t.mock.method(CV, "updateOne", async () => { throw Error("Không được cập nhật"); });
  const res = response();
  await changeStatusPatch(request("approved"), res);
  assert.equal(res.body.code, "success");
  assert.equal(update.mock.callCount(), 0);
  const cv = new CV({ status: "approved" });
  assert.deepEqual(cv.statusHistory.toObject(), []);
});
