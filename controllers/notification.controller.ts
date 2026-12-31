// Đọc và đánh dấu thông báo ứng tuyển

import type { Response } from "express";
import mongooseModule = require("mongoose");
import type { PipelineStage } from "mongoose";
const { Types } = mongooseModule;
import type { AccountRequest } from "../interfaces/request.interface";
import CV = require("../models/cv.model");
import paginationHelper = require("../helpers/pagination.helper");
import type { NotificationRole } from "../interfaces/notification.interface";

// Tách thông báo và lọc đúng người nhận trong MongoDB
const matchingNotifications = (recipientId: string, role: NotificationRole): PipelineStage[] => [
  { $match: { notifications: { $elemMatch: { recipientId, recipientRole: role } } } },
  { $unwind: "$notifications" },
  { $match: { "notifications.recipientId": recipientId, "notifications.recipientRole": role } },
];

// Đếm tổng số và số thông báo chưa đọc
const notificationTotals = async (recipientId: string, role: NotificationRole) => {
  const totals = await CV.aggregate<{ total: number; unread: number }>([
    ...matchingNotifications(recipientId, role),
    { $group: { _id: null, total: { $sum: 1 },
      unread: { $sum: { $cond: [{ $eq: ["$notifications.readAt", null] }, 1, 0] } } } },
  ]);
  return totals[0] ?? { total: 0, unread: 0 };
};

// Trả số thông báo chưa đọc cho vai trò hiện tại
const unreadCount = (role: NotificationRole) => async (req: AccountRequest, res: Response) => {
  try {
    const totals = await notificationTotals(req.account.id, role);
    return res.json({ code: "success", unread: totals.unread });
  } catch {
    return res.status(500).json({ code: "error", message: "Không đếm được thông báo" });
  }
};

// Lấy danh sách thông báo theo thứ tự mới nhất
const listNotifications = (role: NotificationRole) => async (req: AccountRequest, res: Response) => {
  try {
    const matching = matchingNotifications(req.account.id, role);
    const totals = await notificationTotals(req.account.id, role);
    const { limitItems, pagination } = paginationHelper.getPagination(req.query, totals.total);
    const notifications = await CV.aggregate([
      ...matching,
      { $sort: { "notifications.createdAt": -1, "notifications._id": -1 } },
      { $skip: pagination.skip },
      { $limit: limitItems },
      { $project: { _id: 0, id: "$notifications._id", applicationId: "$_id",
        type: "$notifications.type", status: "$notifications.status",
        jobTitle: "$notifications.jobTitle",
        createdAt: "$notifications.createdAt", readAt: "$notifications.readAt" } },
    ]);
    return res.json({ code: "success", notifications, unread: totals.unread, pagination });
  } catch {
    return res.status(500).json({ code: "error", message: "Không tải được thông báo" });
  }
};

// Đánh dấu thông báo của đúng người nhận là đã đọc
const readNotification = (role: NotificationRole) => async (req: AccountRequest, res: Response) => {
  const id = req.params.id;
  if (typeof id !== "string" || !/^[a-f0-9]{24}$/i.test(id)) {
    return res.status(400).json({ code: "error", message: "ID thông báo không hợp lệ" });
  }
  try {
    // Chỉ cập nhật phần tử thông báo thuộc đúng người nhận.
    const eventId = new Types.ObjectId(id);
    const recipient = { recipientId: req.account.id, recipientRole: role };
    const result = await CV.updateOne(
      { notifications: { $elemMatch: { _id: eventId, ...recipient } } },
      { $set: { "notifications.$[event].readAt": new Date() } },
      { arrayFilters: [{ "event._id": eventId, "event.recipientId": recipient.recipientId,
        "event.recipientRole": role, "event.readAt": null }] },
    );
    if (!result.matchedCount) return res.status(404).json({ code: "error", message: "Không tìm thấy thông báo" });
    return res.json({ code: "success", message: "Đã đánh dấu đã đọc" });
  } catch {
    return res.status(500).json({ code: "error", message: "Không cập nhật được thông báo" });
  }
};


export = {
  unreadCount,
  listNotifications,
  readNotification,
};
