import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { getWorkspaces, createWorkspace } from "./workspace.controller.js";

const router = Router();

router.use(authenticate);
router.get("/", getWorkspaces);
router.post("/", createWorkspace);

export default router;