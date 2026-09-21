import { Router } from "express";
import { authUser } from "../middlewares/auth.middleware.js";
import {getAllTask, createTask, updateTask, deleteTask} from "../controllers/task.controllers.js"


const router = new Router()

router.post("/",authUser, createTask)
router.get("/",authUser, getAllTask)
router.put("/:id", authUser,updateTask)
router.delete("/:id",authUser, deleteTask)


export default router;