// Quy tắc chuyển trạng thái tin tuyển dụng

export const jobStatuses = ["draft", "published", "paused", "closed"] as const;
export type JobStatus = (typeof jobStatuses)[number];

const transitions: Record<JobStatus, readonly JobStatus[]> = {
  draft: ["published", "closed"],
  published: ["paused", "closed"],
  paused: ["published", "closed"],
  closed: [],
};

// Kiểm tra giá trị có phải trạng thái tin hợp lệ
export const isJobStatus = (value: unknown): value is JobStatus =>
  typeof value === "string" && (jobStatuses as readonly string[]).includes(value);

// Kiểm tra có được chuyển giữa hai trạng thái tin
export const canChangeJobStatus = (current: unknown, next: unknown): boolean =>
  isJobStatus(current) && isJobStatus(next) && transitions[current].includes(next);

// Tin cũ chưa có status vẫn được xem là đang xuất bản.
export const effectiveJobStatus = (status: unknown): JobStatus | undefined =>
  status === undefined ? "published" : isJobStatus(status) ? status : undefined;

// Tạo điều kiện chỉ lấy tin công khai
export const publicJobFilter = () => ({
  $or: [{ status: "published" as const }, { status: { $exists: false } }],
});
