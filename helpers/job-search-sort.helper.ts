import type { PipelineStage } from "mongoose";

export type JobSearchSort = "newest" | "salary_desc";

export const parseJobSearchSort = (value: unknown): JobSearchSort | undefined => {
  if (value === undefined || value === "newest") return "newest";
  if (value === "salary_desc") return value;
  return undefined;
};

export const getSalarySortPipeline = (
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
