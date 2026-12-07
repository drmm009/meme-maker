import { addMediaFile } from '../mediaFile';

const kindOf = (file: File) => (file.type.startsWith('video/') ? 'video' : file.type.startsWith('audio/') ? 'audio' : file.type.startsWith('image/') ? 'image' : null);

// Files picked or dropped on the desktop editor, onto the timeline one after another in their order. Anything that
// isn't a video, photo or sound is left out.
export async function addFiles(files: Iterable<File> | null): Promise<void> {
  for (const file of [...(files ?? [])]) {
    const kind = kindOf(file);
    if (kind) await addMediaFile(file, kind, { fitCanvas: true });
  }
}
