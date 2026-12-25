import { Request, Response } from "express";
import Jobs from "../models/jobs.model";
import AccountCompany from "../models/account-company.model";
import CityList from "../models/city-list.model";

export const search = async (req: Request, res: Response) => {
  try {
    const dataFinal: any = [];
    let pagination: any = {};

    const find: any = {};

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
    const limitItems = 2;
    let page = 1;
    if (req.query.page && parseInt(`${req.query.page}`) > 0) {
      page = parseInt(`${req.query.page}`);
    }
    const skip = (page - 1) * limitItems;
    const totalRecord = await Jobs.countDocuments(find);
    const totalPage = Math.ceil(totalRecord / limitItems);
    pagination = {
      totalPage: totalPage,
      totalRecord: totalRecord,
      currentPage: page,
      skip: skip,
    };
    // Hết phân trang

    const jobs = await Jobs.find(find)
      .limit(limitItems)
      .skip(skip)
      .sort({ createdAt: "desc" });

    for (const item of jobs) {
      const companyInfo = await AccountCompany.findOne({
        _id: item.companyId,
      });
      const cityInfo = await CityList.findOne({ _id: companyInfo?.city });

      if (companyInfo && cityInfo) {
        const itemFinal = {
          id: item._id,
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
