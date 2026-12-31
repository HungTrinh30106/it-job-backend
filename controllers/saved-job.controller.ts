import { Response } from "express";
import { Types, type PipelineStage } from "mongoose";
import { AccountRequest } from "../interfaces/request.interface";
import Jobs from "../models/jobs.model";
import SavedJob from "../models/saved-job.model";
import { getPagination } from "../helpers/pagination.helper";
import { publicJobFilter } from "../helpers/job-status.helper";

const validId = (id: unknown): id is string =>
  typeof id === "string" && /^[a-f0-9]{24}$/i.test(id);

const invalidId = (res: Response) =>
  res.status(400).json({ code: "error", message: "ID công việc không hợp lệ" });

const failure = (res: Response) =>
  res.status(500).json({ code: "error", message: "Không xử lý được việc đã lưu" });

export const saveJob = async (req: AccountRequest, res: Response) => {
  const jobId = req.params.id;
  if (!validId(jobId)) return invalidId(res);
  const userId = req.account.id;
  try {
    if (!(await Jobs.exists({ _id: jobId, ...publicJobFilter() }))) {
      return res.status(404).json({ code: "error", message: "Không tìm thấy công việc" });
    }
    await SavedJob.init();
    try {
      await SavedJob.updateOne(
        { userId, jobId },
        { $setOnInsert: { userId, jobId } },
        { upsert: true },
      );
    } catch (error) {
      // Hai request đồng thời có thể cùng thử tạo một cặp ID.
      if (!(typeof error === "object" && error !== null && "code" in error && error.code === 11000)) {
        throw error;
      }
    }
    return res.json({ code: "success", message: "Đã lưu công việc" });
  } catch {
    return failure(res);
  }
};

export const removeSavedJob = async (req: AccountRequest, res: Response) => {
  const jobId = req.params.id;
  if (!validId(jobId)) return invalidId(res);
  try {
    await SavedJob.deleteOne({ userId: req.account.id, jobId });
    return res.json({ code: "success", message: "Đã bỏ lưu công việc" });
  } catch {
    return failure(res);
  }
};

export const savedJobStatus = async (req: AccountRequest, res: Response) => {
  const jobId = req.params.id;
  if (!validId(jobId)) return invalidId(res);
  try {
    const record = await SavedJob.exists({ userId: req.account.id, jobId });
    return res.json({ code: "success", saved: Boolean(record) });
  } catch {
    return failure(res);
  }
};

export const savedJobList = async (req: AccountRequest, res: Response) => {
  try {
    // Aggregation không tự đổi chuỗi ID thành ObjectId như find().
    const userId = new Types.ObjectId(req.account.id);
    const visible: PipelineStage[] = [
      { $match: { userId } },
      {
        $lookup: {
          from: Jobs.collection.name,
          let: { jobId: "$jobId" },
          pipeline: [
            { $match: { $expr: { $eq: ["$_id", "$$jobId"] } } },
            { $match: publicJobFilter() },
          ],
          as: "job",
        },
      },
      { $unwind: "$job" },
    ];
    const counts = await SavedJob.aggregate<{ total: number }>([...visible, { $count: "total" }]);
    const totalRecord = counts[0]?.total ?? 0;
    const { limitItems, pagination } = getPagination(req.query, totalRecord);
    const jobs = await SavedJob.aggregate([
      visible[0],
      { $sort: { createdAt: -1, _id: -1 } },
      ...visible.slice(1),
      { $skip: pagination.skip },
      { $limit: limitItems },
      { $project: { userId: 1, createdAt: 1, updatedAt: 1, jobId: "$job" } },
    ]);
    return res.json({ code: "success", jobs, pagination });
  } catch {
    return failure(res);
  }
};
