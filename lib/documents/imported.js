// A text that was just read from a file, on its way to the editor of a new template.
let waiting = null;
let timer;
export const keepImported = (template) => { waiting = template; };
// React can ask twice while a page opens, so it stays for a moment.
export const takeImported = () => {
  const found = waiting;
  clearTimeout(timer);
  timer = setTimeout(() => { waiting = null; }, 2000);
  return found;
};
