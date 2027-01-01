// Drawing a card takes about a tenth of a second, so it happens away from the page.
import { cardSvg } from './card';

self.onmessage = ({ data: { id, look } }) => {
  try { self.postMessage({ id, svg: cardSvg(look) }); } catch (err) { self.postMessage({ id, error: String(err) }); }
};
