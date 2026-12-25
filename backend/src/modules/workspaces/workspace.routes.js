import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { authorizeWorkspace } from "../../middleware/authorizeWorkspace.js";
import {
  getWorkspaces,
  createWorkspace,
  getWorkspaceMembers,
  inviteWorkspaceMember,
  getWorkspaceInvites,
  acceptWorkspaceInvitation,
} from "./workspace.controller.js";

const router = Router();

router.use(authenticate);

router.get("/", getWorkspaces);
router.post("/", createWorkspace);
router.get("/invites", getWorkspaceInvites);
router.post("/invites/:inviteId/accept", acceptWorkspaceInvitation);
router.get("/:workspaceId/members", authorizeWorkspace("member"), getWorkspaceMembers);
router.post("/:workspaceId/invites", authorizeWorkspace("admin"), inviteWorkspaceMember);

export default router;