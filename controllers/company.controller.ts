// Tài khoản doanh nghiệp, tin tuyển dụng và xét đơn ứng tuyển

import type { Request, Response } from "express";
import AccountCompany = require("../models/account-company.model");
import bcrypt = require("bcryptjs");
import jwt = require("jsonwebtoken");
import type { AccountRequest } from "../interfaces/request.interface";
import Jobs = require("../models/jobs.model");
import SavedJob = require("../models/saved-job.model");
import CityList = require("../models/city-list.model");
import CV = require("../models/cv.model");
import moment = require("moment");
import paginationHelper = require("../helpers/pagination.helper");
import salaryHelper = require("../helpers/salary.helper");
import jobStatusHelper = require("../helpers/job-status.helper");
import jobLimitsHelper = require("../helpers/job-limits.helper");
import applicationOwnerHelper = require("../helpers/application-owner.helper");
import applicationIndexHelper = require("../helpers/application-index.helper");
import applicationStatusHelper = require("../helpers/application-status.helper");
import applicationNotificationHelper = require("../helpers/application-notification.helper");

// Tìm đơn và xác minh tin thuộc doanh nghiệp
const findCVForCompany = async (cvId: string, companyId: string) => {
  const cv = await CV.findById(cvId);
  if (!cv || (cv.companyId && cv.companyId !== companyId)) {
    return null;
  }

  const job = await Jobs.findOne({
    _id: cv.jobId,
    companyId: companyId,
  });

  return job ? { cv, job } : null;
};

// Đăng ký tài khoản và băm mật khẩu
const registerPost = async (req: Request, res: Response) => {
  try {
    const existAccount = await AccountCompany.findOne({
      email: req.body.email,
    });

    if (existAccount) {
      res.json({
        code: "error",
        message: "Email đã tồn tại",
      });
      return;
    }

    const salt = await bcrypt.genSalt(10); // Tạo salt - chuỗi ngẫu nhiên có 10 kí tự
    req.body.password = await bcrypt.hash(req.body.password, salt); // Mã hóa mật khẩu

    const newRecord = new AccountCompany(req.body);
    await newRecord.save();

    res.json({
      code: "success",
      message: "Đăng ký thành công",
    });
  } catch (error) {
    console.log(error);
    res.json({
      code: "error",
      message: "Đã có lỗi xảy ra",
    });
  }
};

// Xác thực mật khẩu và tạo cookie đăng nhập
const loginPost = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    const existAccount = await AccountCompany.findOne({
      email: email,
    });

    if (!existAccount) {
      res.json({
        code: "error",
        message: "Email không tồn tại",
      });
      return;
    }

    const validPassword = await bcrypt.compare(
      password,
      `${existAccount.password}`,
    );

    if (!validPassword) {
      res.json({
        code: "error",
        message: "Sai mật khẩu",
      });
      return;
    }

    const token = jwt.sign(
      {
        id: existAccount._id,
        email: existAccount.email,
        type: "company",
      },
      `${process.env.JWT_SECRET_KEY}`,
      {
        expiresIn: "3d",
      },
    );

    res.cookie("token", token, {
      maxAge: 1000 * 60 * 60 * 24 * 3, // 3 ngày
      httpOnly: true, // Chỉ cho phép server truy cập cookie
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax", // Nếu là none thì cho phép gửi cookie qua các domain khác nhau, nếu là lax thì chỉ cho phép gửi cookie qua cùng domain
      secure: process.env.NODE_ENV === "production" ? true : false, // Nếu là true thì chỉ cho phép gửi cookie qua HTTPS, nếu là false thì cho phép gửi cookie qua HTTP và HTTPS
    });

    res.json({
      code: "success",
      message: "Đăng nhập thành công",
    });
  } catch (error) {
    console.log(error);
    res.json({
      code: "error",
      message: "Đã có lỗi xảy ra",
    });
  }
};

// Cập nhật hồ sơ, giữ ảnh cũ khi không tải ảnh mới
const profilePatch = async (req: AccountRequest, res: Response) => {
  try {
    const { logo: _logo, ...profile } = req.body;
    if (req.file) {
      profile.logo = req.file.path;
    }

    await AccountCompany.updateOne({ _id: req.account.id }, { $set: profile });

    res.json({
      code: "success",
      message: "Đã cập nhật",
    });
  } catch (error) {
    console.log(error);
    res.json({
      code: "error",
      message: "Đã có lỗi xảy ra",
    });
  }
};

// Kiểm tra dữ liệu khi tạo tin tuyển dụng
const createJobPost = async (req: AccountRequest, res: Response) => {
  try {
    req.body.companyId = req.account.id;
    req.body.status = "draft";
    try {
      Object.assign(req.body, jobLimitsHelper.parseJobLimits(req.body));
    } catch (error) {
      return res.status(400).json({ code: "error", message: (error as Error).message });
    }
    const salaryMin = Number(req.body.salaryMin || 0);
    const salaryMax = Number(req.body.salaryMax || 0);
    if (!salaryHelper.isValidSalaryRange(salaryMin, salaryMax)) {
      return res.status(400).json({
        code: "error",
        message: "Khoảng lương không hợp lệ",
      });
    }
    req.body.salaryMin = salaryMin;
    req.body.salaryMax = salaryMax;
    req.body.technologies = req.body.technologies
      ? req.body.technologies.split(", ")
      : [];
    req.body.images = [];

    for (const file of (req.files as Express.Multer.File[] | undefined) ?? []) {
      req.body.images.push(file.path);
    }

    const newRecord = new Jobs(req.body);
    await newRecord.save();

    res.json({
      code: "success",
      message: "Đã tạo công việc",
    });
  } catch (error) {
    console.log(error);
    res.json({
      code: "error",
      message: "Đã có lỗi xảy ra",
    });
  }
};

// Lấy danh sách tin của doanh nghiệp có phân trang
const jobList = async (req: AccountRequest, res: Response) => {
  try {
    const id = req.account.id;
    const status = req.query.status;
    if (status !== undefined && !jobStatusHelper.isJobStatus(status)) {
      return res.status(400).json({ code: "error", message: "Trạng thái không hợp lệ" });
    }
    const find = {
      companyId: id,
      ...(status === "published" ? jobStatusHelper.publicJobFilter() : status ? { status } : {}),
    };

    // Phân trang
    const totalRecord = await Jobs.countDocuments(find);
    const { limitItems, pagination } = paginationHelper.getPagination(req.query, totalRecord, 2);
    // Hết phân trang

    const jobs = await Jobs.find(find)
      .limit(limitItems)
      .skip(pagination.skip)
      .sort({ createdAt: "desc" });

    const dataFinal = [];

    for (const item of jobs) {
      const itemFinal = {
        id: item._id,
        status: jobStatusHelper.effectiveJobStatus(item.status),
        applicationDeadline: item.applicationDeadline,
        openings: item.openings,
        isExpired: jobLimitsHelper.isDeadlineExpired(item.applicationDeadline),
        title: item.title,
        salaryMin: item.salaryMin,
        salaryMax: item.salaryMax,
        position: item.position,
        workingForm: item.workingForm,
        technologies: item.technologies,
      };
      dataFinal.push(itemFinal);
    }

    res.json({
      code: "success",
      message: "Thành công",
      jobs: dataFinal,
      pagination: pagination,
    });
  } catch (error) {
    console.log(error);
    res.json({
      code: "error",
      message: "Đã có lỗi xảy ra",
    });
  }
};

// Lấy chi tiết tin thuộc doanh nghiệp
const jobDetail = async (req: AccountRequest, res: Response) => {
  try {
    const jobId = req.params.id;
    const companyId = req.account.id;

    const jobDetail = await Jobs.findOne({ _id: jobId, companyId: companyId });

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

// Kiểm tra các trường khi sửa tin tuyển dụng
const editJobPatch = async (req: AccountRequest, res: Response) => {
  try {
    const jobId = req.params.id;
    const companyId = req.account.id;

    const existJob = await Jobs.findOne({ _id: jobId, companyId: companyId });

    if (!existJob) {
      res.json({
        code: "error",
        message: "Công việc không tồn tại",
      });
      return;
    }

    // Chỉ đưa các trường được gửi vào dữ liệu cập nhật.
    const update: Record<string, unknown> = {};
    try {
      Object.assign(update, jobLimitsHelper.parseJobLimits(req.body));
    } catch (error) {
      return res.status(400).json({ code: "error", message: (error as Error).message });
    }
    for (const field of ["title", "description", "position", "workingForm"]) {
      if (req.body[field] !== undefined) {
        update[field] = req.body[field];
      }
    }
    for (const field of ["salaryMin", "salaryMax"]) {
      if (req.body[field] !== undefined) {
        update[field] = Number(req.body[field] || 0);
      }
    }
    if (update.salaryMin !== undefined || update.salaryMax !== undefined) {
      const salaryMin = Number(update.salaryMin ?? existJob.salaryMin ?? 0);
      const salaryMax = Number(update.salaryMax ?? existJob.salaryMax ?? 0);
      if (!salaryHelper.isValidSalaryRange(salaryMin, salaryMax)) {
        return res.status(400).json({
          code: "error",
          message: "Khoảng lương không hợp lệ",
        });
      }
    }
    if (req.body.technologies !== undefined) {
      update.technologies = req.body.technologies
        .split(",")
        .map((item: string) => item.trim())
        .filter(Boolean);
    }

    // Ghép ảnh mới với các ảnh cũ được giữ lại.
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    const newImages = files.map((file) => file.path);
    const oldImages = existJob.images ?? [];
    let retainedImages = oldImages;

    if (req.body.retainedImages !== undefined) {
      try {
        const requested: unknown = JSON.parse(req.body.retainedImages);
        if (
          !Array.isArray(requested) ||
          !requested.every(
            (image) => typeof image === "string" && oldImages.includes(image),
          )
        ) {
          return res.status(400).json({
            code: "error",
            message: "Danh sách ảnh cũ không hợp lệ",
          });
        }
        retainedImages = [...new Set(requested)];
      } catch {
        return res.status(400).json({
          code: "error",
          message: "Danh sách ảnh cũ không hợp lệ",
        });
      }
    }

    const finalImages = [...retainedImages, ...newImages];
    if (finalImages.length > 3) {
      return res.status(400).json({
        code: "error",
        message: "Chỉ được có tối đa 3 ảnh",
      });
    }
    if (req.body.retainedImages !== undefined || newImages.length > 0) {
      update.images = finalImages;
    }

    if (Object.keys(update).length > 0) {
      await Jobs.updateOne({ _id: jobId, companyId }, { $set: update });
    }

    res.json({
      code: "success",
      message: "Đã cập nhật",
    });
  } catch (error) {
    console.log(error);
    res.json({
      code: "error",
      message: "Đã có lỗi xảy ra",
    });
  }
};

// Chuyển trạng thái tin theo quy tắc và kiểm tra xung đột
const changeJobStatus = async (req: AccountRequest, res: Response) => {
  const jobId = req.params.id;
  const nextStatus = req.body.status;
  if (typeof jobId !== "string" || !/^[a-f0-9]{24}$/i.test(jobId) || !jobStatusHelper.isJobStatus(nextStatus)) {
    return res.status(400).json({ code: "error", message: "ID hoặc trạng thái không hợp lệ" });
  }
  try {
    const companyId = req.account.id;
    const job = await Jobs.findOne({ _id: jobId, companyId });
    if (!job) {
      return res.status(404).json({ code: "error", message: "Không tìm thấy tin tuyển dụng" });
    }
    const current = jobStatusHelper.effectiveJobStatus(job.status);
    if (!jobStatusHelper.canChangeJobStatus(current, nextStatus)) {
      return res.status(400).json({ code: "error", message: "Không thể chuyển trạng thái này" });
    }
    // So sánh trạng thái cũ khi cập nhật để tránh hai yêu cầu ghi đè nhau.
    const previous = job.status === undefined ? { $exists: false } : job.status;
    const result = await Jobs.updateOne(
      { _id: jobId, companyId, status: previous },
      { $set: { status: nextStatus } },
    );
    if (result.matchedCount === 0) {
      return res.status(409).json({ code: "error", message: "Trạng thái đã thay đổi, vui lòng tải lại" });
    }
    return res.json({ code: "success", message: "Đã cập nhật trạng thái" });
  } catch {
    return res.status(500).json({ code: "error", message: "Không cập nhật được trạng thái" });
  }
};

// Xóa bản nháp và các lượt lưu liên quan
const deleteJobDel = async (req: AccountRequest, res: Response) => {
  try {
    const jobId = req.params.id;
    const companyId = req.account.id;

    const existJob = await Jobs.findOne({ _id: jobId, companyId: companyId });

    if (!existJob) {
      res.json({
        code: "error",
        message: "Công việc không tồn tại",
      });
      return;
    }

    if (jobStatusHelper.effectiveJobStatus(existJob.status) !== "draft") {
      return res.status(400).json({ code: "error", message: "Chỉ được xóa bản nháp. Hãy đóng tin để giữ lịch sử." });
    }

    const deleted = await Jobs.deleteOne({ _id: jobId, companyId, status: "draft" });
    if (deleted.deletedCount === 0) {
      return res.status(409).json({ code: "error", message: "Tin đã thay đổi, vui lòng tải lại" });
    }
    await SavedJob.deleteMany({ jobId });

    res.json({
      code: "success",
      message: "Đã xóa",
    });
  } catch (error) {
    console.log(error);
    res.json({
      code: "error",
      message: "Đã có lỗi xảy ra",
    });
  }
};

// Lấy danh sách doanh nghiệp công khai
const list = async (req: Request, res: Response) => {
  try {
    const find = {};

    // Phân trang
    const totalRecord = await AccountCompany.countDocuments(find);
    const { limitItems, pagination } = paginationHelper.getPagination(req.query, totalRecord, 20);
    // Hết phân trang

    const companyList = await AccountCompany.find(find)
      .limit(limitItems)
      .skip(pagination.skip)
      .sort({ createdAt: "desc" });

    const dataFinal = [];

    for (const item of companyList) {
      const city = await CityList.findOne({
        _id: item.city,
      });

      const totalJob = await Jobs.countDocuments({
        companyId: item._id.toString(),
      });

      const itemFinal = {
        id: item._id,
        logo: item.logo,
        companyName: item.companyName,
        city: city ? city.name : "",
        totalJob: totalJob,
      };
      dataFinal.push(itemFinal);
    }

    res.json({
      code: "success",
      message: "Danh sách cong ty",
      companyList: dataFinal,
      pagination: pagination,
    });
  } catch (error) {
    console.log(error);
    res.json({
      code: "error",
      message: "Đã có lỗi xảy ra",
    });
  }
};

// Lấy hồ sơ và các tin công khai của doanh nghiệp
const detail = async (req: Request, res: Response) => {
  try {
    const id = req.params.id;

    const existCompany = await AccountCompany.findOne({ _id: id });

    if (!existCompany) {
      res.json({
        code: "error",
        message: "Công ty không tồn tại",
      });
      return;
    }

    const city = await CityList.findOne({ _id: existCompany.city });

    // Lấy chi tiết công ty
    const companyDetail = {
      companyName: existCompany.companyName,
      logo: existCompany.logo,
      address: existCompany.address,
      city: city ? city.name : "",
      companyModel: existCompany.companyModel,
      companyEmployees: existCompany.companyEmployees,
      workingTime: existCompany.workingTime,
      workOverTime: existCompany.workOverTime,
      description: existCompany.description,
    };

    // Lấy ra danh sách công việc
    const jobs = await Jobs.find({ companyId: id, ...jobStatusHelper.publicJobFilter() }).sort({ createdAt: "desc" });

    const cityInfo = await CityList.findOne({ _id: existCompany?.city });

    let dataFinal = [];

    for (const item of jobs) {
      const itemFinal = {
        id: item._id,
        applicationDeadline: item.applicationDeadline,
        openings: item.openings,
        isExpired: jobLimitsHelper.isDeadlineExpired(item.applicationDeadline),
        companyLogo: existCompany.logo,
        title: item.title,
        companyName: existCompany.companyName,
        salaryMin: item.salaryMin,
        salaryMax: item.salaryMax,
        position: item.position,
        workingForm: item.workingForm,
        cityName: cityInfo?.name,
        technologies: item.technologies,
      };
      dataFinal.push(itemFinal);
    }

    res.json({
      code: "success",
      message: "Thành công",
      companyDetail: companyDetail,
      jobList: dataFinal,
    });
  } catch (error) {
    console.log(error);
    res.json({
      code: "error",
      message: "Đã có lỗi xảy ra",
    });
  }
};

// Lấy danh sách đơn ứng tuyển thuộc tài khoản
const cvList = async (req: AccountRequest, res: Response) => {
  try {
    const id = req.account.id;

    // Lấy ra danh sách công cv của công ty
    const jobList: any = await Jobs.find({ companyId: id });

    const idJobList = jobList?.map((item: any) => item.id);

    const find = applicationOwnerHelper.getCompanyApplicationFilter(id, idJobList);

    // Phân trang
    const totalRecord = await CV.countDocuments(find);
    const { limitItems, pagination } = paginationHelper.getPagination(req.query, totalRecord, 6);
    // Hết Phân trang

    const cvList = await CV.find(find)
      .limit(limitItems)
      .skip(pagination.skip)
      .sort({ createdAt: "desc" });

    const dataFinal = [];

    for (const item of cvList) {
      const jobInfo = jobList.find((job: any) => job.id == item.jobId);
      if (!jobInfo) continue;

      const itemFinal = {
        id: item.id,
        jobTitle: jobInfo.title,
        fullName: item.fullName,
        email: item.email,
        phone: item.phone,
        salaryMin: jobInfo.salaryMin,
        salaryMax: jobInfo.salaryMax,
        position: jobInfo.position,
        workingForm: jobInfo.workingForm,
        viewed: item.viewed,
        status: item.status ?? "initial",
        allowedNextStatuses: applicationStatusHelper.getNextApplicationStatuses(item.status ?? "initial"),
        createdAt: moment(item.createdAt).format("HH:mm:ss - DD/MM/YYYY"),
      };
      dataFinal.push(itemFinal);
    }

    res.json({
      code: "success",
      message: "Thành công!",
      cvList: dataFinal,
      pagination: pagination,
    });
  } catch (error) {
    console.log(error);
    res.json({
      code: "error",
      message: "Không lấy được dữ liệu!",
    });
  }
};

// Lấy chi tiết đơn sau khi kiểm tra quyền sở hữu
const cvDetail = async (req: AccountRequest, res: Response) => {
  try {
    const id = req.params.id;
    const companyId = req.account.id;

    const cv: any = await CV.findOne({ _id: id });
    if (!cv || (cv.companyId && cv.companyId !== companyId)) {
      return res.json({
        code: "error",
        message: "Không tìm thấy CV!",
      });
    }

    const jobInfo: any = await Jobs.findOne({
      _id: cv.jobId,
      companyId: companyId,
    });
    if (!jobInfo) {
      return res.status(404).json({
        code: "error",
        message: "Không tìm thấy công việc!",
      });
    }

    if (!cv.viewed) {
      await CV.updateOne(
        {
          _id: id,
        },
        {
          viewed: true,
        },
      );
    }

    const itemFinal = {
      status: cv.status ?? "initial",
      statusHistory: cv.statusHistory ?? [],
      allowedNextStatuses: applicationStatusHelper.getNextApplicationStatuses(cv.status ?? "initial"),
      withdrawnAt: cv.withdrawnAt,
      fullName: cv.fullName,
      email: cv.email,
      phone: cv.phone,
      fileCV: cv.fileCV,
      coverLetter: cv.coverLetter ?? "",
      jobTitle: jobInfo.title,
      salaryMin: jobInfo.salaryMin,
      salaryMax: jobInfo.salaryMax,
      position: jobInfo.position,
      workingForm: jobInfo.workingForm,
      technologies: jobInfo.technologies,
      jobId: jobInfo.id,
    };

    res.json({
      code: "success",
      message: "Thành công!",
      cvDetail: itemFinal,
    });
  } catch (error) {
    console.log(error);
    res.json({
      code: "error",
      message: "Không lấy được dữ liệu!",
    });
  }
};

// Từ chối xóa đơn để giữ lịch sử
const cvDelete = async (req: AccountRequest, res: Response) => {
  return res.status(405).json({
    code: "error",
    message: "Không thể xóa đơn ứng tuyển để giữ lịch sử",
  });
};

// Đổi trạng thái đơn và gửi thông báo cho ứng viên
const changeStatusPatch = async (req: AccountRequest, res: Response) => {
  try {
    const id = req.params.id;
    const companyId = req.account.id;
    const status = req.body.status;

    if (!applicationStatusHelper.isApplicationStatus(status) || status === "withdrawn") {
      return res.status(400).json({
        code: "error",
        message: "Trạng thái CV không hợp lệ!",
      });
    }

    if (typeof id !== "string") {
      return res.status(400).json({
        code: "error",
        message: "ID CV không hợp lệ!",
      });
    }

    const application = await findCVForCompany(id, companyId);
    if (!application) {
      return res.status(404).json({
        code: "error",
        message: "Không tìm thấy CV!",
      });
    }
    const { cv, job } = application;

    if (cv.status === "withdrawn") {
      return res.status(409).json({ code: "error", message: "Đơn đã rút không thể đổi trạng thái" });
    }
    // Bỏ qua yêu cầu không làm thay đổi trạng thái đơn.
    const previousStatus = cv.status ?? "initial";
    if (previousStatus === status) {
      return res.json({ code: "success", message: "Trạng thái đã được cập nhật" });
    }
    if (!applicationStatusHelper.isApplicationStatus(previousStatus) ||
        !applicationStatusHelper.canChangeApplicationStatus(previousStatus, status)) {
      return res.status(409).json({ code: "error", message: "Không thể chuyển sang vòng xét tuyển này" });
    }
    if (cv.userId && cv.jobId && applicationStatusHelper.isActiveApplicationStatus(status) && !await applicationIndexHelper.isApplicationIndexReadyForPair(cv.userId, cv.jobId)) {
      return res.status(503).json({ code: "error", message: "Hệ thống ứng tuyển đang được chuẩn bị" });
    }
    // Ghi trạng thái, lịch sử và thông báo cùng một lần để tránh thiếu mốc.
    const result = await CV.updateOne(
      { _id: cv._id, status: previousStatus === "initial" ? { $in: ["initial", null] } : previousStatus },
      {
        $set: { status, ...(cv.userId && cv.jobId ? { isActive: applicationStatusHelper.isActiveApplicationStatus(status) } : {}) },
        $push: {
          statusHistory: applicationStatusHelper.makeApplicationStatusHistory(previousStatus, status, companyId, "company"),
          ...(cv.userId ? {
            notifications: applicationNotificationHelper.makeApplicationNotification(cv.userId, "user", "application_status_changed", status, job.title),
          } : {}),
        },
      },
    );
    if (result.matchedCount === 0) {
      return res.status(409).json({
        code: "error",
        message: "Đơn đã thay đổi, vui lòng tải lại",
      });
    }

    return res.json({
      code: "success",
      message: "Đã cập nhật!",
    });
  } catch (error) {
    if (applicationStatusHelper.isApplicationDuplicateError(error)) {
      return res.status(409).json({ code: "error", message: "Ứng viên đã có đơn đang hiệu lực cho tin này" });
    }
    console.log(error);
    res.json({
      code: "error",
      message: "Không lấy được dữ liệu!",
    });
  }
};


export = {
  registerPost,
  loginPost,
  profilePatch,
  createJobPost,
  jobList,
  jobDetail,
  editJobPatch,
  changeJobStatus,
  deleteJobDel,
  list,
  detail,
  cvList,
  cvDetail,
  cvDelete,
  changeStatusPatch,
};
