import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import {
  getBoardTasks,
  createTask,
  updateTask,
  moveTask,
  deleteTask,
  updateTaskLabel,
} from "./task.controller.js";

const router = Router();

router.use(authenticate);
router.get("/board/:boardId", getBoardTasks);
router.post("/", createTask);
router.patch("/:taskId", updateTask);
router.patch("/:taskId/move", moveTask);
router.delete("/:taskId", deleteTask);
router.post("/:taskId/labels", updateTaskLabel);
router.delete("/:taskId/labels", updateTaskLabel);

export default router;