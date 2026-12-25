import { z } from "zod";
import { createWorkspaceSchema } from "./workspace.validation.js";
import {
  listWorkspacesForUser,
  createWorkspaceForUser,
  createWorkspaceInvite,
  listPendingWorkspaceInvites,
  acceptWorkspaceInvite,
  listWorkspaceMembers,
} from "./workspace.service.js";

const inviteMemberSchema = z.object({
  email: z.string().trim().email(),
  role: z.enum(["admin", "member"]).default("member"),
});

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

export async function getWorkspaceInvites(req, res, next) {
  try {
    const invitations = await listPendingWorkspaceInvites(req.user.id);
    return res.status(200).json({ invitations });
  } catch (error) {
    return next(error);
  }
}

export async function acceptWorkspaceInvitation(req, res, next) {
  try {
    const workspace = await acceptWorkspaceInvite(req.params.inviteId, req.user.id);
    return res.status(200).json({ workspace });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    return next(error);
  }
}

export async function getWorkspaceMembers(req, res, next) {
  try {
    const members = await listWorkspaceMembers(req.params.workspaceId);
    return res.status(200).json({ members });
  } catch (error) {
    return next(error);
  }
}

export async function inviteWorkspaceMember(req, res, next) {
  try {
    const parsed = inviteMemberSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: "Validation failed",
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const invitation = await createWorkspaceInvite({
      workspaceId: req.params.workspaceId,
      email: parsed.data.email,
      role: parsed.data.role,
      invitedBy: req.user.id,
    });

    return res.status(201).json({
      invitation,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    return next(error);
  }
}