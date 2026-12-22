import { useMemeEditorStoreApi } from '../store/useMemeEditorStore';
import type { RefObject } from 'react';
import type { EditorCanvas } from '../../canvas/render/sceneTypes';
import type { MemeDraftDocument, MemeProjectKind } from '../../../utils/memeDraftStore';
import { deleteMemeProject, listMemeProjects, loadMemeProject, renameMemeProject, restoreDocument, saveMemeProject } from '../../../utils/memeDraftStore';

const THUMB_W = 240;

// Memes saved on purpose (utils/memeDraftStore's projects): save the current one as a project or a
// template, open one (a fresh editor session on it, like restoring the draft), rename or delete one.
export function useProjects({ canvasRef, onOpen }: { canvasRef: RefObject<EditorCanvas | null>; onOpen: (doc: MemeDraftDocument) => void }) {
  const store = useMemeEditorStoreApi();

  const thumb = () => {
    const canvas = canvasRef.current;
    const src = canvas?.exportCleanCanvas ? canvas.exportCleanCanvas() : canvas;
    if (!src?.width) return '';
    const out = document.createElement('canvas');
    out.width = THUMB_W;
    out.height = Math.max(1, Math.round((src.height * THUMB_W) / src.width));
    const ctx = out.getContext('2d');
    if (!ctx) return '';
    ctx.drawImage(src, 0, 0, out.width, out.height);
    try {
      return out.toDataURL('image/jpeg', 0.8);
    } catch {
      return '';
    }
  };

  const handleSaveProject = (kind: MemeProjectKind, name: string) => saveMemeProject(store.getState(), { kind, name: name.trim() || 'My meme', thumb: thumb() });

  const handleOpenProject = async (id: string) => {
    const project = await loadMemeProject(id);
    if (project) onOpen(restoreDocument(project, (blob) => URL.createObjectURL(blob)));
  };

  return { listProjects: listMemeProjects, handleSaveProject, handleOpenProject, handleDeleteProject: deleteMemeProject, handleRenameProject: renameMemeProject };
}
