// Lưu và quản lý việc làm yêu thích

import type { Response } from "express";
import mongooseModule = require("mongoose");
import type { PipelineStage } from "mongoose";
const { Types } = mongooseModule;
import type { AccountRequest } from "../interfaces/request.interface";
import Jobs = require("../models/jobs.model");
import SavedJob = require("../models/saved-job.model");
import paginationHelper = require("../helpers/pagination.helper");
import jobStatusHelper = require("../helpers/job-status.helper");

// Kiểm tra ID theo định dạng ObjectId
const validId = (id: unknown): id is string =>
  typeof id === "string" && /^[a-f0-9]{24}$/i.test(id);

// Trả lỗi khi ID không hợp lệ
const invalidId = (res: Response) =>
  res.status(400).json({ code: "error", message: "ID công việc không hợp lệ" });

// Trả lỗi khi không xử lý được dữ liệu
const failure = (res: Response) =>
  res.status(500).json({ code: "error", message: "Không xử lý được việc đã lưu" });

// Lưu việc làm nếu tin đang công khai
const saveJob = async (req: AccountRequest, res: Response) => {
  const jobId = req.params.id;
  if (!validId(jobId)) return invalidId(res);
  const userId = req.account.id;
  try {
    if (!(await Jobs.exists({ _id: jobId, ...jobStatusHelper.publicJobFilter() }))) {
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

// Bỏ lưu việc làm của ứng viên
const removeSavedJob = async (req: AccountRequest, res: Response) => {
  const jobId = req.params.id;
  if (!validId(jobId)) return invalidId(res);
  try {
    await SavedJob.deleteOne({ userId: req.account.id, jobId });
    return res.json({ code: "success", message: "Đã bỏ lưu công việc" });
  } catch {
    return failure(res);
  }
};

// Kiểm tra ứng viên đã lưu việc hay chưa
const savedJobStatus = async (req: AccountRequest, res: Response) => {
  const jobId = req.params.id;
  if (!validId(jobId)) return invalidId(res);
  try {
    const record = await SavedJob.exists({ userId: req.account.id, jobId });
    return res.json({ code: "success", saved: Boolean(record) });
  } catch {
    return failure(res);
  }
};

// Lấy các việc đã lưu còn hiển thị công khai
const savedJobList = async (req: AccountRequest, res: Response) => {
  try {
    // Aggregation không tự đổi chuỗi ID thành ObjectId như find().
    const userId = new Types.ObjectId(req.account.id);
    // Ghép tin tuyển dụng và chỉ giữ tin đang công khai.
    const visible: PipelineStage[] = [
      { $match: { userId } },
      {
        $lookup: {
          from: Jobs.collection.name,
          let: { jobId: "$jobId" },
          pipeline: [
            { $match: { $expr: { $eq: ["$_id", "$$jobId"] } } },
            { $match: jobStatusHelper.publicJobFilter() },
          ],
          as: "job",
        },
      },
      { $unwind: "$job" },
    ];
    const counts = await SavedJob.aggregate<{ total: number }>([...visible, { $count: "total" }]);
    const totalRecord = counts[0]?.total ?? 0;
    const { limitItems, pagination } = paginationHelper.getPagination(req.query, totalRecord);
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


export = {
  saveJob,
  removeSavedJob,
  savedJobStatus,
  savedJobList,
};
