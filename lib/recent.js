// The last pages somebody opened, kept in their own browser for the search.
const key = (user) => `recent-pages-${user._id || user.id}`;
export const recentPages = (user) => {
  try {
    return JSON.parse(localStorage.getItem(key(user))) || [];
  } catch {
    return [];
  }
};
export const rememberPage = (user, href) => {
  try {
    localStorage.setItem(key(user), JSON.stringify([href, ...recentPages(user).filter((h) => h !== href)].slice(0, 6)));
  } catch {
    // Without storage the search simply has no recent pages.
  }
};
