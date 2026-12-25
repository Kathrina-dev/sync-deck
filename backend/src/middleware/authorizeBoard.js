import { getBoardMembership } from "../modules/auth/auth.service.js";

const ROLE_RANK = {
  member: 1,
  admin: 2,
  owner: 3,
};

export function authorizeBoard(minRole = "member") {
  return async (req, res, next) => {
    try {
      const boardId = req.params.boardId || req.body?.boardId || req.query?.boardId;
      if (!boardId) {
        return res.status(400).json({ error: "boardId is required" });
      }

      const membership = await getBoardMembership(boardId, req.user.id);
      if (!membership) {
        return res.status(403).json({ error: "Access denied to this board" });
      }
      if (ROLE_RANK[membership.role] < ROLE_RANK[minRole]) {
        return res.status(403).json({ error: "Insufficient board permissions" });
      }

      req.boardMembership = membership;
      return next();
    } catch (error) {
      return next(error);
    }
  };
}
