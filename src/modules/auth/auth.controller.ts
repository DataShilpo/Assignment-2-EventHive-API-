import type { Request, Response } from "express";
import { sendSuccess } from "../../utils/response.js";
import * as authService from "./auth.service.js";

export const signup = async (req: Request, res: Response): Promise<void> => {
  const user = await authService.signup(req.body);
  sendSuccess(res, 201, "User registered successfully", user);
};

export const login = async (req: Request, res: Response): Promise<void> => {
  const data = await authService.login(req.body);
  sendSuccess(res, 200, "Login successful", data);
};
