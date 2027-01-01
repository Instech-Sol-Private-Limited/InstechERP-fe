// What this person has already seen on this device: the opening story, and the last level their card showed.
const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, value); } catch { /* private window */ } };
export const storySeen = (id) => !!read(`card-story-${id}`);
export const sawStory = (id) => write(`card-story-${id}`, '1');
export const levelSeen = (id) => Number(read(`card-level-${id}`)) || null;
export const sawLevel = (id, level) => write(`card-level-${id}`, level);
