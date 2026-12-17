import { getProject, listProjects, deleteProject } from '../api/projectsApi';
import { loadSceneData, getState, setState } from '../state/appStore';
import { toast } from './toast';
import { makePanelDraggable } from '../interactions/panelDragger';
import type { ProjectSummary } from '../types/studio.types';

export function mountProjectsPanel(root: HTMLElement, opts: { onLoaded?: () => void } = {}) {
  const panel = document.createElement('div');
  panel.className = 'panel projects-panel';
  panel.style.display = 'none';
  panel.innerHTML = `
    <header data-handle>
      <span>Projects & Templates</span>
      <div class="controls">
        <button class="ghost small" data-refresh>Refresh</button>
        <button class="ghost small" data-close>Close</button>
      </div>
    </header>
    <div class="body">
      <div class="muted small" style="margin-bottom:8px;">Templates</div>
      <div class="controls wrap" style="margin-bottom:10px;">
        <button class="ghost small" data-template="empty">Empty</button>
        <button class="ghost small" data-template="wave">Wave</button>
        <button class="ghost small" data-template="walk">Walk</button>
      </div>
      <hr class="sep" />
      <div class="muted small" data-project-status></div>
      <div class="project-list" data-list></div>
    </div>`;
  root.appendChild(panel);

  const listEl = panel.querySelector<HTMLElement>('[data-list]')!;
  const statusEl = panel.querySelector<HTMLElement>('[data-project-status]')!;

  async function refresh() {
    statusEl.textContent = 'Loading...';
    try {
      const { projects } = await listProjects();
      render(projects);
      statusEl.textContent = projects.length ? `${projects.length} project(s)` : 'No saved projects yet.';
    } catch (err) {
      statusEl.textContent = 'Failed to load projects.';
      toast((err as Error).message, 'error');
    }
  }

  function render(projects: ProjectSummary[]) {
    const currentId = getState().currentProjectId;
    listEl.innerHTML = '';
    projects.forEach((p) => {
      const row = document.createElement('div');
      row.className = 'project-row' + (p.id === currentId ? ' active' : '');
      row.innerHTML = `
        <button class="project-open" data-open="${p.id}">
          <span class="project-title">${escapeHtml(p.title)}</span>
          <span class="project-meta">${new Date(p.updated_at).toLocaleString()}</span>
        </button>
        <button class="ghost small danger-text" data-delete="${p.id}" title="Delete">Delete</button>`;
      row.querySelector('[data-open]')?.addEventListener('click', async () => {
        try {
          if (getState().dirty && !confirm('Discard unsaved changes and open this project?')) return;
          const { project } = await getProject(p.id);
          loadSceneData(project.scene_data, project.id, project.title);
          toast(`Opened "${project.title}"`);
          opts.onLoaded?.();
          await refresh();
          hide();
        } catch (err) {
          toast((err as Error).message, 'error');
        }
      });
      row.querySelector('[data-delete]')?.addEventListener('click', async () => {
        if (!confirm(`Delete "${p.title}"? This cannot be undone.`)) return;
        try {
          await deleteProject(p.id);
          if (getState().currentProjectId === p.id) {
            // Detach current scene from deleted server record; keep local work.
            setState({ currentProjectId: null, dirty: true, lastSavedAt: null });
          }
          toast('Project deleted');
          await refresh();
        } catch (err) {
          toast((err as Error).message, 'error');
        }
      });
      listEl.appendChild(row);
    });
  }

  function escapeHtml(s: string) {
    return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
  }

  panel.querySelector('[data-refresh]')?.addEventListener('click', refresh);
  panel.querySelector('[data-close]')?.addEventListener('click', hide);
  panel.querySelectorAll<HTMLButtonElement>('[data-template]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (getState().dirty && !confirm('Discard unsaved changes and load this template?')) return;
      const kind = btn.dataset.template;
      if (kind === 'empty') {
        loadSceneData({ version: 5, joints: {}, keyframes: [], timeline: { duration: 10, currentTime: 0, playing: false, loop: true, playbackSpeed: 1 } } as any, null, 'Empty Scene');
      } else if (kind === 'wave') {
        loadSceneData({ version: 5, joints: {}, keyframes: [
          { id: crypto.randomUUID(), time: 0, joints: { upperArmR:{x:0,y:0,z:-1.2}, forearmR:{x:-0.2,y:0,z:0} } },
          { id: crypto.randomUUID(), time: 0.5, joints: { upperArmR:{x:0,y:0,z:-1.5}, forearmR:{x:-0.8,y:0,z:0} } },
          { id: crypto.randomUUID(), time: 1.0, joints: { upperArmR:{x:0,y:0,z:-1.2}, forearmR:{x:-0.2,y:0,z:0} } },
        ], timeline: { duration: 2, currentTime: 0, playing: false, loop: true, playbackSpeed: 1 } } as any, null, 'Wave Template');
      } else if (kind === 'walk') {
        loadSceneData({ version: 5, joints: {}, keyframes: [
          { id: crypto.randomUUID(), time: 0, joints: { thighL:{x:0.5,y:0,z:0}, thighR:{x:-0.5,y:0,z:0}, shinL:{x:0.2,y:0,z:0}, shinR:{x:0.6,y:0,z:0}, upperArmL:{x:-0.4,y:0,z:0}, upperArmR:{x:0.4,y:0,z:0} } },
          { id: crypto.randomUUID(), time: 0.5, joints: { thighL:{x:-0.5,y:0,z:0}, thighR:{x:0.5,y:0,z:0}, shinL:{x:0.6,y:0,z:0}, shinR:{x:0.2,y:0,z:0}, upperArmL:{x:0.4,y:0,z:0}, upperArmR:{x:-0.4,y:0,z:0} } },
          { id: crypto.randomUUID(), time: 1.0, joints: { thighL:{x:0.5,y:0,z:0}, thighR:{x:-0.5,y:0,z:0}, shinL:{x:0.2,y:0,z:0}, shinR:{x:0.6,y:0,z:0}, upperArmL:{x:-0.4,y:0,z:0}, upperArmR:{x:0.4,y:0,z:0} } },
        ], timeline: { duration: 1, currentTime: 0, playing: false, loop: true, playbackSpeed: 1 } } as any, null, 'Walk Template');
      }
      toast('Template loaded');
      opts.onLoaded?.();
      hide();
    });
  });
  makePanelDraggable(panel, panel.querySelector<HTMLElement>('[data-handle]')!);

  function show() { panel.style.display = ''; refresh(); }
  function hide() { panel.style.display = 'none'; }
  function toggle() { if (panel.style.display === 'none') show(); else hide(); }

  return { show, hide, toggle, refresh };
}
