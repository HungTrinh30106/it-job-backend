// Kiểm thử luồng nộp đơn

require("ts-node/register");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const express = require("express");
const cookieParser = require("cookie-parser");
const Jobs = require("../models/jobs.model").default;
const CV = require("../models/cv.model").default;
const { applyPost } = require("../controllers/job.controller");
const company = require("../controllers/company.controller");
const user = require("../controllers/user.controller");
const validate = require("../validates/job.validate");
const { getUserApplicationFilter, getCompanyApplicationFilter } = require("../helpers/application-owner.helper");
const jobRoute = require("../routes/job.route").default;
const applicationIndex = require("../helpers/application-index.helper");

const jobId = "65abc1234567890123456789";
const userId = "65def1234567890123456789";
const companyId = "65aaa1234567890123456789";

function response() {
  return { statusCode: 200, status(n) { this.statusCode = n; return this; },
    json(body) { this.body = body; return this; } };
}

test("Nộp đơn lấy danh tính và doanh nghiệp từ máy chủ", async (t) => {
  t.mock.method(applicationIndex, "isApplicationIndexReadyForPair", async () => true);
  t.mock.method(CV, "findOne", () => ({ select: async () => null }));
  t.mock.method(Jobs, "findOne", async () => ({ id: jobId, companyId, applicationDeadline: null }));
  let saved;
  t.mock.method(CV.prototype, "save", async function () { saved = this; return this; });
  const res = response();
  await applyPost({ account: { id: userId, fullName: "Nguyễn An", email: "an@example.com" },
    body: { jobId, phone: "0912345678", userId: "fake", companyId: "fake", fullName: "Giả", email: "fake@example.com" },
    file: { path: "https://example.com/cv.pdf" } }, res);
  assert.equal(res.body.code, "success");
  assert.equal(saved.userId, userId);
  assert.equal(saved.companyId, companyId);
  assert.equal(saved.jobId, jobId);
  assert.equal(saved.fullName, "Nguyễn An");
  assert.equal(saved.email, "an@example.com");
  assert.equal(saved.phone, "0912345678");
  assert.equal(saved.fileCV, "https://example.com/cv.pdf");
  assert.equal(saved.status, "initial");
  assert.equal(saved.isActive, true);
  assert.equal(saved.notifications[0].recipientId, companyId);
  assert.equal(saved.notifications[0].recipientRole, "company");
  assert.equal(saved.notifications[0].type, "application_received");
});

test("Từ chối khi chưa đăng nhập hoặc không có file", async (t) => {
  const anonymous = response();
  await applyPost({ body: { jobId } }, anonymous);
  assert.equal(anonymous.statusCode, 401);
  t.mock.method(Jobs, "findOne", async () => ({ id: jobId, companyId }));
  const noFile = response();
  await applyPost({ account: { id: userId }, body: { jobId } }, noFile);
  assert.equal(noFile.body.code, "error");
});

test("Kiểm tra ID và số điện thoại của đơn", () => {
  for (const body of [{ jobId: "bad", phone: "0912345678" }, { jobId, phone: "123" }]) {
    const res = response();
    let next = false;
    validate.applyPost({ body }, res, () => { next = true; });
    assert.equal(next, false);
    assert.equal(res.statusCode, 400);
  }
  let next = false;
  validate.applyPost({ body: { jobId, phone: "0912345678" } }, response(), () => { next = true; });
  assert.equal(next, true);
});

test("Bộ lọc ưu tiên ID, chỉ dùng cách cũ khi đơn thiếu ID", () => {
  assert.deepEqual(getUserApplicationFilter(userId, "an@example.com"), {
    $or: [{ userId }, { userId: { $exists: false }, email: "an@example.com" }],
  });
  assert.deepEqual(getCompanyApplicationFilter(companyId, [jobId]), {
    $or: [{ companyId }, { companyId: { $exists: false }, jobId: { $in: [jobId] } }],
  });
  assert.ok(CV.schema.path("userId").options.index);
  assert.ok(CV.schema.path("companyId").options.index);
});

test("Doanh nghiệp khác không được xem, xóa hoặc đổi trạng thái đơn", async (t) => {
  t.mock.method(CV, "findOne", async () => ({ companyId: "other" }));
  t.mock.method(CV, "findById", async () => ({ companyId: "other" }));
  for (const handler of [company.cvDetail, company.cvDelete, company.changeStatusPatch]) {
    const res = response();
    await handler({ params: { id: jobId }, account: { id: companyId }, body: { status: "approved" } }, res);
    assert.equal(res.body.code, "error");
  }
});

test("Rút đơn của ứng viên luôn kèm ID sở hữu và trạng thái chờ", async (t) => {
  let filter;
  t.mock.method(CV, "findOne", () => ({ select: async () => ({ companyId, status: "initial" }) }));
  t.mock.method(CV, "findOneAndUpdate", async (value) => { filter = value; return { status: "withdrawn" }; });
  const res = response();
  await user.withdrawApplication({ params: { id: jobId }, account: { id: userId, email: "an@example.com" } }, res);
  assert.deepEqual(filter, { _id: jobId, userId, status: { $in: ["initial", null] } });
  assert.equal(res.body.status, "withdrawn");
});

test("Route yêu cầu đăng nhập trước khi tải file lên", async (t) => {
  const app = express();
  app.use(cookieParser());
  app.use("/job", jobRoute);
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
  await once(server, "listening");
  const form = new FormData();
  form.append("fileCV", new Blob(["test"], { type: "application/pdf" }), "cv.pdf");
  const res = await fetch(`http://127.0.0.1:${server.address().port}/job/apply`, { method: "POST", body: form });
  const body = await res.json();
  assert.equal(body.code, "error");
  assert.match(body.message, /token/);
});
