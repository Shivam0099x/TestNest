import { Router } from "express";
import {
  login,
  logout,
  register,
  getme,
  updateProfile,
  changePassword,
  forgotPassword,
  resetPassword,
  deleteAccount,
} from "../controllers/user.controllers.js";
import { authUser } from "../middlewares/auth.middleware.js";
import { createRateLimiter } from "../middlewares/rateLimit.middleware.js";

const router = new Router();

const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: "Too many authentication attempts, please try again later",
});

router.post("/login", authLimiter, login);
router.post("/logout", logout);
router.post("/register", authLimiter, register);
router.post("/forgot-password", authLimiter, forgotPassword);
router.post("/reset-password", resetPassword);
router.get("/get-me", authUser, getme);
router.patch("/me", authUser, updateProfile);
router.patch("/change-password", authUser, changePassword);
router.delete("/me", authUser, deleteAccount);

export default router;