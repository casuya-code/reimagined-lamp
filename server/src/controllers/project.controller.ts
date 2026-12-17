import { Request, Response } from 'express';
import { z } from 'zod';
import { ApiError } from '../middleware/error.middleware';
import * as projects from '../services/project.service';

export const projectSchema = z.object({
  title: z.string().min(1).max(200),
  sceneData: z.record(z.unknown()),
});

function userId(req: Request) {
  if (!req.user) throw new ApiError(401, 'Authentication required');
  return req.user.sub;
}

export async function list(req: Request, res: Response) {
  res.json({ projects: await projects.listProjects(userId(req)) });
}

export async function get(req: Request, res: Response) {
  const project = await projects.getProject(userId(req), req.params.id);
  if (!project) throw new ApiError(404, 'Project not found');
  res.json({ project });
}

export async function create(req: Request, res: Response) {
  const { title, sceneData } = req.body as z.infer<typeof projectSchema>;
  const project = await projects.createProject(userId(req), title, sceneData);
  res.status(201).json({ project });
}

export async function update(req: Request, res: Response) {
  const { title, sceneData } = req.body as z.infer<typeof projectSchema>;
  const project = await projects.updateProject(userId(req), req.params.id, title, sceneData);
  if (!project) throw new ApiError(404, 'Project not found');
  res.json({ project });
}

export async function remove(req: Request, res: Response) {
  const ok = await projects.deleteProject(userId(req), req.params.id);
  if (!ok) throw new ApiError(404, 'Project not found');
  res.json({ ok: true });
}
