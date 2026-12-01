import { Router } from "express";
import { authenticate } from "../../middleware/auth.middleware.js";
import { validate } from "../../middleware/validate.middleware.js";
import { idParams } from "../../utils/schemas.js";
import * as bookingController from "./booking.controller.js";
import { createBookingSchema } from "./booking.schema.js";

export const bookingRouter = Router();

// Any authenticated user (attendee or organizer)
bookingRouter.use(authenticate);

bookingRouter.post("/", validate({ body: createBookingSchema }), bookingController.createBooking);
bookingRouter.get("/", bookingController.getUserBookings);
bookingRouter.patch("/:id/cancel", validate({ params: idParams }), bookingController.cancelBooking);
