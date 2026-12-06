import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { pool } from "../../config/database.js";
import * as service from "./task.service.js";

const router = Router();

router.use(authenticate);

router.get("/board/:boardId", asyncHandler(async (req, res) => {
  // TODO: Verify the user is a member of the board's workspace.
  const tasks = await service.getBoardTasks(req.params.boardId);

  res.json({ success: true, data: tasks });
}));

router.post("/", asyncHandler(async (req, res) => {
  // TODO: Validate request and verify board membership.
  const task = await service.createTask({
    ...req.body,
    userId: req.user.id
  });

  res.status(201).json({ success: true, data: task });
}));

router.patch("/:taskId/move", asyncHandler(async (req, res) => {
  // TODO: Verify board membership and validate destination.
  const task = await service.moveTask({
    taskId: req.params.taskId,
    ...req.body
  });

  res.json({ success: true, data: task });
}));

export default router;