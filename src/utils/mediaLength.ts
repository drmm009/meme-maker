/** How long a sound or video is, in ms, once it has loaded. One recorded in a browser doesn't say until it has been played to its end. */
export const lengthOf = (media: HTMLMediaElement): Promise<number> => new Promise((resolve) => {
  if (media.duration !== Infinity) { resolve(Math.round(media.duration * 1000)); return; }
  const done = () => {
    if (media.duration === Infinity) return;
    media.ondurationchange = null;
    resolve(Math.round(media.duration * 1000));
  };
  media.ondurationchange = done;
  media.currentTime = 1e7;
  // One that never says: as far as it got.
  setTimeout(() => { if (media.duration === Infinity) resolve(Math.round(media.currentTime * 1000)); }, 6000);
});
