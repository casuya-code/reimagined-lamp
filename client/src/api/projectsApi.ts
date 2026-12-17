import { apiFetch, del, post, put } from './httpClient';
import type { Project, ProjectSummary, SceneData } from '../types/studio.types';

export function listProjects() {
  return apiFetch<{ projects: ProjectSummary[] }>('/api/projects');
}

export function getProject(id: string) {
  return apiFetch<{ project: Project }>(`/api/projects/${id}`);
}

export function createProject(title: string, sceneData: SceneData) {
  return post<{ project: Project }>('/api/projects', { title, sceneData });
}

export function updateProject(id: string, title: string, sceneData: SceneData) {
  return put<{ project: Project }>(`/api/projects/${id}`, { title, sceneData });
}

export function deleteProject(id: string) {
  return del<{ ok: true }>(`/api/projects/${id}`);
}
