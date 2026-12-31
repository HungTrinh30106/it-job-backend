// Kiểm thử cập nhật tin tuyển dụng

require("ts-node/register");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const controller = require("../controllers/company.controller");
const validation = require("../validates/company.validate");
const Jobs = require("../models/jobs.model").default;

function response() {
  return {
    statusCode: 200,
    payload: undefined,
    status(code) { this.statusCode = code; return this; },
    json(value) { this.payload = value; return this; },
  };
}

function setup(t) {
  let update;
  t.mock.method(Jobs, "findOne", async () => ({ images: ["A.jpg", "B.jpg"] }));
  t.mock.method(Jobs, "updateOne", async (_filter, value) => { update = value; });
  return () => update;
}

test("partial edit validates without a title", () => {
  let next = false;
  validation.editJobPatch({ body: { description: "New description" } },
    response(), () => { next = true; });
  assert.equal(next, true);
});

test("editing title leaves salary, technologies and images untouched", async (t) => {
  const update = setup(t);
  await controller.editJobPatch({
    params: { id: "job" }, account: { id: "company" },
    body: { title: "Senior Developer" },
  }, response());
  assert.deepEqual(update().$set, { title: "Senior Developer" });
});

test("editing images retains selected old images and adds new files", async (t) => {
  const update = setup(t);
  await controller.editJobPatch({
    params: { id: "job" }, account: { id: "company" },
    body: { retainedImages: '["A.jpg"]' }, files: [{ path: "C.jpg" }],
  }, response());
  assert.deepEqual(update().$set.images, ["A.jpg", "C.jpg"]);
});

test("new files append to existing images when no list is supplied", async (t) => {
  const update = setup(t);
  await controller.editJobPatch({
    params: { id: "job" }, account: { id: "company" },
    body: {}, files: [{ path: "C.jpg" }],
  }, response());
  assert.deepEqual(update().$set.images, ["A.jpg", "B.jpg", "C.jpg"]);
});

test("converts only supplied salary and technology fields", async (t) => {
  const update = setup(t);
  await controller.editJobPatch({
    params: { id: "job" }, account: { id: "company" },
    body: { salaryMin: "1500", technologies: "React, NodeJS, ," },
  }, response());
  assert.deepEqual(update().$set, {
    salaryMin: 1500, technologies: ["React", "NodeJS"],
  });
});

test("explicit empty image list removes all images from the job", async (t) => {
  const update = setup(t);
  await controller.editJobPatch({
    params: { id: "job" }, account: { id: "company" },
    body: { retainedImages: "[]" },
  }, response());
  assert.deepEqual(update().$set.images, []);
});

test("rejects unknown images and more than three images", async (t) => {
  const update = setup(t);
  for (const body of [
    { retainedImages: '["unknown.jpg"]' },
    { retainedImages: "[invalid" },
    { retainedImages: '["A.jpg","B.jpg"]' },
  ]) {
    const res = response();
    await controller.editJobPatch({
      params: { id: "job" }, account: { id: "company" }, body,
      files: [{ path: "C.jpg" }, { path: "D.jpg" }],
    }, res);
    assert.equal(res.statusCode, 400);
    assert.equal(update(), undefined);
  }
});
