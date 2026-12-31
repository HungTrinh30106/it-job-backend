// Tạo dữ liệu thông báo cho đơn ứng tuyển

import type { NotificationRole, ApplicationNotificationType } from "../interfaces/notification.interface";

// Tạo thông báo với người nhận và thời điểm đọc ban đầu
const makeApplicationNotification = (
  recipientId: string,
  recipientRole: NotificationRole,
  type: ApplicationNotificationType,
  status?: string,
  jobTitle?: string | null,
) => ({
  recipientId,
  recipientRole,
  type,
  ...(status ? { status } : {}),
  ...(jobTitle ? { jobTitle } : {}),
  createdAt: new Date(),
  readAt: null,
});

export = {
  makeApplicationNotification,
};
