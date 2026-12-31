// Tạo dữ liệu thông báo cho đơn ứng tuyển

export type NotificationRole = "user" | "company";
export type ApplicationNotificationType =
  | "application_received"
  | "application_status_changed"
  | "application_withdrawn";

// Tạo thông báo với người nhận và thời điểm đọc ban đầu
export const makeApplicationNotification = (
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
