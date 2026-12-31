// Xem tin và nộp đơn ứng tuyển

import type { Request, Response } from "express";
import Jobs = require("../models/jobs.model");
import AccountCompany = require("../models/account-company.model");
import CV = require("../models/cv.model");
import jobStatusHelper = require("../helpers/job-status.helper");
import jobLimitsHelper = require("../helpers/job-limits.helper");
import type { AccountRequest } from "../interfaces/request.interface";
import applicationIndexHelper = require("../helpers/application-index.helper");
import applicationStatusHelper = require("../helpers/application-status.helper");
import applicationNotificationHelper = require("../helpers/application-notification.helper");

// Lấy chi tiết tin công khai và thông tin doanh nghiệp
const detail = async (req: Request, res: Response) => {
  try {
    const id = req.params.id;

    const record = await Jobs.findOne({ _id: id, ...jobStatusHelper.publicJobFilter() });

    if (!record) {
      res.json({
        code: "error",
        message: "Công việc không tồn tại",
      });
      return;
    }

    const companyInfo = await AccountCompany.findOne({ _id: record.companyId });

    if (!companyInfo) {
      res.json({
        code: "error",
        message: "Công việc không tồn tại",
      });
      return;
    }

    const jobDetail = {
      id: record._id,
      applicationDeadline: record.applicationDeadline,
      openings: record.openings,
      isExpired: jobLimitsHelper.isDeadlineExpired(record.applicationDeadline),
      title: record.title,
      companyName: companyInfo.companyName,
      salaryMin: record.salaryMin,
      salaryMax: record.salaryMax,
      images: record.images,
      position: record.position,
      workingForm: record.workingForm,
      companyAddress: companyInfo.address,
      technologies: record.technologies,
      description: record.description,
      companyId: record.companyId,
      companyLogo: companyInfo.logo,
      companyModel: companyInfo.companyModel,
      companyEmployees: companyInfo.companyEmployees,
      companyWorkingTime: companyInfo.workingTime,
      companyWorkOverTime: companyInfo.workOverTime,
    };

    res.json({
      code: "success",
      message: "Thành công",
      jobDetail: jobDetail,
    });
  } catch (error) {
    console.log(error);
    res.json({
      code: "error",
      message: "Đã có lỗi xảy ra",
    });
  }
};

// Kiểm tra ứng viên đã có đơn còn hiệu lực hay chưa
const applicationStatus = async (req: AccountRequest, res: Response) => {
  try {
    const jobId = req.params.id;
    if (!req.account?.id) return res.status(401).json({ code: "error", message: "Vui lòng đăng nhập ứng viên" });
    if (typeof jobId !== "string" || !/^[a-f0-9]{24}$/i.test(jobId)) {
      return res.status(400).json({ code: "error", message: "ID công việc không hợp lệ" });
    }
    if (!await applicationIndexHelper.isApplicationIndexReadyForPair(req.account.id, jobId.toLowerCase())) {
      return res.status(503).json({ code: "error", message: "Hệ thống ứng tuyển đang được chuẩn bị" });
    }
    const existing = await CV.findOne({ userId: req.account.id, jobId: jobId.toLowerCase(), isActive: true }).select("_id");
    return res.json({ code: "success", applied: Boolean(existing), applicationId: existing?.id || null });
  } catch {
    return res.status(503).json({ code: "error", message: "Không thể kiểm tra đơn ứng tuyển" });
  }
};

// Nộp đơn ứng tuyển sau khi kiểm tra tin và đơn trùng
const applyPost = async (req: AccountRequest, res: Response) => {
  try {
    if (!req.account?.id) {
      return res.status(401).json({ code: "error", message: "Vui lòng đăng nhập ứng viên" });
    }
    if (typeof req.body.jobId !== "string" || !/^[a-f0-9]{24}$/i.test(req.body.jobId)) {
      return res.status(400).json({ code: "error", message: "Tin không còn nhận ứng tuyển" });
    }
    const job = await Jobs.findOne({ _id: req.body.jobId, ...jobStatusHelper.publicJobFilter() });
    if (!job) return res.status(400).json({ code: "error", message: "Tin không còn nhận ứng tuyển" });
    if (jobLimitsHelper.isDeadlineExpired(job.applicationDeadline)) {
      return res.status(400).json({ code: "error", message: "Tin đã hết hạn ứng tuyển" });
    }
    if (!job.companyId) return res.status(400).json({ code: "error", message: "Tin chưa có doanh nghiệp hợp lệ" });
    if (!req.file || !req.file.path) {
      res.json({
        code: "error",
        message: "Vui lòng chọn file CV",
      });
      return;
    }

    if (!await applicationIndexHelper.isApplicationIndexReadyForPair(req.account.id, job.id)) {
      return res.status(503).json({ code: "error", message: "Hệ thống ứng tuyển đang được chuẩn bị" });
    }
    // Kiểm tra đơn đang có hiệu lực trước khi tạo đơn mới.
    const filter = { userId: req.account.id, jobId: job.id, isActive: true };
    const existing = await CV.findOne(filter).select("_id");
    if (existing) {
      return res.status(409).json({ code: "error", message: "Bạn đã ứng tuyển công việc này", applicationId: existing.id });
    }

    // Lưu thông tin ứng viên và thông báo cho doanh nghiệp cùng đơn.
    const newRecord = new CV({
      userId: req.account.id,
      jobId: job.id,
      companyId: job.companyId,
      isActive: true,
      status: "initial",
      statusHistory: [applicationStatusHelper.makeApplicationStatusHistory(null, "initial", req.account.id, "user")],
      fullName: req.account.fullName,
      email: req.account.email,
      phone: req.body.phone,
      fileCV: req.file.path,
      coverLetter: req.body.coverLetter?.trim() ?? "",
      notifications: [applicationNotificationHelper.makeApplicationNotification(job.companyId, "company", "application_received", undefined, job.title)],
    });
    await newRecord.save();

    res.json({
      code: "success",
      message: "Đã nộp cv thành công",
      applicationId: newRecord.id,
    });
  } catch (error) {
    if (applicationStatusHelper.isApplicationDuplicateError(error)) {
      const existing = await CV.findOne({ userId: req.account?.id, jobId: req.body.jobId.toLowerCase(), isActive: true })
        .select("_id").catch(() => null);
      return res.status(409).json({ code: "error", message: "Bạn đã ứng tuyển công việc này", applicationId: existing?.id || null });
    }
    console.log(error);
    res.json({
      code: "error",
      message: "Đã có lỗi xảy ra",
    });
  }
};


export = {
  detail,
  applicationStatus,
  applyPost,
};
