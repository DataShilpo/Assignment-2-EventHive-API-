import { Router } from "express";
import { authenticate, authorize } from "../../middleware/auth.middleware.js";
import { validate } from "../../middleware/validate.middleware.js";
import { idParams } from "../../utils/schemas.js";
import * as eventController from "./event.controller.js";
import { createEventSchema, listEventsQuerySchema } from "./event.schema.js";

export const eventRouter = Router();

// Public
eventRouter.get("/", validate({ query: listEventsQuerySchema }), eventController.getAllEvents);
eventRouter.get("/:id", validate({ params: idParams }), eventController.getEventById);

// Organizer only
eventRouter.post(
  "/",
  authenticate,
  authorize("organizer"),
  validate({ body: createEventSchema }),
  eventController.createEvent,
);
// For these two routes the role/ownership check lives in the service, AFTER the event is found:
// 401 (token) -> 400 (bad id) -> 404 (event missing) -> 403 (not the owner organizer) -> 400 (bad body)
eventRouter.patch("/:id", authenticate, validate({ params: idParams }), eventController.updateEvent);
eventRouter.delete("/:id", authenticate, validate({ params: idParams }), eventController.deleteEvent);
