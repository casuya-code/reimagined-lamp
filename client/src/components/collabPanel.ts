import { getState, setCollab, upsertCollabUser, removeCollabUser, toSceneData, loadSceneData } from '../state/appStore';
import { makePanelDraggable } from '../interactions/panelDragger';
import { toast } from './toast';

let es: EventSource | null = null;
let applyingRemote = false;
let autoShareTimer: number | null = null;
let lastRemoteSyncAt = 0;

export function isApplyingRemote() { return applyingRemote; }

export function mountCollabPanel(root: HTMLElement) {
  const panel = document.createElement('div');
  panel.className = 'panel collab-panel';
  panel.style.cssText = 'right:16px;top:420px;width:300px;max-height:260px;overflow:auto;display:none;';
  panel.innerHTML = `
    <header data-handle><span>Collaboration</span><span class="panel-sub">Live session</span></header>
    <div class="body" style="padding:8px;display:flex;flex-direction:column;gap:8px;">
      <div class="field"><label>Room</label><input data-room value="default" /></div>
      <div class="field"><label>Your name</label><input data-name value="Artist" /></div>
      <div class="controls wrap">
        <button class="ghost small" data-connect>Connect</button>
        <button class="ghost small" data-disconnect>Disconnect</button>
        <button class="ghost small" data-share-scene>Share Scene</button>
        <button class="ghost small" data-request-sync>Request Sync</button>
      </div>
      <label class="row"><input type="checkbox" data-auto-share /> <span>Auto-share scene (every 5s)</span></label>
      <div class="muted small" data-status>Status: offline</div>
      <div class="muted small" style="font-weight:600;">People</div>
      <div data-users class="muted small"></div>
      <div><span class="tip" data-tip="Shares selection/presence and scene snapshots over the built-in collab relay. Use Auto-share or Share Scene.">i</span></div>
    </div>`;
  root.appendChild(panel);
  makePanelDraggable(panel, panel.querySelector<HTMLElement>('[data-handle]')!);

  const roomEl = panel.querySelector<HTMLInputElement>('[data-room]')!;
  const nameEl = panel.querySelector<HTMLInputElement>('[data-name]')!;
  const statusEl = panel.querySelector<HTMLElement>('[data-status]')!;
  const usersEl = panel.querySelector<HTMLElement>('[data-users]')!;

  async function post(type: string, payload: any) {
    const s = getState().collab;
    if (!s.connected) return;
    try {
      await fetch('/api/collab/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ room: s.room, userId: s.userId, type, payload }),
      });
    } catch { /* ignore */ }
  }

  function connect() {
    const room = roomEl.value.trim() || 'default';
    const name = nameEl.value.trim() || 'Artist';
    disconnect();
    setCollab({ enabled: true, room, userName: name, status: 'connecting...', users: {} });
    const s = getState().collab;
    const url = `/api/collab/stream?room=${encodeURIComponent(room)}&userId=${encodeURIComponent(s.userId)}&name=${encodeURIComponent(name)}`;
    es = new EventSource(url);
    es.onopen = () => { setCollab({ connected: true, status: 'connected' }); render(); toast('Collab connected'); };
    es.onerror = () => { setCollab({ connected: false, status: 'disconnected (retrying...)' }); render(); };
    es.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        handleMessage(msg);
      } catch { /* ignore */ }
    };
  }

  function disconnect() {
    if (es) { es.close(); es = null; }
    if (autoShareTimer) { window.clearInterval(autoShareTimer); autoShareTimer = null; }
    setCollab({ connected: false, enabled: false, status: 'offline', users: {} });
    render();
  }

  function handleMessage(msg: any) {
    if (msg.type === 'presence-list') {
      const users: any = {};
      (msg.users || []).forEach((u: any) => { users[u.id] = { id: u.id, name: u.name, color: '#7c6cff', lastSeen: Date.now() }; });
      setCollab({ users });
      render();
      return;
    }
    if (msg.type === 'presence-join') {
      upsertCollabUser({ id: msg.user.id, name: msg.user.name, color: '#43d6c0', lastSeen: Date.now() });
      render(); return;
    }
    if (msg.type === 'presence-leave') {
      removeCollabUser(msg.userId); render(); return;
    }
    if (msg.type === 'selection' && msg.from !== getState().collab.userId) {
      upsertCollabUser({ id: msg.from, name: getState().collab.users[msg.from]?.name || 'Peer', color: '#ffb86b', selectedJoint: msg.payload?.selectedJoint ?? null, selectedPropId: msg.payload?.selectedPropId ?? null, lastSeen: Date.now() });
      render(); return;
    }
    if (msg.type === 'sync-request' && msg.from !== getState().collab.userId) {
      // respond with scene if auto-share is on
      const auto = (panel.querySelector('[data-auto-share]') as HTMLInputElement | null)?.checked;
      if (auto) { void post('scene-sync', { sceneData: toSceneData() }).catch(() => {}); }
      return;
    }
    if (msg.type === 'scene-sync' && msg.from !== getState().collab.userId) {
      // apply remote scene snapshot (basic stale guard)
      try {
        applyingRemote = true;
        const payload = msg.payload;
        const at = Number(msg.at || Date.now());
        if (at < lastRemoteSyncAt) return;
        if (payload?.sceneData) {
          lastRemoteSyncAt = at;
          loadSceneData(payload.sceneData, getState().currentProjectId, payload.sceneData.meta?.title || getState().projectTitle, getState().lastSavedServerUpdatedAt);
          setCollab({ status: `connected (last sync ${new Date(at).toLocaleTimeString()})` });
          toast('Scene synced from collaborator');
        }
      } finally {
        applyingRemote = false;
      }
      render();
      return;
    }
  }

  panel.querySelector('[data-connect]')?.addEventListener('click', connect);
  panel.querySelector('[data-disconnect]')?.addEventListener('click', disconnect);
  panel.querySelector('[data-share-scene]')?.addEventListener('click', async () => {
    const s = getState();
    if (!s.collab.connected) return toast('Connect to a room first', 'error');
    await post('scene-sync', { sceneData: toSceneData() });
    toast('Scene shared to room');
  });
  panel.querySelector('[data-request-sync]')?.addEventListener('click', async () => {
    const s = getState();
    if (!s.collab.connected) return toast('Connect to a room first', 'error');
    await post('sync-request', { fromName: s.collab.userName });
    toast('Sync request sent');
  });
  panel.querySelector<HTMLInputElement>('[data-auto-share]')?.addEventListener('change', (e) => {
    const on = (e.target as HTMLInputElement).checked;
    if (autoShareTimer) { window.clearInterval(autoShareTimer); autoShareTimer = null; }
    if (on) {
      autoShareTimer = window.setInterval(async () => {
        const s = getState();
        if (!s.collab.connected) return;
        await post('scene-sync', { sceneData: toSceneData() });
      }, 5000);
      toast('Auto-share enabled');
    } else {
      toast('Auto-share disabled');
    }
  });

  function render() {
    const s = getState();
    panel.style.display = s.collabPanelVisible ? '' : 'none';
    roomEl.value = s.collab.room;
    nameEl.value = s.collab.userName;
    statusEl.textContent = `Status: ${s.collab.status}${s.collab.connected ? ` (room: ${s.collab.room})` : ''}`;
    const users = Object.values(s.collab.users);
    usersEl.innerHTML = users.length ? users.map(u => `<div>• ${u.name}${u.id === s.collab.userId ? ' (you)' : ''}${u.selectedJoint ? ` — ${u.selectedJoint}` : ''}</div>`).join('') : '<div>No peers yet.</div>';
  }

  // expose a small API for studio to broadcast selection
  (window as any).__collabPost = post;

  return { render, panel, connect, disconnect, post };
}
