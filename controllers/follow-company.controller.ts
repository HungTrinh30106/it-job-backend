// Theo dõi và hủy theo dõi doanh nghiệp

import { Response } from "express";
import { AccountRequest } from "../interfaces/request.interface";
import AccountCompany from "../models/account-company.model";
import FollowCompany from "../models/follow-company.model";
import { getPagination } from "../helpers/pagination.helper";

// Kiểm tra ID theo định dạng ObjectId
const validId = (id: unknown): id is string =>
  typeof id === "string" && /^[a-f0-9]{24}$/i.test(id);

// Trả lỗi khi ID không hợp lệ
const invalidId = (res: Response) =>
  res.status(400).json({ code: "error", message: "ID công ty không hợp lệ" });

// Trả lỗi khi không xử lý được dữ liệu
const failure = (res: Response) =>
  res.status(500).json({ code: "error", message: "Không xử lý được danh sách theo dõi" });

// Theo dõi doanh nghiệp, tránh tạo bản ghi trùng
export const followCompany = async (req: AccountRequest, res: Response) => {
  const companyId = req.params.id;
  if (!validId(companyId)) return invalidId(res);
  const userId = req.account.id;
  try {
    if (!(await AccountCompany.exists({ _id: companyId }))) {
      return res.status(404).json({ code: "error", message: "Không tìm thấy công ty" });
    }
    await FollowCompany.init();
    try {
      await FollowCompany.updateOne(
        { userId, companyId },
        { $setOnInsert: { userId, companyId } },
        { upsert: true },
      );
    } catch (error) {
      if (!(typeof error === "object" && error !== null && "code" in error && error.code === 11000)) {
        throw error;
      }
    }
    return res.json({ code: "success", message: "Đã theo dõi công ty" });
  } catch {
    return failure(res);
  }
};

// Hủy theo dõi doanh nghiệp
export const unfollowCompany = async (req: AccountRequest, res: Response) => {
  const companyId = req.params.id;
  if (!validId(companyId)) return invalidId(res);
  try {
    await FollowCompany.deleteOne({ userId: req.account.id, companyId });
    return res.json({ code: "success", message: "Đã hủy theo dõi công ty" });
  } catch {
    return failure(res);
  }
};

// Kiểm tra trạng thái theo dõi doanh nghiệp
export const followCompanyStatus = async (req: AccountRequest, res: Response) => {
  const companyId = req.params.id;
  if (!validId(companyId)) return invalidId(res);
  try {
    const record = await FollowCompany.exists({ userId: req.account.id, companyId });
    return res.json({ code: "success", following: Boolean(record) });
  } catch {
    return failure(res);
  }
};

// Lấy danh sách doanh nghiệp đang theo dõi
export const followedCompanyList = async (req: AccountRequest, res: Response) => {
  try {
    const filter = { userId: req.account.id };
    const totalRecord = await FollowCompany.countDocuments(filter);
    const { limitItems, pagination } = getPagination(req.query, totalRecord);
    const records = await FollowCompany.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(pagination.skip)
      .limit(limitItems)
      .populate("companyId", "companyName logo city address")
      .lean();
    return res.json({
      code: "success",
      companies: records.filter((record) => record.companyId != null),
      pagination,
    });
  } catch {
    return failure(res);
  }
};
