// What this build offers. Face swap and videos from social media links need helpers that run on a
// developer's own computer (face_swap_server.py, video_link_server.py): visitors to the site and the
// Android app have neither, so only the dev server offers them. Give them a real server, then turn
// them on here.
export const FACE_SWAP = import.meta.env.DEV;
export const SOCIAL_VIDEO_LINKS = import.meta.env.DEV;
