import { Router } from "express";
import { authUser } from "../middlewares/auth.middleware.js";
import {
  createCategory,
  getAllCategories,
  updateCategory,
  deleteCategory,
} from "../controllers/category.controllers.js";

const router = new Router();

router.post("/", authUser, createCategory);
router.get("/", authUser, getAllCategories);
router.put("/:id", authUser, updateCategory);
router.delete("/:id", authUser, deleteCategory);

export default router;
