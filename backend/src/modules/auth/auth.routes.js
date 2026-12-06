import { Router } from "express";
import { z } from "zod";
import { register, login, me } from "./auth.controller.js";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../utils/asyncHandler.js";

const router = Router();

const registerSchema = z.object({
  username: z.string().min(3).max(50),
  email: z.string().email(),
  password: z.string().min(8)
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

router.post("/register", asyncHandler(async (req, res) => {
  req.body = registerSchema.parse(req.body);
  await register(req, res);
}));

router.post("/login", asyncHandler(async (req, res) => {
  req.body = loginSchema.parse(req.body);
  await login(req, res);
}));

router.get("/me", authenticate, me);

export { registerSchema, loginSchema };
export default router;
