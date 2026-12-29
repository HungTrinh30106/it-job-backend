// Đơn cũ chưa có userId hoặc companyId. Giữ cách đọc cũ cho các đơn đó.
export const getUserApplicationFilter = (userId: string, email: string) => ({
  $or: [
    { userId },
    { userId: { $exists: false }, email },
  ],
});

export const getCompanyApplicationFilter = (companyId: string, jobIds: string[]) => ({
  $or: [
    { companyId },
    { companyId: { $exists: false }, jobId: { $in: jobIds } },
  ],
});
