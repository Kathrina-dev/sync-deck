import { createBoardSchema } from "./board.validation.js";
import { listBoardsByWorkspace, createBoardInWorkspace } from "./board.service.js";

export async function getBoards(req, res, next) {
  try {
    const boards = await listBoardsByWorkspace(req.params.workspaceId);
    return res.status(200).json({ boards });
  } catch (error) {
    return next(error);
  }
}

export async function createBoard(req, res, next) {
  try {
    const parsed = createBoardSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: "Validation failed",
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const board = await createBoardInWorkspace(
      req.params.workspaceId,
      req.user.id,
      parsed.data
    );
    return res.status(201).json({ board });
  } catch (error) {
    return next(error);
  }
}