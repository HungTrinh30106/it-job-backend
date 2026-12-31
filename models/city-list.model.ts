// Mô hình danh mục tỉnh thành

import mongoose = require("mongoose");

const schema = new mongoose.Schema({
  name: String,
});

const CityList = mongoose.model("CityList", schema, "city-list");

export = CityList;
