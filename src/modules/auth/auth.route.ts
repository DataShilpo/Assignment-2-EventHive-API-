import { Router } from "express";
import { validate } from "../../middleware/validate.middleware.js";
import * as authController from "./auth.controller.js";
import { loginSchema, signupSchema } from "./auth.schema.js";

export const authRouter = Router();

authRouter.post("/signup", validate({ body: signupSchema }), authController.signup);
authRouter.post("/login", validate({ body: loginSchema }), authController.login);
