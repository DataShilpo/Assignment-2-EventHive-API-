import express from "express";
import { errorHandler, notFoundHandler } from "./middleware/error.middleware.js";
import { authRouter } from "./modules/auth/auth.route.js";
import { bookingRouter } from "./modules/booking/booking.route.js";
import { eventRouter } from "./modules/event/event.route.js";

const app = express();

app.use(express.json());

app.get("/", (_req, res) => {
  res.status(200).json({ success: true, message: "EventHive API is running", data: null });
});

app.use("/api/v1/auth", authRouter);
app.use("/api/v1/events", eventRouter);
app.use("/api/v1/bookings", bookingRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
