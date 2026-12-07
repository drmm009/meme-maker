// The video editor's libraries (MediaLibrary).
export type LibraryKind = 'stickers' | 'gifs' | 'emoji' | 'templates' | 'clips' | 'sounds';

const KINDS: string[] = ['stickers', 'gifs', 'emoji', 'templates', 'clips', 'sounds'];
export const isLibrary = (kind: string): kind is LibraryKind => KINDS.includes(kind);
