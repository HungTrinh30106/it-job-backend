// Tìm kiếm và lọc việc làm

import type { Request, Response } from "express";
import Jobs = require("../models/jobs.model");
import AccountCompany = require("../models/account-company.model");
import CityList = require("../models/city-list.model");
import paginationHelper = require("../helpers/pagination.helper");
import jobStatusHelper = require("../helpers/job-status.helper");
import jobLimitsHelper = require("../helpers/job-limits.helper");
import jobSearchFilterHelper = require("../helpers/job-search-filter.helper");
import jobSearchSortHelper = require("../helpers/job-search-sort.helper");

// Tìm việc theo bộ lọc, sắp xếp và phân trang
const search = async (req: Request, res: Response) => {
  try {
    const sortBy = jobSearchSortHelper.parseJobSearchSort(req.query.sortBy);
    if (!sortBy) {
      return res.status(400).json({ code: "error", message: "Cách sắp xếp không hợp lệ" });
    }
    const parsed = jobSearchFilterHelper.parseJobSearchFilters(req.query);
    if (!parsed.valid) {
      return res.status(400).json({ code: "error", message: parsed.message });
    }
    const dataFinal: any = [];

    const find: any = jobStatusHelper.publicJobFilter();
    const conditions = jobSearchFilterHelper.getJobSearchConditions(parsed.filters);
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
    const { limitItems, pagination } = paginationHelper.getPagination(req.query, totalRecord, 2);
    // Hết phân trang

    const jobs = sortBy === "salary_desc"
      ? await Jobs.aggregate(jobSearchSortHelper.getSalarySortPipeline(find, pagination.skip, limitItems))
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
          isExpired: jobLimitsHelper.isDeadlineExpired(item.applicationDeadline),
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


export = {
  search,
};
