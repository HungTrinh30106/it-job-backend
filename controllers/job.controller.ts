import { Request, Response } from "express";
import Jobs from "../models/jobs.model";
import AccountCompany from "../models/account-company.model";
import CV from "../models/cv.model";
import { publicJobFilter } from "../helpers/job-status.helper";
import { isDeadlineExpired } from "../helpers/job-limits.helper";
import { AccountRequest } from "../interfaces/request.interface";

export const detail = async (req: Request, res: Response) => {
  try {
    const id = req.params.id;

    const record = await Jobs.findOne({ _id: id, ...publicJobFilter() });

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
      isExpired: isDeadlineExpired(record.applicationDeadline),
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

export const applyPost = async (req: AccountRequest, res: Response) => {
  try {
    if (!req.account?.id) {
      return res.status(401).json({ code: "error", message: "Vui lòng đăng nhập ứng viên" });
    }
    if (typeof req.body.jobId !== "string" || !/^[a-f0-9]{24}$/i.test(req.body.jobId)) {
      return res.status(400).json({ code: "error", message: "Tin không còn nhận ứng tuyển" });
    }
    const job = await Jobs.findOne({ _id: req.body.jobId, ...publicJobFilter() });
    if (!job) return res.status(400).json({ code: "error", message: "Tin không còn nhận ứng tuyển" });
    if (isDeadlineExpired(job.applicationDeadline)) {
      return res.status(400).json({ code: "error", message: "Tin đã hết hạn ứng tuyển" });
    }
    if (!req.file || !req.file.path) {
      res.json({
        code: "error",
        message: "Vui lòng chọn file CV",
      });
      return;
    }

    const newRecord = new CV({
      userId: req.account.id,
      jobId: job.id,
      companyId: job.companyId,
      fullName: req.account.fullName,
      email: req.account.email,
      phone: req.body.phone,
      fileCV: req.file.path,
    });
    await newRecord.save();

    res.json({
      code: "success",
      message: "Đã nộp cv thành công",
    });
  } catch (error) {
    console.log(error);
    res.json({
      code: "error",
      message: "Đã có lỗi xảy ra",
    });
  }
};
