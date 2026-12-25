import { createBoardSchema, updateBoardSchema } from "./board.validation.js";
import { z } from "zod";
import {
  listBoardsForUser,
  createBoard as createBoardService,
  updateBoard as updateBoardService,
  listBoardMembers,
  removeBoardMember,
  createBoardInvite,
  listPendingBoardInvites,
  acceptBoardInvite,
} from "./board.service.js";

const inviteBoardMemberSchema = z.object({
  email: z.string().trim().email(),
  role: z.enum(["admin", "member"]).default("member"),
});

export async function getBoards(req, res, next) {
  try {
    const boards = await listBoardsForUser(req.user.id);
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

    const board = await createBoardService(req.user.id, parsed.data);
    return res.status(201).json({ board });
  } catch (error) {
    return next(error);
  }
}

export async function updateBoard(req, res) {
  const parsed = updateBoardSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0].message });
  }

  const board = await updateBoardService(req.params.boardId, parsed.data);
  if (!board) return res.status(404).json({ error: "Board not found" });
  return res.json({ board });
}

export async function getBoardMembers(req, res, next) {
  try {
    const members = await listBoardMembers(req.params.boardId);
    return res.status(200).json({ members });
  } catch (error) {
    return next(error);
  }
}

export async function deleteBoardMember(req, res, next) {
  if (req.params.userId === req.user.id) {
    return res.status(400).json({ error: "You cannot remove yourself from this board" });
  }
  try {
    await removeBoardMember(req.params.boardId, req.params.userId);
    return res.status(200).json({ removed: true });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    return next(error);
  }
}

export async function getBoardInvitations(req, res, next) {
  try {
    const invitations = await listPendingBoardInvites(req.user.id);
    return res.status(200).json({ invitations });
  } catch (error) {
    return next(error);
  }
}

export async function acceptBoardInvitation(req, res, next) {
  try {
    const board = await acceptBoardInvite(req.params.inviteId, req.user.id);
    return res.status(200).json({ board });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    return next(error);
  }
}

export async function inviteBoardMember(req, res, next) {
  try {
    const parsed = inviteBoardMemberSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: "Validation failed",
        details: parsed.error.flatten().fieldErrors,
      });
    }
    const invitation = await createBoardInvite({
      boardId: req.params.boardId,
      email: parsed.data.email,
      role: parsed.data.role,
      invitedBy: req.user.id,
    });
    return res.status(201).json({ invitation });
  } catch (error) {
    return next(error);
  }
}