// Kiểm tra khoảng lương

// Kiểm tra hai mốc lương, với 0 là chưa đặt
const isValidSalaryRange = (
  salaryMin: number,
  salaryMax: number,
): boolean => {
  if (
    !Number.isFinite(salaryMin) ||
    !Number.isFinite(salaryMax) ||
    salaryMin < 0 ||
    salaryMax < 0
  ) {
    return false;
  }
  // Zero represents an unspecified bound.
  return salaryMin === 0 || salaryMax === 0 || salaryMin <= salaryMax;
};


export = {
  isValidSalaryRange,
};
