
import * as boardService from "./board.service.js";

export async function listBoards(req, res) {
  const boards = await boardService.getBoards(
    req.params.workspaceId
  );

  res.json({
    success: true,
    data: boards
  });
}

export async function addBoard(req, res) {
  const board = await boardService.createBoard({
    workspaceId: req.params.workspaceId,
    name: req.body.name,
    description: req.body.description,
    userId: req.user.id
  });

  res.status(201).json({
    success: true,
    data: board
  });
}
