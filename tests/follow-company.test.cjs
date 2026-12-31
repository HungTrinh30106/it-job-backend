// Kiểm thử theo dõi doanh nghiệp

require("ts-node/register");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const controller = require("../controllers/follow-company.controller");
const Company = require("../models/account-company.model").default;
const Follow = require("../models/follow-company.model").default;
const { verifyTokenUser } = require("../middlewares/auth.middleware");

const id = "65abc1234567890123456789";
const userId = "65def1234567890123456789";
async function request(handler, companyId = id) {
  const result = { status: 200 };
  const res = {
    status(n) { result.status = n; return this; },
    json(body) { result.body = body; return this; },
  };
  await handler({ params: { id: companyId }, account: { id: userId }, query: {} }, res);
  return result;
}

test("Từ chối ID sai hoặc công ty không tồn tại", async (t) => {
  t.mock.method(Company, "exists", async () => null);
  assert.equal((await request(controller.followCompany, "bad")).status, 400);
  assert.equal((await request(controller.followCompany)).status, 404);
});

test("Theo dõi nhiều lần dùng cùng cặp ID và unique index", async (t) => {
  t.mock.method(Company, "exists", async () => ({ _id: id }));
  t.mock.method(Follow, "init", async () => Follow);
  const calls = [];
  t.mock.method(Follow, "updateOne", async (...args) => { calls.push(args); });
  assert.equal((await request(controller.followCompany)).body.code, "success");
  assert.equal((await request(controller.followCompany)).body.code, "success");
  assert.deepEqual(calls[0], [
    { userId, companyId: id }, { $setOnInsert: { userId, companyId: id } }, { upsert: true },
  ]);
  assert.deepEqual(calls[1], calls[0]);
  assert.ok(Follow.schema.indexes().some(([keys, options]) =>
    keys.userId === 1 && keys.companyId === 1 && options.unique === true));
});

test("Xử lý trùng khóa đồng thời và lỗi cơ sở dữ liệu", async (t) => {
  t.mock.method(Company, "exists", async () => ({ _id: id }));
  t.mock.method(Follow, "init", async () => Follow);
  const update = t.mock.method(Follow, "updateOne", async () => { throw { code: 11000 }; });
  assert.equal((await request(controller.followCompany)).body.code, "success");
  update.mock.mockImplementation(async () => { throw new Error("database"); });
  assert.equal((await request(controller.followCompany)).status, 500);
});

test("Hủy và kiểm tra theo dõi theo đúng ứng viên", async (t) => {
  let filter;
  t.mock.method(Follow, "deleteOne", async (value) => { filter = value; });
  await request(controller.unfollowCompany);
  assert.deepEqual(filter, { userId, companyId: id });
  t.mock.method(Follow, "exists", async (value) => { filter = value; return null; });
  assert.equal((await request(controller.followCompanyStatus)).body.following, false);
  assert.deepEqual(filter, { userId, companyId: id });
});

test("Danh sách phân trang chỉ lấy trường công khai của công ty", async (t) => {
  let filter, fields;
  t.mock.method(Follow, "countDocuments", async () => 1);
  t.mock.method(Follow, "find", (value) => {
    filter = value;
    return {
      sort() { return this; }, skip() { return this; }, limit() { return this; },
      populate(path, selection) { fields = selection; return this; },
      async lean() { return [{ companyId: { _id: id, companyName: "Example" } }]; },
    };
  });
  const result = await request(controller.followedCompanyList);
  assert.deepEqual(filter, { userId });
  assert.equal(fields, "companyName logo city address");
  assert.equal(result.body.companies.length, 1);
  assert.equal(result.body.pagination.totalRecord, 1);
});

test("Middleware chặn yêu cầu chưa đăng nhập", () => {
  let result;
  let nextCalled = false;
  verifyTokenUser({ cookies: {} }, { json(body) { result = body; } }, () => { nextCalled = true; });
  assert.equal(result.code, "error");
  assert.equal(nextCalled, false);
});
