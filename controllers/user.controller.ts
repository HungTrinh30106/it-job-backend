// Tài khoản ứng viên và quản lý đơn đã gửi

import type { Request, Response } from "express";
import AccountUser = require("../models/account-user.model");
import bcrypt = require("bcryptjs");
import jwt = require("jsonwebtoken");
import type { AccountRequest } from "../interfaces/request.interface";
import CV = require("../models/cv.model");
import AccountCompany = require("../models/account-company.model");
import Jobs = require("../models/jobs.model");
import moment = require("moment");
import paginationHelper = require("../helpers/pagination.helper");
import applicationOwnerHelper = require("../helpers/application-owner.helper");
import applicationNotificationHelper = require("../helpers/application-notification.helper");
import applicationStatusHelper = require("../helpers/application-status.helper");

// Đăng ký tài khoản và băm mật khẩu
const registerPost = async (req: Request, res: Response) => {
  try {
    const existAccount = await AccountUser.findOne({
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

    const newRecord = new AccountUser(req.body);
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

    const existAccount = await AccountUser.findOne({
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
        type: "user",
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
    const { avatar: _avatar, ...profile } = req.body;
    if (req.file) {
      profile.avatar = req.file.path;
    }

    await AccountUser.updateOne({ _id: req.account.id }, { $set: profile });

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

// Lấy danh sách đơn ứng tuyển thuộc tài khoản
const cvList = async (req: AccountRequest, res: Response) => {
  try {
    const email = req.account.email;

    const find = applicationOwnerHelper.getUserApplicationFilter(req.account.id, email);

    // Phân trang
    const totalRecord = await CV.countDocuments(find);
    const { limitItems, pagination } = paginationHelper.getPagination(req.query, totalRecord, 2);
    // Hết Phân trang

    const cvList = await CV.find(find).limit(limitItems).skip(pagination.skip).sort({
      createdAt: "desc",
    });

    if (!cvList) {
      return res.json({
        code: "error",
        message: "Không tìm thấy CV! ",
      });
    }

    const dataFinal = [];

    for (const item of cvList) {
      const jobInfo = await Jobs.findOne({ _id: item.jobId });
      const companyInfo = await AccountCompany.findOne({
        _id: jobInfo?.companyId,
      });

      if (jobInfo && companyInfo) {
        const itemFinal = {
          id: item.id,
          jobTitle: jobInfo.title,
          companyName: companyInfo.companyName,
          salaryMin: jobInfo.salaryMin,
          salaryMax: jobInfo.salaryMax,
          position: jobInfo.position,
          workingForm: jobInfo.workingForm,
          status: item.status ?? "initial",
          canWithdraw: item.userId === req.account.id && (item.status ?? "initial") === "initial",
          createdAt: moment(item.createdAt).format("HH:mm:ss - DD/MM/YYYY"),
        };
        dataFinal.push(itemFinal);
      }
    }

    res.json({
      code: "success",
      message: "Danh sách cv",
      cvList: dataFinal,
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

// Lấy chi tiết đơn sau khi kiểm tra quyền sở hữu
const cvDetail = async (req: AccountRequest, res: Response) => {
  try {
    const email = req.account.email;

    const account = await AccountUser.findOne({ email: email });
    if (!account) {
      return res.json({
        code: "error",
        message: "Không tìm thấy tài khoản! ",
      });
    }

    const find = { _id: req.params.id, ...applicationOwnerHelper.getUserApplicationFilter(req.account.id, email) };

    const cv = await CV.findOne(find);
    if (!cv) {
      return res.json({
        code: "error",
        message: "Không tìm thấy CV! ",
      });
    }

    const jobInfo = await Jobs.findOne({ _id: cv.jobId });
    const companyInfo = await AccountCompany.findOne({
      _id: jobInfo?.companyId,
    });

    if (jobInfo && companyInfo) {
      const dataFinal = {
        id: cv.id,
        fullName: cv.fullName,
        email: cv.email,
        phone: cv.phone,
        fileCV: cv.fileCV,
        coverLetter: cv.coverLetter ?? "",
        status: cv.status ?? "initial",
        statusHistory: cv.statusHistory ?? [],
        withdrawnAt: cv.withdrawnAt,
        canWithdraw: cv.userId === req.account.id && (cv.status ?? "initial") === "initial",
        jobTitle: jobInfo.title,
        jobId: jobInfo.id,
        companyName: companyInfo.companyName,
        salaryMin: jobInfo.salaryMin,
        salaryMax: jobInfo.salaryMax,
        technologies: jobInfo.technologies,
        position: jobInfo.position,
        workingForm: jobInfo.workingForm,
      };
      res.json({
        code: "success",
        message: "Chi tiết cv",
        cvDetail: dataFinal,
      });
    }
  } catch (error) {
    console.log(error);
    res.json({
      code: "error",
      message: "Đã có lỗi xảy ra",
    });
  }
};

// Rút đơn đang chờ xét và giữ lịch sử
const withdrawApplication = async (req: AccountRequest, res: Response) => {
  try {
    const id = req.params.id;
    if (typeof id !== "string" || !/^[a-f0-9]{24}$/i.test(id)) {
      return res.status(400).json({ code: "error", message: "ID đơn không hợp lệ" });
    }
    // Chỉ ID đã xác thực mới cho phép rút, kể cả khi đơn cũ trùng email.
    const owned = await CV.findOne({ _id: id, userId: req.account.id }).select("companyId jobId status");
    if (!owned) return res.status(404).json({ code: "error", message: "Không tìm thấy đơn ứng tuyển" });
    if ((owned.status ?? "initial") !== "initial") {
      return res.status(409).json({ code: "error", message: "Chỉ có thể rút đơn đang chờ xét" });
    }
    const companyId = owned.companyId || (owned.jobId
      ? (await Jobs.findOne({ _id: owned.jobId }).select("companyId"))?.companyId
      : undefined);
    // Rút đơn, ghi lịch sử và thông báo trong cùng một lần cập nhật.
    const application = await CV.findOneAndUpdate(
      { _id: id, userId: req.account.id, status: { $in: ["initial", null] } },
      {
        $set: { status: "withdrawn", isActive: false, withdrawnAt: new Date() },
        $push: {
          statusHistory: applicationStatusHelper.makeApplicationStatusHistory("initial", "withdrawn", req.account.id, "user"),
          ...(companyId ? {
            notifications: applicationNotificationHelper.makeApplicationNotification(companyId, "company", "application_withdrawn"),
          } : {}),
        },
      },
      { new: true },
    );
    if (!application) {
      return res.status(409).json({ code: "error", message: "Đơn đã thay đổi, vui lòng tải lại" });
    }

    return res.json({
      code: "success",
      message: "Đã rút đơn ứng tuyển",
      status: application.status,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      code: "error",
      message: "Không thể rút đơn ứng tuyển",
    });
  }
};


export = {
  registerPost,
  loginPost,
  profilePatch,
  cvList,
  cvDetail,
  withdrawApplication,
};
