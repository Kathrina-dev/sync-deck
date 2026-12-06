import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import {
  createCommentSchema,
  listComments,
  createComment,
} from "./comment.service.js";

const router = Router({ mergeParams: true });

router.use(authenticate);

router.get("/:taskId/comments", async (req, res, next) => {
  try {
    const comments = await listComments(req.params.taskId, req.user.id);
    return res.status(200).json({ comments });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    return next(error);
  }
});

router.post("/:taskId/comments", async (req, res, next) => {
  try {
    const parsed = createCommentSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: "Validation failed",
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const comment = await createComment(
      req.params.taskId,
      req.user.id,
      parsed.data.content
    );
    return res.status(201).json({ comment });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    return next(error);
  }
});

export default router;