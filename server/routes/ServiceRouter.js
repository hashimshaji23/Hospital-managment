import express from "express";
import multer from "multer";
import { createService, deleteService, getServiceById, getServices, updateService } from "../controllers/ServiceController.js";
import { protect, authorize } from "../middleware/authMiddleware.js";

import os from "os";

const upload = multer({ dest: os.tmpdir() });
const serviceRouter = express.Router();

serviceRouter.get("/", getServices);
serviceRouter.get("/:id", getServiceById);

serviceRouter.post('/', protect, authorize("admin"), upload.single("image"), createService);
serviceRouter.put("/:id", protect, authorize("admin"), upload.single('image'), updateService);

serviceRouter.delete("/:id", protect, authorize("admin"), deleteService);

export default serviceRouter