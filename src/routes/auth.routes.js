import { Router } from "express";
import { login, logout, register, getme } from "../controllers/user.controllers.js";
import { authUser } from "../middlewares/auth.middleware.js";

const router = new Router()

router.post("/login",login)
router.post("/logout",logout)
router.post("/register",register)
router.get("/get-me",authUser, getme)

export default router;