import type { Request, Response } from "express";
import { requireUser } from "../../utils/requireUser.js";
import { sendSuccess } from "../../utils/response.js";
import * as bookingService from "./booking.service.js";

export const createBooking = async (req: Request, res: Response): Promise<void> => {
  const booking = await bookingService.createBooking(requireUser(req), req.body);
  sendSuccess(res, 201, "Tickets booked successfully", booking);
};

export const getUserBookings = async (req: Request, res: Response): Promise<void> => {
  const bookings = await bookingService.getUserBookings(requireUser(req));
  sendSuccess(res, 200, "Bookings retrieved successfully", bookings);
};

export const cancelBooking = async (req: Request, res: Response): Promise<void> => {
  const booking = await bookingService.cancelBooking(requireUser(req), Number(req.params.id));
  sendSuccess(res, 200, "Booking cancelled successfully", booking);
};
