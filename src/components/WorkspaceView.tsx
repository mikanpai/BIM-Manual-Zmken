import React, { useEffect, useState } from 'react';
import { Layers } from 'lucide-react';
import { Language } from '../types/manual';
import { loadWorkspace, Workspace, WS_FIELDS } from '../lib/workspaceStore';

export const WorkspaceView: React.FC<{ workspace: Workspace; lang: Language }> = ({ workspace, lang }) => {
  const tabs = workspace.tabs.filter((t) => t.visible);
  const [picked, setPicked] = useState<string | null>(null);
  const tab = tabs.find((t) => t.id === picked) ?? tabs.find((t) => t.isDefault) ?? tabs[0];
  if (!workspace.enabled || !tab) return null;
  const ja = lang === 'ja';
  const pick = (a: string, b: string) => (ja ? a || b : b || a);

  return (
    <section className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
      <p className="flex items-center gap-2 text-sm text-stone-600">
        <Layers className="w-4 h-4 text-sky-600 shrink-0" />
        {ja ? 'このツールはGLOOBEで専用のワークスペースが開きます。' : 'This tool opens a separate workspace in GLOOBE.'}
      </p>
      <div role="tablist" className="flex gap-1 overflow-x-auto bg-sky-50 border border-sky-200 rounded-xl p-1">
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={t.id === tab.id} onClick={() => setPicked(t.id)}
            className={`px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap ${t.id === tab.id ? 'bg-sky-700 text-white' : 'text-sky-900 hover:bg-sky-100'}`}>
            {pick(t.titleJa, t.titleEn)}
          </button>
        ))}
      </div>
      <p className="text-stone-700">{pick(tab.descJa, tab.descEn)}</p>
      {WS_FIELDS.map(([key, labelJa, labelEn]) => {
        const text = pick(tab.fields[`${key}_ja`] ?? '', tab.fields[`${key}_en`] ?? '').trim();
        if (!text) return null;
        return (
          <div key={key} className={key === 'mistakes' ? 'bg-amber-50 border border-amber-200 rounded-xl p-3' : ''}>
            <h3 className="font-bold text-stone-900 text-sm mb-1">{ja ? labelJa.replace(/ \(.*\)/, '') : labelEn.replace(/ \(.*\)/, '')}</h3>
            {key === 'steps'
              ? <ol className="list-decimal pl-5 text-sm text-stone-700 space-y-1">{text.split('\n').filter((s) => s.trim()).map((s, i) => <li key={i}>{s}</li>)}</ol>
              : <p className="text-sm text-stone-700 whitespace-pre-wrap">{text}</p>}
          </div>
        );
      })}
      {tab.images.length > 0 && (
        <div className="grid sm:grid-cols-2 gap-3">
          {tab.images.filter((m) => m.url).map((m, i) => (
            <figure key={i}>
              <img src={m.url} alt={pick(m.captionJa, m.captionEn)} className="w-full rounded-lg border border-stone-200" />
              <figcaption className="text-xs text-stone-500">{pick(m.captionJa, m.captionEn)}</figcaption>
            </figure>
          ))}
        </div>
      )}
      {tab.videos.filter((m) => m.url).map((m, i) => {
        const yt = m.url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/))([\w-]{11})/)?.[1];
        const file = /\.(mp4|webm|mov)(\?|$)/i.test(m.url);
        return (
          <figure key={i}>
            {yt ? <iframe className="w-full aspect-video rounded-lg" src={`https://www.youtube.com/embed/${yt}`} title={pick(m.captionJa, m.captionEn) || 'video'} allowFullScreen />
              : file ? <video className="w-full rounded-lg" src={m.url} controls playsInline preload="metadata" />
              : /^https?:\/\//i.test(m.url) ? <a className="text-sky-700 underline text-sm break-all" href={m.url} target="_blank" rel="noreferrer">{m.url}</a> : null}
            <figcaption className="text-xs text-stone-500">{pick(m.captionJa, m.captionEn)}</figcaption>
          </figure>
        );
      })}
    </section>
  );
};

/** Public page: shows only what has been published. Renders nothing otherwise. */
export const PublishedWorkspace: React.FC<{ toolId: string; lang: Language }> = ({ toolId, lang }) => {
  const [ws, setWs] = useState<Workspace | null>(null);
  useEffect(() => {
    let live = true;
    setWs(null);
    loadWorkspace(toolId, 'published').then((w) => live && setWs(w)).catch((e) => console.warn(e));
    return () => { live = false; };
  }, [toolId]);
  return ws ? <WorkspaceView key={toolId} workspace={ws} lang={lang} /> : null;
};
