// Tính thông số phân trang dùng chung

// Đọc số nguyên dương hoặc dùng giá trị mặc định
const positiveInteger = (value: unknown, fallback: number): number => {
  if (typeof value !== "string" || !/^\d+$/.test(value)) {
    return fallback;
  }
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : fallback;
};

// Tính số trang, trang hiện tại và số bản ghi cần bỏ qua
const getPagination = (
  query: { page?: unknown; limitItem?: unknown },
  totalRecord: number,
  defaultLimit = 10,
) => {
  const limitItems = Math.min(positiveInteger(query.limitItem, defaultLimit), 50);
  const totalPage = Math.ceil(totalRecord / limitItems);
  const page = Math.min(positiveInteger(query.page, 1), Math.max(totalPage, 1));
  const skip = (page - 1) * limitItems;

  return {
    limitItems,
    pagination: { totalPage, totalRecord, currentPage: page, skip },
  };
};


export = {
  getPagination,
};
