import { getSupabaseClient } from './supabase';

export interface WsMedia { url: string; captionJa: string; captionEn: string }
export interface WsTab {
  id: string; titleJa: string; titleEn: string; descJa: string; descEn: string;
  visible: boolean; isDefault: boolean;
  fields: Record<string, string>; images: WsMedia[]; videos: WsMedia[];
}
export interface Workspace { enabled: boolean; tabs: WsTab[] }

/** [key, Japanese label, English label]; stored as `${key}_ja` / `${key}_en`. */
export const WS_FIELDS = [
  ['scenario', '実際の建築シーン', 'Real-life architectural scenario'],
  ['purpose', 'この機能が必要な理由', 'Why this function is needed'],
  ['when', '使うタイミング', 'When to use it'],
  ['instructions', 'GLOOBEの操作方法', 'GLOOBE operation instructions'],
  ['steps', '手順 (1行に1ステップ)', 'Step-by-step (one step per line)'],
  ['tips', '実践のコツ', 'Practical tips'],
  ['mistakes', 'よくある失敗・注意', 'Common mistakes & warnings'],
] as const;

export async function loadWorkspace(toolId: string, status: 'draft' | 'published'): Promise<Workspace | null> {
  const db = getSupabaseClient();
  if (!db) return null;
  const q = (table: string) => db.from(table).select('*').eq('status', status);
  const ws = await q('manual_tool_workspaces').eq('tool_id', toolId).maybeSingle();
  if (ws.error) throw new Error(ws.error.message);
  if (!ws.data) return null;
  const tabs = await q('manual_tool_tabs').eq('tool_id', toolId).order('sort_order');
  if (tabs.error) throw new Error(tabs.error.message);
  const content = await q('manual_tool_tab_content').in('tab_id', tabs.data.map((t) => t.id));
  if (content.error) throw new Error(content.error.message);
  return {
    enabled: ws.data.enabled,
    tabs: tabs.data.map((t) => {
      const c = content.data.find((x) => x.tab_id === t.id);
      return {
        id: t.id, titleJa: t.title_ja, titleEn: t.title_en, descJa: t.description_ja, descEn: t.description_en,
        visible: t.is_visible, isDefault: t.is_default,
        fields: c?.fields ?? {}, images: c?.images ?? [], videos: c?.videos ?? [],
      };
    }),
  };
}

export async function saveWorkspace(toolId: string, ws: Workspace, publish: boolean): Promise<void> {
  const db = getSupabaseClient();
  if (!db) throw new Error('Supabase is not configured');
  const { error } = await db.rpc('save_tool_workspace', {
    p_tool_id: toolId, p_enabled: ws.enabled, p_tabs: ws.tabs, p_publish: publish,
  });
  if (error) throw new Error(error.message);
}
