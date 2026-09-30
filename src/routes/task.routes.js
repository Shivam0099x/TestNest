import { Router } from "express";
import { authUser } from "../middlewares/auth.middleware.js";
import {
  getAllTask,
  getTaskById,
  createTask,
  updateTask,
  toggleTaskStatus,
  deleteTask,
  getTrashTasks,
  restoreTask,
  toggleArchiveTask,
  togglePinTask,
  addSubtask,
  toggleSubtask,
  bulkUpdateStatus,
  bulkDeleteTasks,
  getTaskStats,
} from "../controllers/task.controllers.js";

const router = new Router();

router.get("/stats", authUser, getTaskStats);
router.get("/trash", authUser, getTrashTasks);
router.patch("/bulk-status", authUser, bulkUpdateStatus);
router.delete("/bulk-delete", authUser, bulkDeleteTasks);

router.post("/", authUser, createTask);
router.get("/", authUser, getAllTask);
router.get("/:id", authUser, getTaskById);
router.put("/:id", authUser, updateTask);
router.patch("/:id/toggle", authUser, toggleTaskStatus);
router.patch("/:id/restore", authUser, restoreTask);
router.patch("/:id/archive", authUser, toggleArchiveTask);
router.patch("/:id/pin", authUser, togglePinTask);
router.post("/:id/subtasks", authUser, addSubtask);
router.patch("/:id/subtasks/:subId", authUser, toggleSubtask);
router.delete("/:id", authUser, deleteTask);

export default router;