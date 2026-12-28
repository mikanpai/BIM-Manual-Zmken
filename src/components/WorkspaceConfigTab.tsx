import React, { useEffect, useState } from 'react';
import { GripVertical, Trash2, Plus } from 'lucide-react';
import { Language } from '../types/manual';
import { loadWorkspace, saveWorkspace, Workspace, WsTab, WsMedia, WS_FIELDS } from '../lib/workspaceStore';
import { uploadMediaFile } from '../lib/supabase';
import { useDeletePin } from './DeletePinProvider';
import { WorkspaceView } from './WorkspaceView';

const input = 'w-full border border-stone-300 rounded-lg px-3 py-2 text-sm';
const btn = 'px-3 py-2 rounded-lg border border-stone-300 text-sm font-medium disabled:opacity-50';

export const WorkspaceConfigTab: React.FC<{ toolId: string; lang: Language }> = ({ toolId, lang }) => {
  const ja = lang === 'ja';
  const confirmDelete = useDeletePin();
  const [ws, setWs] = useState<Workspace | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    // On a failed load ws stays null, so nothing can overwrite the saved draft.
    loadWorkspace(toolId, 'draft')
      .then((w) => { setWs(w ?? { enabled: false, tabs: [] }); setSel(w?.tabs[0]?.id ?? null); })
      .catch((e) => setMsg(e.message));
  }, [toolId]);

  if (!ws) return <p className="text-sm text-stone-500">{msg || (ja ? '読み込み中…' : 'Loading…')}</p>;

  const tab = ws.tabs.find((t) => t.id === sel);
  const patch = (id: string, p: Partial<WsTab>) =>
    setWs((w) => w && { ...w, tabs: w.tabs.map((t) => (t.id === id ? { ...t, ...p } : t)) });
  const move = (from: number, to: number) => {
    if (to < 0 || to >= ws.tabs.length) return;
    const tabs = [...ws.tabs];
    tabs.splice(to, 0, ...tabs.splice(from, 1));
    setWs({ ...ws, tabs });
  };
  const add = () => {
    const t: WsTab = { id: crypto.randomUUID(), titleJa: '新しいタブ', titleEn: 'New tab', descJa: '', descEn: '',
      visible: true, isDefault: ws.tabs.length === 0, fields: {}, images: [], videos: [] };
    setWs({ ...ws, tabs: [...ws.tabs, t] });
    setSel(t.id);
  };
  const remove = async (id: string) => {
    if (!(await confirmDelete(ja ? 'このタブを削除しますか？' : 'Delete this workspace tab?', lang))) return;
    setWs((w) => w && { ...w, tabs: w.tabs.filter((t) => t.id !== id) });
  };
  const save = async (publish: boolean) => {
    setBusy(true); setMsg('');
    try {
      await saveWorkspace(toolId, ws, publish);
      setMsg(publish ? (ja ? '公開しました' : 'Published') : (ja ? '下書きを保存しました' : 'Draft saved'));
    } catch (e) { setMsg((e as Error).message); }
    setBusy(false);
  };

  const mediaEditor = (t: WsTab, kind: 'images' | 'videos') => {
    const list = t[kind];
    const set = (i: number, p: Partial<WsMedia>) => patch(t.id, { [kind]: list.map((m, j) => (j === i ? { ...m, ...p } : m)) });
    const upload = async (file?: File) => {
      if (!file) return;
      setBusy(true); setMsg('');
      try {
        const url = await uploadMediaFile(file, 'workspace');
        setWs((w) => w && { ...w, tabs: w.tabs.map((x) => x.id === t.id ? { ...x, [kind]: [...x[kind], { url, captionJa: '', captionEn: '' }] } : x) });
      } catch (e) { setMsg((e as Error).message); }
      setBusy(false);
    };
    return (
      <div className="space-y-2">
        <h4 className="text-sm font-bold">{kind === 'images' ? (ja ? 'スクリーンショット・画像' : 'Screenshots & images') : (ja ? '動画' : 'Videos')}</h4>
        {list.map((m, i) => (
          <div key={i} className="grid sm:grid-cols-[2fr_1fr_1fr_auto] gap-2 items-center">
            <input className={input} placeholder="URL" value={m.url} onChange={(e) => set(i, { url: e.target.value })} />
            <input className={input} placeholder="説明 (JA)" value={m.captionJa} onChange={(e) => set(i, { captionJa: e.target.value })} />
            <input className={input} placeholder="Caption (EN)" value={m.captionEn} onChange={(e) => set(i, { captionEn: e.target.value })} />
            <button type="button" aria-label="Delete media" className="p-1 text-stone-400 hover:text-red-500"
              onClick={async () => { if (await confirmDelete(ja ? '削除しますか？' : 'Delete this item?', lang)) patch(t.id, { [kind]: list.filter((_, j) => j !== i) }); }}>
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
        <div className="flex flex-wrap gap-2 items-center text-xs">
          <input type="file" accept={kind === 'images' ? 'image/*' : 'video/mp4,video/webm'} onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
          <button type="button" className={btn} onClick={() => patch(t.id, { [kind]: [...list, { url: '', captionJa: '', captionEn: '' }] })}>{ja ? 'URLを追加' : 'Add link'}</button>
        </div>
      </div>
    );
  };

  return (
    // The editor around this is a <form>: stop Enter from submitting the whole tool.
    <div className="space-y-4" onKeyDown={(e) => { if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') e.preventDefault(); }}>
      <label className="flex items-center gap-2 text-sm font-bold">
        <input type="checkbox" checked={ws.enabled} onChange={(e) => setWs({ ...ws, enabled: e.target.checked })} />
        {ja ? '専用ワークスペースのタブを有効にする' : 'Enable dedicated workspace navigation'}
      </label>
      <div className="flex flex-wrap gap-2 sticky -top-6 bg-white py-2 z-10">
        <button type="button" className={btn} onClick={() => setPreview(!preview)}>{preview ? (ja ? '編集に戻る' : 'Back to editing') : (ja ? 'プレビュー' : 'Preview')}</button>
        <button type="button" className={btn} disabled={busy} onClick={() => save(false)}>{ja ? '下書き保存' : 'Save draft'}</button>
        <button type="button" className={`${btn} bg-sky-700 text-white`} disabled={busy} onClick={() => save(true)}>{ja ? '公開する' : 'Publish'}</button>
        <span role="status" className="text-sm text-stone-600 self-center">{msg}</span>
      </div>
      {preview ? (
        ws.enabled && ws.tabs.some((t) => t.visible)
          ? <WorkspaceView workspace={ws} lang={lang} />
          : <p className="text-sm text-stone-500">{ja ? '公開ページにタブは表示されません。' : 'No tabs will show on the public page.'}</p>
      ) : (
        <>
          {ws.tabs.map((t, i) => (
            <div key={t.id} draggable onDragStart={() => setDrag(i)} onDragOver={(e) => e.preventDefault()}
              onDrop={() => { if (drag !== null) move(drag, i); setDrag(null); }}
              className={`flex flex-wrap items-center gap-2 border rounded-lg p-2 ${t.id === sel ? 'border-sky-600 bg-sky-50' : 'border-stone-200'}`}>
              <GripVertical className="w-4 h-4 text-stone-400 cursor-grab" />
              <button type="button" className="flex-1 text-left text-sm font-medium" onClick={() => setSel(t.id)}>{ja ? t.titleJa : t.titleEn}</button>
              <button type="button" className="px-2" aria-label="Move up" onClick={() => move(i, i - 1)}>↑</button>
              <button type="button" className="px-2" aria-label="Move down" onClick={() => move(i, i + 1)}>↓</button>
              <label className="text-xs flex gap-1"><input type="checkbox" checked={t.visible} onChange={(e) => patch(t.id, { visible: e.target.checked })} />{ja ? '表示' : 'Visible'}</label>
              <label className="text-xs flex gap-1"><input type="radio" name="ws-default" checked={t.isDefault} onChange={() => setWs({ ...ws, tabs: ws.tabs.map((x) => ({ ...x, isDefault: x.id === t.id })) })} />{ja ? '初期表示' : 'Default'}</label>
              <button type="button" aria-label="Delete tab" className="p-1 text-stone-400 hover:text-red-500" onClick={() => remove(t.id)}><Trash2 className="w-4 h-4" /></button>
            </div>
          ))}
          <button type="button" className={`${btn} flex items-center gap-1`} onClick={add}><Plus className="w-4 h-4" />{ja ? 'タブを追加' : 'Add tab'}</button>
          {tab && (
            <div key={tab.id} className="space-y-3 border-t border-stone-200 pt-4">
              <div className="grid sm:grid-cols-2 gap-2">
                <input className={input} placeholder="タブ名 (JA)" value={tab.titleJa} onChange={(e) => patch(tab.id, { titleJa: e.target.value })} />
                <input className={input} placeholder="Tab name (EN)" value={tab.titleEn} onChange={(e) => patch(tab.id, { titleEn: e.target.value })} />
                <input className={input} placeholder="短い説明 (JA)" value={tab.descJa} onChange={(e) => patch(tab.id, { descJa: e.target.value })} />
                <input className={input} placeholder="Short description (EN)" value={tab.descEn} onChange={(e) => patch(tab.id, { descEn: e.target.value })} />
              </div>
              {WS_FIELDS.map(([key, labelJa, labelEn]) => (
                <fieldset key={key}>
                  <legend className="text-sm font-bold mb-1">{ja ? labelJa : labelEn}</legend>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {(['ja', 'en'] as const).map((l) => (
                      <textarea key={l} rows={3} className={input} placeholder={l.toUpperCase()} value={tab.fields[`${key}_${l}`] ?? ''}
                        onChange={(e) => patch(tab.id, { fields: { ...tab.fields, [`${key}_${l}`]: e.target.value } })} />
                    ))}
                  </div>
                </fieldset>
              ))}
              {mediaEditor(tab, 'images')}
              {mediaEditor(tab, 'videos')}
            </div>
          )}
        </>
      )}
    </div>
  );
};
