import { getState, installPlugin, removePlugin, togglePlugin, loadPluginRegistry, savePluginRegistry } from '../state/appStore';
import { makePanelDraggable } from '../interactions/panelDragger';
import { toast } from './toast';
import type { PluginManifest } from '../types/studio.types';

type PluginApi = {
  getState: typeof getState;
  toast: typeof toast;
  registerCommand: (cmd: { id: string; label: string; run: () => void }) => void;
  log: (...args: any[]) => void;
  on: (event: 'selection' | 'frame', handler: (payload: any) => void) => void;
};

const loaded = new Map<string, { commands: { id: string; label: string; run: () => void }[]; dispose?: () => void; handlers: Record<string, ((p:any)=>void)[]> }>();

export function emitPluginEvent(event: 'selection' | 'frame', payload: any) {
  for (const p of loaded.values()) {
    const hs = p.handlers[event] || [];
    for (const h of hs) { try { h(payload); } catch (e) { console.error('plugin handler error', e); } }
  }
}

export function getPluginCommands() {
  const out: { pluginId: string; id: string; label: string; run: () => void }[] = [];
  for (const [pluginId, v] of loaded) {
    for (const c of v.commands) out.push({ pluginId, ...c });
  }
  return out;
}

export async function runPlugin(manifest: PluginManifest) {
  if (!manifest.enabled) return;
  try {
    const code = manifest.entry;
    const commands: { id: string; label: string; run: () => void }[] = [];
    const handlers: Record<string, ((p:any)=>void)[]> = { selection: [], frame: [] };
    const api: PluginApi = {
      getState,
      toast,
      registerCommand: (cmd) => commands.push(cmd),
      log: (...args) => console.log(`[plugin:${manifest.id}]`, ...args),
      on: (event, handler) => { (handlers[event] ||= []).push(handler); },
    };
    // Execute plugin source as a function. Plugin should call registerCommand / return dispose.
    const fn = new Function('api', `"use strict";\n${code}\n; return (typeof plugin !== 'undefined' && plugin && typeof plugin.activate === 'function') ? plugin.activate(api) : (typeof activate === 'function' ? activate(api) : undefined);`);
    const result = fn(api);
    const dispose = typeof result === 'function' ? result : (result && typeof result.dispose === 'function' ? result.dispose : undefined);
    loaded.set(manifest.id, { commands, dispose, handlers });
  } catch (e) {
    console.error('Plugin load failed', manifest.id, e);
    loaded.set(manifest.id, { commands: [{ id: 'error', label: `Error: ${(e as Error).message}`, run: () => toast(String(e), 'error') }], handlers: {} });
  }
}

export function unloadPlugin(id: string) {
  const v = loaded.get(id);
  try { v?.dispose?.(); } catch {}
  loaded.delete(id);
}

export async function reloadPlugins() {
  for (const id of Array.from(loaded.keys())) unloadPlugin(id);
  const list = loadPluginRegistry();
  for (const p of list) if (p.enabled) await runPlugin(p);
}

export function mountPluginPanel(root: HTMLElement) {
  const panel = document.createElement('div');
  panel.className = 'panel plugin-panel';
  panel.style.cssText = 'left:16px;top:420px;width:340px;max-height:320px;overflow:auto;display:none;';
  panel.innerHTML = `
    <header data-handle><span>Plugins</span><span class="panel-sub">Extend studio</span></header>
    <div class="body" style="padding:8px;display:flex;flex-direction:column;gap:8px;">
      <div class="field"><label>Plugin name</label><input data-pl-name placeholder="My Plugin" /></div>
      <div class="field"><label>Plugin JS (entry source)</label><textarea data-pl-code rows="6" style="width:100%;background:#0f1320;color:#e8ecff;border:1px solid #2a3352;border-radius:8px;padding:6px;font-family:monospace;font-size:11px;">// Example plugin\nfunction activate(api){\n  api.registerCommand({ id:'hello', label:'Say Hello', run: () => api.toast('Hello from plugin!') });\n  api.log('loaded');\n}\n</textarea></div>
      <div class="controls wrap">
        <button class="ghost small" data-pl-install>Install / Update</button>
        <button class="ghost small" data-pl-reload>Reload Enabled</button>
        <button class="ghost small" data-pl-export>Export Registry</button>
        <label class="btn ghost small file-btn">Import Registry<input type="file" accept="application/json" data-pl-import hidden /></label>
      </div>
      <div class="controls wrap">
        <button class="ghost small" data-pl-template-hello>Template: Hello</button>
        <button class="ghost small" data-pl-template-select>Template: Selection Logger</button>
      </div>
      <div><span class="tip" data-tip="Plugins run local JS with a small API (getState, toast, registerCommand, on). Use for custom tools/commands.">i</span></div>
      <div data-pl-list></div>
      <div class="muted small" style="font-weight:600;">Plugin Commands</div>
      <div data-pl-commands></div>
    </div>`;
  root.appendChild(panel);
  makePanelDraggable(panel, panel.querySelector<HTMLElement>('[data-handle]')!);

  const nameEl = panel.querySelector<HTMLInputElement>('[data-pl-name]')!;
  const codeEl = panel.querySelector<HTMLTextAreaElement>('[data-pl-code]')!;
  const listEl = panel.querySelector<HTMLElement>('[data-pl-list]')!;
  const cmdsEl = panel.querySelector<HTMLElement>('[data-pl-commands]')!;

  panel.querySelector('[data-pl-install]')?.addEventListener('click', async () => {
    const name = nameEl.value.trim() || `Plugin ${Date.now()}`;
    const manifest: PluginManifest = { id: name.toLowerCase().replace(/[^a-z0-9]+/g,'-'), name, version: '1.0.0', description: 'Local plugin', entry: codeEl.value, enabled: true };
    installPlugin(manifest);
    await reloadPlugins();
    toast('Plugin installed');
    render();
  });
  panel.querySelector('[data-pl-reload]')?.addEventListener('click', async () => { await reloadPlugins(); toast('Plugins reloaded'); render(); });
  panel.querySelector('[data-pl-template-hello]')?.addEventListener('click', () => {
    nameEl.value = 'Hello Plugin';
    codeEl.value = `function activate(api){\n  api.registerCommand({ id:'hello', label:'Say Hello', run: () => api.toast('Hello from plugin!') });\n  api.log('hello plugin loaded');\n}`;
  });
  panel.querySelector('[data-pl-template-select]')?.addEventListener('click', () => {
    nameEl.value = 'Selection Logger';
    codeEl.value = `function activate(api){\n  api.on('selection', (p) => api.log('selection', p));\n  api.registerCommand({ id:'log-state', label:'Log State', run: () => api.log(api.getState()) });\n}`;
  });
  panel.querySelector('[data-pl-export]')?.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(loadPluginRegistry(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'plugins.json'; a.click(); URL.revokeObjectURL(a.href);
  });
  panel.querySelector<HTMLInputElement>('[data-pl-import]')?.addEventListener('change', async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0]; if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (Array.isArray(data)) { savePluginRegistry(data); await reloadPlugins(); toast('Plugin registry imported'); render(); }
      else toast('Invalid plugin registry', 'error');
    } catch (err) { toast((err as Error).message, 'error'); }
    (e.target as HTMLInputElement).value = '';
  });

  function render() {
    const s = getState();
    panel.style.display = s.pluginPanelVisible ? '' : 'none';
    const list = loadPluginRegistry();
    listEl.innerHTML = '';
    if (!list.length) listEl.innerHTML = '<div class="muted small">No plugins installed.</div>';
    list.forEach((p) => {
      const row = document.createElement('div');
      row.className = 'controls wrap';
      row.style.marginBottom = '4px';
      const status = loaded.has(p.id) ? 'loaded' : (p.enabled ? 'pending' : 'disabled');
      row.innerHTML = `<span class="pill">${p.name}</span><span class="muted small">${p.version} · ${status}</span>
        <button class="ghost small" data-toggle>${p.enabled ? 'Disable' : 'Enable'}</button>
        <button class="ghost small danger-text" data-del>Remove</button>`;
      row.querySelector('[data-toggle]')?.addEventListener('click', async () => { togglePlugin(p.id, !p.enabled); await reloadPlugins(); render(); });
      row.querySelector('[data-del]')?.addEventListener('click', async () => { removePlugin(p.id); unloadPlugin(p.id); render(); });
      listEl.appendChild(row);
    });
    cmdsEl.innerHTML = '';
    const cmds = getPluginCommands();
    if (!cmds.length) cmdsEl.innerHTML = '<div class="muted small">No commands registered.</div>';
    cmds.forEach((c) => {
      const btn = document.createElement('button');
      btn.className = 'ghost small';
      btn.textContent = c.label;
      btn.addEventListener('click', () => { try { c.run(); } catch (e) { toast(String(e), 'error'); } });
      cmdsEl.appendChild(btn);
    });
  }

  return { render, panel, reload: reloadPlugins };
}
