
import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { authorizeWorkspace } from "../../middleware/authorizeWorkspace.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { listBoards, addBoard } from "./board.controller.js";

const router = Router();

router.use(authenticate);

router.get(
  "/:workspaceId",
  authorizeWorkspace,
  asyncHandler(listBoards)
);

router.post(
  "/:workspaceId",
  authorizeWorkspace,
  asyncHandler(addBoard)
);

export default router;
