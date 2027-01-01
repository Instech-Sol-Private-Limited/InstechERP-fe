// Drawing a card takes about a tenth of a second, so it happens away from the page.
import { cardSvg } from './card';
import { rivalSvg } from './rivals';

self.onmessage = ({ data: { id, look } }) => {
  try { self.postMessage({ id, svg: look.rival ? rivalSvg(look.rival) : cardSvg(look) }); } catch (err) { self.postMessage({ id, error: String(err) }); }
};
