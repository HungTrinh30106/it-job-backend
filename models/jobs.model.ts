// Mô hình tin tuyển dụng

import mongoose = require("mongoose");
import jobStatusHelper = require("../helpers/job-status.helper");

const schema = new mongoose.Schema(
  {
    companyId: String,
    status: { type: String, enum: jobStatusHelper.jobStatuses },
    applicationDeadline: { type: Date, default: null },
    openings: { type: Number, default: null, min: 1, validate: (v: number | null) => v == null || Number.isSafeInteger(v) },
    title: String,
    salaryMin: Number,
    salaryMax: Number,
    position: String,
    workingForm: String,
    technologies: Array,
    description: String,
    images: Array,
  },
  {
    timestamps: true,
  },
);

const Jobs = mongoose.model("Jobs", schema, "jobs");
export = Jobs;
