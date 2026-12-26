import { describe, expect, it } from 'vitest';
import { isFullScreen, isView, linkOfView, viewOfLink } from './views';

describe('the app pages', () => {
  it('opens the GIF maker and the admin from their links, and nothing else', () => {
    expect(viewOfLink('#/gif')).toBe('gif');
    expect(viewOfLink('#admin')).toBe('admin');
    expect(viewOfLink('#/stickers')).toBeNull();
    expect(viewOfLink('')).toBeNull();
  });

  it("gives a focused maker's page its link, and other pages none", () => {
    expect(linkOfView('editor', { editorMode: 'sticker' })).toBe('#/stickers');
    expect(linkOfView('editor', { editorMode: 'full' })).toBe('');
    expect(linkOfView('gif', null)).toBe('#/gif');
    expect(linkOfView('admin', null)).toBe('#admin');
    expect(linkOfView('templates', { editorMode: 'sticker' })).toBe('');
  });

  it('takes the whole screen for the editors, the GIF maker and the admin only', () => {
    expect(['editor', 'video-editor', 'gif', 'admin'].every((v) => isFullScreen(v as never))).toBe(true);
    expect(['templates', 'explore', 'gallery', 'custom-builder'].some((v) => isFullScreen(v as never))).toBe(false);
  });

  it('knows its own pages from one only an older version had', () => {
    expect(['templates', 'explore', 'gallery', 'editor'].every(isView)).toBe(true);
    expect(['social', '', null, undefined].some(isView)).toBe(false);
  });
});
