// Files of documents: choosing, opening and saving them. The server always sends a download; what a browser can show safely is decided here.
import { readFile } from '../mail';

export const ACCEPT = '.pdf,.docx,.doc,.xlsx,.xls,.pptx,.ppt,.odt,.png,.jpg,.jpeg,.webp,.txt,.csv,.zip';
const MOST = 15 * 1024 * 1024;
const SHOWN = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };
export const typeOf = (name) => (String(name || '').match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase();
export const canShow = (type) => Object.hasOwn(SHOWN, type);
export const isPicture = (type) => canShow(type) && type !== 'pdf';
export const canEdit = (type) => ['docx', 'pdf'].includes(type);

export async function takeFile(file) {
  if (file.size > MOST) throw new Error(`${file.name} is larger than 15 MB. Share a link instead.`);
  if (!ACCEPT.split(',').includes(`.${typeOf(file.name)}`)) throw new Error(`${file.name} cannot be uploaded. Use PDF, Word, Excel, PowerPoint, a picture, text or zip.`);
  if (!file.size) throw new Error(`${file.name} is empty.`);
  return readFile(file);
}

export function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export const shownUrl = (blob, type) => URL.createObjectURL(new Blob([blob], { type: SHOWN[type] }));

// The answer to a request for a file that fails is a file too, with the reason in it.
export async function fileError(err) {
  try {
    return JSON.parse(await err.response.data.text()).message;
  } catch {
    return 'The file could not be opened. Please try again.';
  }
}

// Shows a PDF or picture in a new tab, and saves everything else.
export async function openFile(request, name) {
  const type = typeOf(name);
  const tab = canShow(type) ? window.open('', '_blank') : null;
  try {
    const { data } = await request();
    if (!tab) return saveBlob(data, name);
    const url = shownUrl(data, type);
    tab.location = url;
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (err) {
    tab?.close();
    throw new Error(await fileError(err));
  }
  return undefined;
}
