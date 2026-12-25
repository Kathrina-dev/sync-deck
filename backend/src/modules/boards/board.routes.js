import { Router } from "express";
import { getBoardSummary } from "./board.summary.js";
import { authenticate } from "../../middleware/authenticate.js";
import { authorizeBoard } from "../../middleware/authorizeBoard.js";
import {
	getBoards,
	createBoard,
	updateBoard,
	getBoardMembers,
	deleteBoardMember,
	getBoardInvitations,
	acceptBoardInvitation,
	inviteBoardMember,
} from "./board.controller.js";

const router = Router();

router.use(authenticate);
router.get("/", getBoards);
router.get("/summary", getBoardSummary);
router.post("/", createBoard);
router.get("/invites", getBoardInvitations);
router.post("/invites/:inviteId/accept", acceptBoardInvitation);
router.patch("/:boardId", authorizeBoard("admin"), updateBoard);
router.get("/:boardId/members", authorizeBoard("member"), getBoardMembers);
router.delete("/:boardId/members/:userId", authorizeBoard("admin"), deleteBoardMember);
router.post("/:boardId/invites", authorizeBoard("admin"), inviteBoardMember);

export default router;