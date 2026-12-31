// Kiểm thử phân trang

require("ts-node/register");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { getPagination } = require("../helpers/pagination.helper");

test("pagination preserves endpoint defaults and handles empty results", () => {
  assert.deepEqual(getPagination({}, 0, 6), {
    limitItems: 6,
    pagination: { totalPage: 0, totalRecord: 0, currentPage: 1, skip: 0 },
  });
});

test("invalid page sizes and pages use defaults", () => {
  for (const value of ["", "-1", "0", "2abc", "1.5", ["2"], "9007199254740992"]) {
    assert.deepEqual(getPagination({ page: value, limitItem: value }, 12, 2), {
      limitItems: 2,
      pagination: { totalPage: 6, totalRecord: 12, currentPage: 1, skip: 0 },
    });
  }
});

test("page size is capped and page is clamped to the last page", () => {
  assert.deepEqual(getPagination({ limitItem: "999", page: "999" }, 120, 2), {
    limitItems: 50,
    pagination: { totalPage: 3, totalRecord: 120, currentPage: 3, skip: 100 },
  });
});
