import { Response } from "express";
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
    const filter = { userId: req.account.id };
    const totalRecord = await SavedJob.countDocuments(filter);
    const { limitItems, pagination } = getPagination(req.query, totalRecord);
    const records = await SavedJob.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(pagination.skip)
      .limit(limitItems)
      .populate({ path: "jobId", match: publicJobFilter() })
      .lean();
    // Tin đã bị xóa có thể không còn khi populate.
    const jobs = records.filter((record) => record.jobId != null);
    return res.json({ code: "success", jobs, pagination });
  } catch {
    return failure(res);
  }
};
