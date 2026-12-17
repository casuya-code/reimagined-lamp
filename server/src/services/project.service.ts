import { pool } from '../config/db';

export interface ProjectRow {
  id: string;
  user_id: string;
  title: string;
  scene_data: unknown;
  created_at: string;
  updated_at: string;
}

export async function listProjects(userId: string) {
  const { rows } = await pool.query<ProjectRow>(
    'SELECT id, title, created_at, updated_at FROM projects WHERE user_id = $1 ORDER BY updated_at DESC',
    [userId]
  );
  return rows;
}

export async function getProject(userId: string, id: string) {
  const { rows } = await pool.query<ProjectRow>(
    'SELECT id, user_id, title, scene_data, created_at, updated_at FROM projects WHERE id = $1 AND user_id = $2',
    [id, userId]
  );
  return rows[0];
}

export async function createProject(userId: string, title: string, sceneData: unknown) {
  const { rows } = await pool.query<ProjectRow>(
    `INSERT INTO projects (user_id, title, scene_data)
     VALUES ($1, $2, $3::jsonb)
     RETURNING id, user_id, title, scene_data, created_at, updated_at`,
    [userId, title, JSON.stringify(sceneData)]
  );
  return rows[0];
}

export async function updateProject(userId: string, id: string, title: string, sceneData: unknown) {
  const { rows } = await pool.query<ProjectRow>(
    `UPDATE projects SET title = $1, scene_data = $2::jsonb
     WHERE id = $3 AND user_id = $4
     RETURNING id, user_id, title, scene_data, created_at, updated_at`,
    [title, JSON.stringify(sceneData), id, userId]
  );
  return rows[0];
}

export async function deleteProject(userId: string, id: string) {
  const { rowCount } = await pool.query('DELETE FROM projects WHERE id = $1 AND user_id = $2', [id, userId]);
  return (rowCount || 0) > 0;
}
