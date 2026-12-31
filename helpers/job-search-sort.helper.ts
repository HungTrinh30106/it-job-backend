// Chuẩn bị cách sắp xếp kết quả tìm việc

import type { PipelineStage } from "mongoose";

type JobSearchSort = "newest" | "salary_desc";

// Kiểm tra kiểu sắp xếp được hỗ trợ
const parseJobSearchSort = (value: unknown): JobSearchSort | undefined => {
  if (value === undefined || value === "newest") return "newest";
  if (value === "salary_desc") return value;
  return undefined;
};

// Tạo các bước tổng hợp để sắp xếp theo lương
const getSalarySortPipeline = (
  filter: Record<string, unknown>,
  skip: number,
  limit: number,
): PipelineStage[] => [
  { $match: filter },
  {
    $set: {
      salarySort: {
        $cond: [
          { $gt: [{ $ifNull: ["$salaryMax", 0] }, 0] },
          "$salaryMax",
          { $max: [0, { $ifNull: ["$salaryMin", 0] }] },
        ],
      },
    },
  },
  { $sort: { salarySort: -1, createdAt: -1, _id: -1 } },
  { $skip: skip },
  { $limit: limit },
];

export = {
  parseJobSearchSort,
  getSalarySortPipeline,
};
