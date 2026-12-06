import { createWorkspaceSchema } from "./workspace.validation.js";
import { listWorkspacesForUser, createWorkspaceForUser } from "./workspace.service.js";

export async function getWorkspaces(req, res, next) {
  try {
    const workspaces = await listWorkspacesForUser(req.user.id);
    return res.status(200).json({ workspaces });
  } catch (error) {
    return next(error);
  }
}

export async function createWorkspace(req, res, next) {
  try {
    const parsed = createWorkspaceSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: "Validation failed",
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const workspace = await createWorkspaceForUser(req.user.id, parsed.data);
    return res.status(201).json({ workspace });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    return next(error);
  }
}