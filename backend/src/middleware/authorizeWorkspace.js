import { getWorkspaceMembership } from "../modules/auth/auth.service.js";

const ROLE_RANK = {
  member: 1,
  admin: 2,
  owner: 3,
};

export function authorizeWorkspace(minRole = "member") {
  return async (req, res, next) => {
    try {
      const workspaceId =
        req.params.workspaceId || req.body?.workspaceId || req.query?.workspaceId;

      if (!workspaceId) {
        return res.status(400).json({ error: "workspaceId is required" });
      }

      const membership = await getWorkspaceMembership(workspaceId, req.user.id);
      if (!membership) {
        return res.status(403).json({ error: "Access denied to this workspace" });
      }

      if (ROLE_RANK[membership.role] < ROLE_RANK[minRole]) {
        return res.status(403).json({ error: "Insufficient workspace permissions" });
      }

      req.workspaceMembership = membership;
      return next();
    } catch (error) {
      return next(error);
    }
  };
}