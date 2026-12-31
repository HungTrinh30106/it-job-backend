// Quy tắc chuyển trạng thái tin tuyển dụng

const jobStatuses = ["draft", "published", "paused", "closed"] as const;
type JobStatus = (typeof jobStatuses)[number];

const transitions: Record<JobStatus, readonly JobStatus[]> = {
  draft: ["published", "closed"],
  published: ["paused", "closed"],
  paused: ["published", "closed"],
  closed: [],
};

// Kiểm tra giá trị có phải trạng thái tin hợp lệ
const isJobStatus = (value: unknown): value is JobStatus =>
  typeof value === "string" && (jobStatuses as readonly string[]).includes(value);

// Kiểm tra có được chuyển giữa hai trạng thái tin
const canChangeJobStatus = (current: unknown, next: unknown): boolean =>
  isJobStatus(current) && isJobStatus(next) && transitions[current].includes(next);

// Tin cũ chưa có status vẫn được xem là đang xuất bản.
const effectiveJobStatus = (status: unknown): JobStatus | undefined =>
  status === undefined ? "published" : isJobStatus(status) ? status : undefined;

// Tạo điều kiện chỉ lấy tin công khai
const publicJobFilter = () => ({
  $or: [{ status: "published" as const }, { status: { $exists: false } }],
});

export = {
  jobStatuses,
  isJobStatus,
  canChangeJobStatus,
  effectiveJobStatus,
  publicJobFilter,
};
