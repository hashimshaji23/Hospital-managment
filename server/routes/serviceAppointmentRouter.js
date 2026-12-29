import express from "express";
import { protect, authorize } from "../middleware/authMiddleware.js";

import {
    cancelServiceAppointment,
    confirmServicePayment,
    createServiceAppointment,
    deleteServiceAppointment,
    getServiceAppointmentById,
    getServiceAppointmentByPatient,
    getServiceAppointments,
    getServiceAppointmentStats,
    updateServiceAppointment,
} from "../controllers/serviceAppointmentController.js";

const serviceAppointmentRouter = express.Router();

serviceAppointmentRouter.get("/", protect, authorize("admin"), getServiceAppointments);
serviceAppointmentRouter.get("/confirm", confirmServicePayment);
serviceAppointmentRouter.get("/stats/summary", protect, authorize("admin"), getServiceAppointmentStats);

serviceAppointmentRouter.post("/", protect, createServiceAppointment);
serviceAppointmentRouter.get("/me", protect, getServiceAppointmentByPatient);

serviceAppointmentRouter.get("/:id", protect, getServiceAppointmentById);
serviceAppointmentRouter.put("/:id", protect, authorize("admin"), updateServiceAppointment);
serviceAppointmentRouter.post("/:id/cancel", protect, cancelServiceAppointment);
serviceAppointmentRouter.delete("/:id", protect, authorize("admin"), deleteServiceAppointment);

export default serviceAppointmentRouter;
