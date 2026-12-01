import type { Request, Response } from "express";
import { requireUser } from "../../utils/requireUser.js";
import { sendSuccess } from "../../utils/response.js";
import * as eventService from "./event.service.js";

export const createEvent = async (req: Request, res: Response): Promise<void> => {
  const event = await eventService.createEvent(requireUser(req), req.body);
  sendSuccess(res, 201, "Event created successfully", event);
};

export const getAllEvents = async (_req: Request, res: Response): Promise<void> => {
  const { search } = res.locals.query as { search?: string };
  const events = await eventService.getAllEvents(search);
  sendSuccess(res, 200, "Events retrieved successfully", events);
};

export const getEventById = async (req: Request, res: Response): Promise<void> => {
  const event = await eventService.getEventById(Number(req.params.id));
  sendSuccess(res, 200, "Event retrieved successfully", event);
};

export const updateEvent = async (req: Request, res: Response): Promise<void> => {
  const event = await eventService.updateEvent(requireUser(req), Number(req.params.id), req.body);
  sendSuccess(res, 200, "Event updated successfully", event);
};

export const deleteEvent = async (req: Request, res: Response): Promise<void> => {
  await eventService.deleteEvent(requireUser(req), Number(req.params.id));
  sendSuccess(res, 200, "Event deleted successfully", null);
};
