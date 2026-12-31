// Kiểm thử thông báo ứng tuyển

require("ts-node/register");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const CV = require("../models/cv.model").default;
const Jobs = require("../models/jobs.model").default;
const notifications = require("../controllers/notification.controller");
const company = require("../controllers/company.controller");
const { makeApplicationNotification } = require("../helpers/application-notification.helper");

const id = "65bbb1234567890123456789";
const userId = "65def1234567890123456789";
const companyId = "65aaa1234567890123456789";
const jobId = "65abc1234567890123456789";
const response = () => ({ statusCode: 200, status(n) { this.statusCode = n; return this; },
  json(body) { this.body = body; return this; } });

test("Thông báo có người nhận, thời điểm và mặc định chưa đọc", () => {
  const event = makeApplicationNotification(userId, "user", "application_status_changed", "approved");
  const stored = new CV({ notifications: [event] }).notifications[0];
  assert.ok(stored._id);
  assert.equal(stored.recipientId, userId);
  assert.equal(stored.status, "approved");
  assert.equal(stored.readAt, null);
  assert.ok(stored.createdAt instanceof Date);
});

test("Danh sách và số chưa đọc chỉ truy vấn đúng tài khoản và vai trò", async (t) => {
  const pipelines = [];
  t.mock.method(CV, "aggregate", async (p) => {
    pipelines.push(p);
    return pipelines.length === 1 ? [{ total: 1, unread: 1 }] : [{ id, applicationId: jobId }];
  });
  const res = response();
  await notifications.listNotifications("user")({ account: { id: userId }, query: {} }, res);
  assert.equal(res.body.unread, 1);
  assert.equal(res.body.notifications.length, 1);
  for (const p of pipelines) {
    assert.deepEqual(p[0], { $match: { notifications: { $elemMatch: { recipientId: userId, recipientRole: "user" } } } });
    assert.deepEqual(p[2].$match, { "notifications.recipientId": userId, "notifications.recipientRole": "user" });
  }
});

test("Đếm thông báo rỗng và lỗi truy vấn", async (t) => {
  const aggregate = t.mock.method(CV, "aggregate", async () => []);
  const res = response();
  await notifications.unreadCount("company")({ account: { id: companyId } }, res);
  assert.equal(res.body.unread, 0);
  aggregate.mock.mockImplementation(async () => { throw Error("database"); });
  const failed = response();
  await notifications.unreadCount("company")({ account: { id: companyId } }, failed);
  assert.equal(failed.statusCode, 500);
});

test("Đánh dấu đọc theo đúng ID, vai trò và người nhận, giữ thời điểm đọc cũ", async (t) => {
  let filter, update, options;
  const method = t.mock.method(CV, "updateOne", async (f, u, o) => {
    filter = f; update = u; options = o; return { matchedCount: 1 };
  });
  const res = response();
  await notifications.readNotification("company")({ params: { id }, account: { id: companyId } }, res);
  assert.equal(filter.notifications.$elemMatch._id.toString(), id);
  assert.equal(filter.notifications.$elemMatch.recipientId, companyId);
  assert.equal(filter.notifications.$elemMatch.recipientRole, "company");
  assert.ok(update.$set["notifications.$[event].readAt"] instanceof Date);
  assert.equal(options.arrayFilters[0]["event.readAt"], null);
  method.mock.mockImplementation(async () => ({ matchedCount: 0 }));
  const missing = response();
  await notifications.readNotification("user")({ params: { id }, account: { id: userId } }, missing);
  assert.equal(missing.statusCode, 404);
  const invalid = response();
  await notifications.readNotification("user")({ params: { id: "bad" }, account: { id: userId } }, invalid);
  assert.equal(invalid.statusCode, 400);
});

test("Đổi trạng thái ghi thông báo cùng thao tác, gửi lại trạng thái không tạo thêm", async (t) => {
  t.mock.method(CV, "findById", async () => ({ _id: id, userId, jobId, companyId, status: "initial" }));
  t.mock.method(Jobs, "findOne", async () => ({ id: jobId }));
  const index = require("../helpers/application-index.helper");
  t.mock.method(index, "isApplicationIndexReadyForPair", async () => true);
  let filter, update;
  const write = t.mock.method(CV, "updateOne", async (f, u) => { filter = f; update = u; return { matchedCount: 1 }; });
  const req = { params: { id }, account: { id: companyId }, body: { status: "approved" } };
  await company.changeStatusPatch(req, response());
  assert.deepEqual(filter.status, { $in: ["initial", null] });
  assert.equal(update.$set.status, "approved");
  assert.equal(update.$push.notifications.recipientId, userId);
  assert.equal(update.$push.notifications.status, "approved");
  req.body.status = "initial";
  await company.changeStatusPatch(req, response());
  assert.equal(write.mock.callCount(), 1);
});
