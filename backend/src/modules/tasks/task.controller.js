import {
  createTaskSchema,
  updateTaskSchema,
  moveTaskSchema,
} from "./task.validation.js";
import {
  listTasksByBoard,
  createTaskInBoard,
  updateTaskById,
  moveTaskById,
  deleteTaskById,
} from "./task.service.js";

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
    return res.status(200).json({ task });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    return next(error);
  }
}

export async function deleteTask(req, res, next) {
  try {
    await deleteTaskById(req.params.taskId, req.user.id);
    return res.status(200).json({ deleted: true, id: req.params.taskId });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    return next(error);
  }
}