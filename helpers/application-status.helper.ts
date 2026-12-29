export const applicationIndexName = "unique_active_application";
export const applicationIndexKeys = { userId: 1, jobId: 1 } as const;
export const applicationIndexFilter = {
  isActive: true,
  userId: { $type: "string" },
  jobId: { $type: "string" },
};

export const isActiveApplicationStatus = (status: string) =>
  status === "initial" || status === "approved";

export const isApplicationDuplicateError = (error: unknown): boolean => {
  if (!error || typeof error !== "object") return false;
  const mongoError = error as { code?: number; keyPattern?: Record<string, unknown>; message?: string };
  return mongoError.code === 11000 && Boolean(
    (mongoError.keyPattern?.userId && mongoError.keyPattern?.jobId) ||
    mongoError.message?.includes(applicationIndexName),
  );
};
