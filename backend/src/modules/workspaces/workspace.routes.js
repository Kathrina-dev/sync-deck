import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { authorizeWorkspace } from "../../middleware/authorizeWorkspace.js";
import {
  getWorkspaces,
  createWorkspace,
  getWorkspaceMembers,
  inviteWorkspaceMember,
} from "./workspace.controller.js";

const router = Router();

router.use(authenticate);

router.get("/", getWorkspaces);
router.post("/", createWorkspace);
router.get("/:workspaceId/members", authorizeWorkspace("member"), getWorkspaceMembers);
router.post("/:workspaceId/invites", authorizeWorkspace("admin"), inviteWorkspaceMember);

export default router;