// Kiểm thử thư ứng tuyển

require("ts-node/register");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const CV = require("../models/cv.model").default;
const Jobs = require("../models/jobs.model").default;
const AccountUser = require("../models/account-user.model").default;
const AccountCompany = require("../models/account-company.model").default;
const applicationIndex = require("../helpers/application-index.helper");
const validate = require("../validates/job.validate");
const { applyPost } = require("../controllers/job.controller");
const user = require("../controllers/user.controller");
const company = require("../controllers/company.controller");

const jobId = "65abc1234567890123456789";
const userId = "65def1234567890123456789";
const companyId = "65aaa1234567890123456789";
const id = "65bbb1234567890123456789";
const response = () => ({ statusCode: 200, status(n) { this.statusCode = n; return this; },
  json(body) { this.body = body; return this; } });

test("Thư tùy chọn được cắt khoảng trắng và giữ xuống dòng", () => {
  for (const [input, expected] of [[undefined, undefined], ["", ""], ["   ", ""], ["  Xin chào\nTôi phù hợp  ", "Xin chào\nTôi phù hợp"]]) {
    const req = { body: { jobId, phone: "0912345678", coverLetter: input } };
    let next = false;
    validate.applyPost(req, response(), () => { next = true; });
    assert.equal(next, true);
    assert.equal(req.body.coverLetter, expected);
  }
});

test("Giới hạn 2.000 ký tự và từ chối dữ liệu không phải văn bản", () => {
  for (const input of ["x".repeat(2001), ["abc"], { text: "abc" }, null]) {
    const res = response();
    let next = false;
    validate.applyPost({ body: { jobId, phone: "0912345678", coverLetter: input } }, res, () => { next = true; });
    assert.equal(next, false);
    assert.equal(res.statusCode, 400);
  }
  let next = false;
  validate.applyPost({ body: { jobId, phone: "0912345678", coverLetter: "x".repeat(2000) } }, response(), () => { next = true; });
  assert.equal(next, true);
  assert.ok(new CV({ coverLetter: "x".repeat(2001) }).validateSync().errors.coverLetter);
});

test("Lưu thư đã nhập cùng đơn ứng tuyển", async (t) => {
  t.mock.method(applicationIndex, "isApplicationIndexReadyForPair", async () => true);
  t.mock.method(CV, "findOne", () => ({ select: async () => null }));
  t.mock.method(Jobs, "findOne", async () => ({ id: jobId, companyId }));
  let saved;
  t.mock.method(CV.prototype, "save", async function () { saved = this; return this; });
  const res = response();
  await applyPost({ account: { id: userId, fullName: "An", email: "an@example.com" },
    body: { jobId, phone: "0912345678", coverLetter: "  Tôi có kinh nghiệm React.  " },
    file: { path: "cv.pdf" } }, res);
  assert.equal(res.body.code, "success");
  assert.equal(saved.coverLetter, "Tôi có kinh nghiệm React.");
});

test("Chi tiết đơn trả thư cho ứng viên và doanh nghiệp có quyền", async (t) => {
  const cv = { id, userId, companyId, jobId, viewed: true, coverLetter: "Xin chào\nTôi phù hợp." };
  t.mock.method(AccountUser, "findOne", async () => ({ id: userId }));
  t.mock.method(CV, "findOne", async () => cv);
  t.mock.method(Jobs, "findOne", async () => ({ id: jobId, companyId }));
  t.mock.method(AccountCompany, "findOne", async () => ({ companyName: "Example" }));
  const candidate = response();
  await user.cvDetail({ params: { id }, account: { id: userId, email: "an@example.com" } }, candidate);
  assert.equal(candidate.body.cvDetail.coverLetter, cv.coverLetter);
  const hr = response();
  await company.cvDetail({ params: { id }, account: { id: companyId } }, hr);
  assert.equal(hr.body.cvDetail.coverLetter, cv.coverLetter);
  const other = response();
  await company.cvDetail({ params: { id }, account: { id: "other" } }, other);
  assert.equal(other.body.code, "error");
  assert.equal(other.body.cvDetail, undefined);
});
