// Kết nối ứng dụng với MongoDB

import mongoose = require("mongoose");
import dns = require("dns");

dns.setServers(["8.8.8.8", "8.8.4.4"]);

// Kết nối Mongoose với MongoDB
const connectDB = async () => {
  try {
    await mongoose.connect(`${process.env.DATABASE}`);
    console.log("Kết nối DB thành công");
  } catch (error) {
    console.log("kết nối DB thất bại");
    console.log(error);
  }
};


export = {
  connectDB,
};
