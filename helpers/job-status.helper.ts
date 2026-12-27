export const jobStatuses = ["draft", "published", "paused", "closed"] as const;
export type JobStatus = (typeof jobStatuses)[number];

const transitions: Record<JobStatus, readonly JobStatus[]> = {
  draft: ["published", "closed"],
  published: ["paused", "closed"],
  paused: ["published", "closed"],
  closed: [],
};

export const isJobStatus = (value: unknown): value is JobStatus =>
  typeof value === "string" && (jobStatuses as readonly string[]).includes(value);

export const canChangeJobStatus = (current: unknown, next: unknown): boolean =>
  isJobStatus(current) && isJobStatus(next) && transitions[current].includes(next);

// Tin cũ chưa có status vẫn được xem là đang xuất bản.
export const effectiveJobStatus = (status: unknown): JobStatus | undefined =>
  status === undefined ? "published" : isJobStatus(status) ? status : undefined;

export const publicJobFilter = () => ({
  $or: [{ status: "published" as const }, { status: { $exists: false } }],
});
