// Kiểu người nhận và loại thông báo ứng tuyển
export type NotificationRole = "user" | "company";
export type ApplicationNotificationType =
  | "application_received"
  | "application_status_changed"
  | "application_withdrawn";
