import { showNote } from '../note';
import { UNOPENED_PHOTO, openPhoto } from '../readImageFile';
import type { FileInputEvent } from '../readImageFile';
import { useEditorUiStoreApi } from '../store/useEditorUiStore';
import type { CardImage } from '../../../model/memeDocument';

/** Opens a photo picked from the device (a file input's change, or a file dropped): null when there is none, or when it
    can't be opened here, which the editor's note then says. */
export function usePickedPhoto(): (picked: FileInputEvent | File | null | undefined) => Promise<CardImage | null> {
  const ui = useEditorUiStoreApi();
  return async (picked) => {
    const file = picked instanceof File ? picked : picked?.target.files?.[0];
    if (picked && !(picked instanceof File)) picked.target.value = '';
    if (!file) return null;
    const photo = await openPhoto(file);
    if (!photo) showNote(ui, UNOPENED_PHOTO, true);
    return photo;
  };
}
