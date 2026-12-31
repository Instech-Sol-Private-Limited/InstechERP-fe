// The pages somebody put at the top of their own menu, kept in their browser.
const key = (user) => `pinned-pages-${user._id || user.id}`;
export const pinnedPages = (user) => {
  try {
    return JSON.parse(localStorage.getItem(key(user))) || [];
  } catch {
    return [];
  }
};
export const togglePin = (user, href) => {
  const now = pinnedPages(user);
  const next = now.includes(href) ? now.filter((h) => h !== href) : [...now, href];
  try {
    localStorage.setItem(key(user), JSON.stringify(next));
  } catch {
    // Without storage it only lasts until the page is closed.
  }
  return next;
};
