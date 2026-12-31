// Kiểm tra hạn ứng tuyển và số lượng tuyển

// Kiểm tra thời điểm hiện tại đã đến hạn hay chưa
const isDeadlineExpired = (
  deadline: Date | null | undefined,
  now: Date = new Date(),
): boolean => Boolean(deadline && now.getTime() >= deadline.getTime());

// Form gửi chuỗi; chỉ cập nhật trường thực sự có trong request.
const parseJobLimits = (body: Record<string, unknown>) => {
  const result: { applicationDeadline?: Date | null; openings?: number | null } = {};
  if (body.applicationDeadline !== undefined) {
    const value = body.applicationDeadline;
    if (value === null || value === "") result.applicationDeadline = null;
    else {
      if (typeof value !== "string" ||
          !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?(Z|[+-]\d{2}:\d{2})$/.test(value)) {
        throw new Error("Hạn ứng tuyển phải là thời điểm ISO có múi giờ");
      }
      const [year, month, day, hour, minute, second] = value.match(/\d+/g)!.slice(0, 6).map(Number);
      const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
      const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
      if (month < 1 || month > 12 || day < 1 || day > days[month - 1] ||
          hour > 23 || minute > 59 || second > 59) throw new Error("Hạn ứng tuyển không hợp lệ");
      const date = new Date(value);
      if (!Number.isFinite(date.getTime())) throw new Error("Hạn ứng tuyển không hợp lệ");
      result.applicationDeadline = date;
    }
  }
  if (body.openings !== undefined) {
    const value = body.openings;
    if (value === null || value === "") result.openings = null;
    else {
      if ((typeof value !== "number" && typeof value !== "string") ||
          (typeof value === "string" && !/^\d+$/.test(value))) {
        throw new Error("Số lượng tuyển phải là số nguyên dương");
      }
      const count = Number(value);
      if (!Number.isSafeInteger(count) || count < 1) throw new Error("Số lượng tuyển phải là số nguyên dương");
      result.openings = count;
    }
  }
  return result;
};


export = {
  isDeadlineExpired,
  parseJobLimits,
};
