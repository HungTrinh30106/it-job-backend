// Đọc bộ lọc tìm việc và tạo điều kiện MongoDB

type JobSearchFilters = {
    salaryMin?: number;
    salaryMax?: number;
    postedWithin?: number;
  };

type ParsedFilters =
  | { valid: true; filters: JobSearchFilters }
  | { valid: false; message: string };

// Kiểm tra các tham số lọc việc từ URL
const parseJobSearchFilters = (query: {
  salaryMin?: unknown;
  salaryMax?: unknown;
  postedWithin?: unknown;
}): ParsedFilters => {
  const filters: JobSearchFilters = {};
  for (const key of ["salaryMin", "salaryMax"] as const) {
    const value = query[key];
    if (value === undefined) continue;
    if (typeof value !== "string" || !/^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(value)) {
      return { valid: false, message: "Mức lương phải là số dương" };
    }
    const amount = Number(value);
    if (!Number.isFinite(amount) || amount <= 0) {
      return { valid: false, message: "Mức lương phải là số dương" };
    }
    filters[key] = amount;
  }
  if (filters.salaryMin !== undefined && filters.salaryMax !== undefined &&
      filters.salaryMin > filters.salaryMax) {
    return { valid: false, message: "Lương tối thiểu phải nhỏ hơn hoặc bằng lương tối đa" };
  }
  if (query.postedWithin !== undefined) {
    if (typeof query.postedWithin !== "string" || !["1", "7", "30"].includes(query.postedWithin)) {
      return { valid: false, message: "Thời gian đăng phải là 1, 7 hoặc 30 ngày" };
    }
    filters.postedWithin = Number(query.postedWithin);
  }
  return { valid: true, filters };
};

// Chuyển bộ lọc tìm việc thành điều kiện MongoDB
const getJobSearchConditions = (filters: JobSearchFilters, now = new Date()) => {
  const { salaryMin, salaryMax, postedWithin } = filters;
  const conditions: Record<string, unknown>[] = [];
  if (salaryMin !== undefined || salaryMax !== undefined) {
    conditions.push({ $or: [{ salaryMin: { $gt: 0 } }, { salaryMax: { $gt: 0 } }] });
    if (salaryMin !== undefined) {
      conditions.push({ $or: [{ salaryMax: { $gte: salaryMin } }, { salaryMax: 0 }, { salaryMax: null }] });
    }
    if (salaryMax !== undefined) {
      conditions.push({ $or: [{ salaryMin: { $lte: salaryMax } }, { salaryMin: 0 }, { salaryMin: null }] });
    }
  }
  if (postedWithin !== undefined) {
    conditions.push({ createdAt: { $gte: new Date(now.getTime() - postedWithin * 86_400_000) } });
  }
  return conditions;
};

export = {
  parseJobSearchFilters,
  getJobSearchConditions,
};
