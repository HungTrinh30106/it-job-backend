// Quy tắc trạng thái và chỉ mục đơn ứng tuyển

const applicationIndexName = "unique_active_application";
const applicationIndexKeys = { userId: 1, jobId: 1 } as const;
const applicationIndexFilter = {
  isActive: true,
  userId: { $type: "string" },
  jobId: { $type: "string" },
};

// Kiểm tra trạng thái có giữ đơn còn hiệu lực
const isActiveApplicationStatus = (status: string) =>
  status === "initial" || status === "approved";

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
  isActiveApplicationStatus,
  isApplicationDuplicateError,
};
