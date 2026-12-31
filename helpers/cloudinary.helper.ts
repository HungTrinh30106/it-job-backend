// Cấu hình lưu tệp trên Cloudinary

import cloudinaryModule = require("cloudinary");
const { v2: cloudinary } = cloudinaryModule;
import multerStorageCloudinary = require("multer-storage-cloudinary");
const { CloudinaryStorage } = multerStorageCloudinary;

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
});


export = {
  storage,
};
