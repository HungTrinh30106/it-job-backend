// Quy tắc trạng thái và chỉ mục đơn ứng tuyển

const applicationIndexName = "unique_active_application";
const applicationIndexKeys = { userId: 1, jobId: 1 } as const;
const applicationIndexFilter = {
  isActive: true,
  userId: { $type: "string" },
  jobId: { $type: "string" },
};

// Các vòng xét tuyển cố định và trạng thái kết thúc.
const applicationStatuses = [
  "initial", "approved", "technical_interview", "hr_interview",
  "offer", "hired", "rejected", "withdrawn",
] as const;
type ApplicationStatus = (typeof applicationStatuses)[number];

const transitions: Record<ApplicationStatus, readonly ApplicationStatus[]> = {
  initial: ["approved", "rejected"],
  approved: ["technical_interview", "rejected"],
  technical_interview: ["hr_interview", "rejected"],
  hr_interview: ["offer", "rejected"],
  offer: ["hired", "rejected"],
  hired: [],
  rejected: ["initial"],
  withdrawn: [],
};

// Kiểm tra trạng thái và các vòng chuyển tiếp trước khi cập nhật đơn.
const isApplicationStatus = (value: unknown): value is ApplicationStatus =>
  typeof value === "string" && (applicationStatuses as readonly string[]).includes(value);

const getNextApplicationStatuses = (current: unknown): readonly ApplicationStatus[] =>
  isApplicationStatus(current) ? transitions[current] : [];

const canChangeApplicationStatus = (current: unknown, next: unknown): boolean =>
  isApplicationStatus(current) && isApplicationStatus(next) && transitions[current].includes(next);

// Kiểm tra trạng thái có giữ đơn còn hiệu lực
const activeApplicationStatuses: readonly ApplicationStatus[] = [
  "initial", "approved", "technical_interview", "hr_interview", "offer", "hired",
];
const isActiveApplicationStatus = (status: string) =>
  activeApplicationStatuses.some((item) => item === status);

// Tạo một mốc lịch sử cho lần nộp, chuyển vòng hoặc rút đơn.
const makeApplicationStatusHistory = (
  fromStatus: ApplicationStatus | null,
  toStatus: ApplicationStatus,
  actorId: string,
  actorRole: "user" | "company",
) => ({ fromStatus, toStatus, actorId, actorRole, changedAt: new Date() });

// Nhận diện lỗi trùng đơn từ MongoDB
const isApplicationDuplicateError = (error: unknown): boolean => {
  if (!error || typeof error !== "object") return false;
  const mongoError = error as { code?: number; keyPattern?: Record<string, unknown>; message?: string };
  return mongoError.code === 11000 && Boolean(
    (mongoError.keyPattern?.userId && mongoError.keyPattern?.jobId) ||
    mongoError.message?.includes(applicationIndexName),
  );
};


export = {
  applicationIndexName,
  applicationIndexKeys,
  applicationIndexFilter,
  applicationStatuses,
  activeApplicationStatuses,
  isApplicationStatus,
  getNextApplicationStatuses,
  canChangeApplicationStatus,
  makeApplicationStatusHistory,
  isActiveApplicationStatus,
  isApplicationDuplicateError,
};
