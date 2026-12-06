import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { authorizeWorkspace } from "../../middleware/authorizeWorkspace.js";
import { getBoards, createBoard } from "./board.controller.js";

const router = Router();

router.use(authenticate);
router.get("/:workspaceId", authorizeWorkspace("member"), getBoards);
router.post("/:workspaceId", authorizeWorkspace("member"), createBoard);

export default router;