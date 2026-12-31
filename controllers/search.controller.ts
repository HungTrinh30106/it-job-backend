// Tìm kiếm và lọc việc làm

import { Request, Response } from "express";
import Jobs from "../models/jobs.model";
import AccountCompany from "../models/account-company.model";
import CityList from "../models/city-list.model";
import { getPagination } from "../helpers/pagination.helper";
import { publicJobFilter } from "../helpers/job-status.helper";
import { isDeadlineExpired } from "../helpers/job-limits.helper";
import { getJobSearchConditions, parseJobSearchFilters } from "../helpers/job-search-filter.helper";
import { getSalarySortPipeline, parseJobSearchSort } from "../helpers/job-search-sort.helper";

// Tìm việc theo bộ lọc, sắp xếp và phân trang
export const search = async (req: Request, res: Response) => {
  try {
    const sortBy = parseJobSearchSort(req.query.sortBy);
    if (!sortBy) {
      return res.status(400).json({ code: "error", message: "Cách sắp xếp không hợp lệ" });
    }
    const parsed = parseJobSearchFilters(req.query);
    if (!parsed.valid) {
      return res.status(400).json({ code: "error", message: parsed.message });
    }
    const dataFinal: any = [];

    const find: any = publicJobFilter();
    const conditions = getJobSearchConditions(parsed.filters);
    if (conditions.length) find.$and = conditions;

    if (req.query.language) {
      find.technologies = req.query.language;
    }
    const city = req.query.city
      ? await CityList.findOne({ name: `${req.query.city}` })
      : null;

    if (req.query.city && !city) {
      find.companyId = { $in: [] };
    } else if (req.query.city || req.query.company) {
      const companyFilter: Record<string, unknown> = {};
      if (city) {
        companyFilter.city = city.id;
      }
      if (req.query.company) {
        companyFilter.companyName = `${req.query.company}`;
      }

      const companies = await AccountCompany.find(companyFilter);
      find.companyId = { $in: companies.map((company) => company.id) };
    }

    if (req.query.keyword) {
      const regex = new RegExp(`${req.query.keyword}`, "i");
      find.title = regex;
    }

    if (req.query.position) {
      find.position = req.query.position;
    }

    if (req.query.workingForm) {
      find.workingForm = req.query.workingForm;
    }

    // Phân trang
    const totalRecord = await Jobs.countDocuments(find);
    const { limitItems, pagination } = getPagination(req.query, totalRecord, 2);
    // Hết phân trang

    const jobs = sortBy === "salary_desc"
      ? await Jobs.aggregate(getSalarySortPipeline(find, pagination.skip, limitItems))
      : await Jobs.find(find)
          .limit(limitItems)
          .skip(pagination.skip)
          .sort({ createdAt: -1, _id: -1 });

    for (const item of jobs) {
      const companyInfo = await AccountCompany.findOne({
        _id: item.companyId,
      });
      const cityInfo = await CityList.findOne({ _id: companyInfo?.city });

      if (companyInfo && cityInfo) {
        const itemFinal = {
          id: item._id,
          applicationDeadline: item.applicationDeadline,
          openings: item.openings,
          isExpired: isDeadlineExpired(item.applicationDeadline),
          companyLogo: companyInfo.logo,
          title: item.title,
          companyName: companyInfo.companyName,
          salaryMin: item.salaryMin,
          salaryMax: item.salaryMax,
          position: item.position,
          workingForm: item.workingForm,
          cityName: cityInfo.name,
          technologies: item.technologies,
        };
        dataFinal.push(itemFinal);
      }
    }

    res.json({
      code: "success",
      message: "Thành công",
      jobs: dataFinal,
      pagination: pagination,
    });
  } catch (error) {
    console.log(error);
    res.json({
      code: "error",
      message: "Đã có lỗi xảy ra",
    });
  }
};
