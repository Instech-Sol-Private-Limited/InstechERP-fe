// Divides text over pages. The editor, the print and the preview all use this, so they break at the same place.
export const MM = 96 / 25.4;
export const BLANK_PAPER = { width: 210, height: 297, margins: { top: 22, right: 20, bottom: 20, left: 20 } };

const GAP = 'doc-gap';
const isGap = (el) => el.classList?.contains(GAP);

// Lists break between items and tables between rows; everything else stays in one piece.
export function piecesOf(root) {
  return [...root.children].filter((el) => !isGap(el)).flatMap((el) => {
    const inner = /^(UL|OL)$/.test(el.tagName) ? el : el.querySelector(':scope > tbody') || el.querySelector(':scope > table > tbody');
    return inner ? [...inner.children].filter((c) => !isGap(c)) : [el];
  });
}

const isHeading = (el) => /^H[1-6]$/.test(el.tagName);
const isBreak = (el) => el.classList.contains('doc-break');

// Where new pages start: [{ index of the piece, space left on the page before it }], and how many pages there are.
export function findBreaks(root, room) {
  const pieces = piecesOf(root);
  const zero = root.getBoundingClientRect().top;
  const gaps = [...root.querySelectorAll(`.${GAP}`)].map((g) => g.getBoundingClientRect()).map((r) => ({ top: r.top, height: r.height }));
  // Where a piece would be without the spaces that are there from the last time.
  const place = pieces.map((el) => {
    const r = el.getBoundingClientRect();
    const before = gaps.reduce((s, g) => s + (g.top < r.top - 0.5 ? g.height : 0), 0);
    return { top: r.top - zero - before, bottom: r.bottom - zero - before };
  });
  const breaks = [];
  let start = 0;
  let first = 0; // the first piece of this page
  let pages = 1;
  const breakAt = (i) => {
    breaks.push({ index: i, rest: Math.max(room - (place[i].top - start), 0) });
    start = place[i].top;
    first = i;
    pages += 1;
  };
  for (let i = 0; i < pieces.length; i += 1) {
    if (i > first && isBreak(pieces[i - 1])) breakAt(i);
    else if (i > first && place[i].bottom - start > room + 0.5) {
      // A heading goes along with the text below it.
      const at = i - 1 > first && isHeading(pieces[i - 1]) ? i - 1 : i;
      breakAt(at);
      if (at < i && place[i].bottom - start > room + 0.5) breakAt(i);
    }
    // One piece that is longer than a page runs on over the next.
    while (place[i].bottom - start > room + 0.5 && first === i && place[i].bottom - place[i].top > room) {
      start += room;
      pages += 1;
      if (place[i].bottom - start <= room) break;
    }
  }
  return { breaks, pages, pieces };
}

export const roomOf = (paper) => (paper.height - paper.margins.top - paper.margins.bottom) * MM;

// The HTML of each page, for printing.
export function splitPages(html, paper) {
  const box = document.createElement('div');
  box.className = 'doc-text';
  box.style.cssText = `position:absolute;left:-10000px;top:0;width:${(paper.width - paper.margins.left - paper.margins.right) * MM}px`;
  box.innerHTML = html;
  document.body.appendChild(box);
  try {
    const { breaks, pieces } = findBreaks(box, roomOf(paper));
    const starts = new Set(breaks.map((b) => pieces[b.index]));
    const pages = [];
    let page;
    const next = () => {
      page = document.createElement('div');
      pages.push(page);
    };
    next();
    [...box.children].forEach((el) => {
      const inner = /^(UL|OL)$/.test(el.tagName) ? el : el.querySelector(':scope > tbody') || el.querySelector(':scope > table > tbody');
      if (!inner) {
        if (starts.has(el)) next();
        page.appendChild(el.cloneNode(true));
        return;
      }
      // A list or table that goes on over a page gets a new frame there, and a list keeps counting.
      let frame;
      [...inner.children].forEach((child, i) => {
        if (starts.has(child)) {
          next();
          frame = null;
        }
        if (!frame) {
          const shell = el.cloneNode(true);
          frame = inner === el ? shell : shell.querySelector('tbody');
          frame.innerHTML = '';
          if (el.tagName === 'OL') shell.setAttribute('start', (Number(el.getAttribute('start')) || 1) + i);
          page.appendChild(shell);
        }
        frame.appendChild(child.cloneNode(true));
      });
    });
    return pages.map((p) => p.innerHTML);
  } finally {
    box.remove();
  }
}
