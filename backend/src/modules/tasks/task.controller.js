import {
  createTaskSchema,
  updateTaskSchema,
  moveTaskSchema,
  taskLabelSchema,
} from "./task.validation.js";
import {
  listTasksByBoard,
  createTaskInBoard,
  updateTaskById,
  moveTaskById,
  deleteTaskById,
  changeTaskLabel,
} from "./task.service.js";
import { emitToBoard, SOCKET_EVENTS } from "../../realtime/socket.events.js";


export async function getBoardTasks(req, res, next) {
  try {
    const tasks = await listTasksByBoard(req.params.boardId, req.user.id);
    return res.status(200).json({ tasks });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    return next(error);
  }
}

export async function createTask(req, res, next) {
  try {
    const parsed = createTaskSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: "Validation failed",
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const task = await createTaskInBoard(req.user.id, parsed.data);
    emitToBoard(task.board_id, SOCKET_EVENTS.TASK_CREATED, { task });
    return res.status(201).json({ task });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    return next(error);
  }
}

export async function updateTask(req, res, next) {
  try {
    const parsed = updateTaskSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: "Validation failed",
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const task = await updateTaskById(req.params.taskId, req.user.id, parsed.data);
    emitToBoard(task.board_id, SOCKET_EVENTS.TASK_UPDATED, { task });
    return res.status(200).json({ task });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    return next(error);
  }
}

export async function moveTask(req, res, next) {
  try {
    const parsed = moveTaskSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: "Validation failed",
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const task = await moveTaskById(req.params.taskId, req.user.id, parsed.data);
    emitToBoard(task.board_id, SOCKET_EVENTS.TASK_MOVED, { task });
    return res.status(200).json({ task });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    return next(error);
  }
}

export async function updateTaskLabel(req, res) {
  const add = req.method === "POST";
  const parsed = taskLabelSchema.safeParse(add ? req.body?.name : req.query.name);
  if (!parsed.success) {
    return res.status(400).json({ error: "A label must contain 1 to 50 characters" });
  }

  const task = await changeTaskLabel(req.params.taskId, req.user.id, parsed.data, add);
  emitToBoard(task.board_id, SOCKET_EVENTS.TASK_UPDATED, { task });
  return res.json({ task });
}

export async function deleteTask(req, res, next) {
  try {
    const deletedTask = await deleteTaskById(req.params.taskId, req.user.id);
    emitToBoard(deletedTask.board_id, SOCKET_EVENTS.TASK_DELETED, {
      id: req.params.taskId,
      boardId: deletedTask.board_id,
    });
    return res.status(200).json({ deleted: true, id: req.params.taskId });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    return next(error);
  }
}