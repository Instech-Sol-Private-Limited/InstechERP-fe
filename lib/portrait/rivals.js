// The rivals of the week, drawn with the same ink as the cards of the team.
import { GOLD, GOLDD, GOLDL, INK, PAPER, brush, clip, contour, f, hatch, resetIds, shape } from './ink';

const both = (g) => `${g}<g transform="translate(720 0) scale(-1 1)">${g}</g>`;
const at = (x, y, g, more = '') => `<g transform="translate(${x} ${y})${more}">${g}</g>`;
const round = (x, y, r, fill, w = 3) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${INK}" stroke-width="${w}"/>`;
const rays = (cx, cy, n, col, duty = 0.5) => { let d = ''; for (let i = 0; i < n; i += 1) { const a = (i * 2 * Math.PI) / n, b = (Math.PI / n) * duty; d += `M${cx} ${cy}L${f(cx + Math.cos(a - b) * 900)} ${f(cy + Math.sin(a - b) * 900)}L${f(cx + Math.cos(a + b) * 900)} ${f(cy + Math.sin(a + b) * 900)}Z`; } return `<path d="${d}" fill="${col}"/>`; };
// An eye on the left side; the right one is its mirror. `lid` is how angry it looks.
const eye = (x, y, r, lid = 0.5, white = PAPER) => round(x, y, r, white) + `<circle cx="${f(x + r * 0.25)}" cy="${f(y + r * 0.2)}" r="${f(r * 0.42)}" fill="${INK}"/><circle cx="${f(x + r * 0.1)}" cy="${f(y)}" r="${f(r * 0.12)}" fill="${PAPER}"/>`
  + `<path d="M${x - r - 6} ${f(y - r * 1.5)}L${x + r + 6} ${f(y - r * 1.5)}L${x + r + 6} ${f(y + r * (lid - 0.3))}L${x - r - 6} ${f(y - r * (1.1 - lid * 0.3))}Z" fill="var(--lid)"/>` + brush(`M${x - r - 8} ${f(y - r * (1.1 - lid * 0.3))}L${x + r + 8} ${f(y + r * (lid - 0.3))}`, 8, INK, 0.7, 0.4);
const face = (lid, g) => g.replaceAll('var(--lid)', lid);

const DRAW = {
  // A beetle with a crown that is a little too big.
  bug: (c) => both([[420, 560, 176, 500, 150, 590], [430, 650, 180, 640, 140, 740], [440, 720, 210, 760, 190, 850]].map(([x, y, a, b, e, g]) => brush(`M${720 - x} ${y}Q${a} ${b - 60} ${e} ${g}`, 20, INK, 0.1, 0.3)).join('') + brush('M330 350C300 290 240 300 214 250', 9, INK, 0.1, 0.4) + round(212, 248, 11, c.main))
    + shape('M360 420C500 420 560 560 550 690C544 800 470 880 360 900C250 880 176 800 170 690C160 560 220 420 360 420Z', c.main, 5)
    + clip('M360 420C500 420 560 560 550 690C544 800 470 880 360 900C250 880 176 800 170 690C160 560 220 420 360 420Z', hatch(140, 420, 320, 900, 8, 3, c.deep, -30) + [[250, 560, 30], [226, 690, 24], [290, 780, 28], [470, 560, 30], [494, 690, 24], [430, 780, 28]].map(([x, y, r]) => round(x, y, r, c.deep)).join(''))
    + brush('M360 440L360 890', 8, INK, 0.5, 0.6) + shape('M226 430C236 330 300 300 360 300C420 300 484 330 494 430C470 490 420 510 360 510C300 510 250 490 226 430Z', c.deep, 5)
    + both(face(c.deep, eye(304, 400, 34, 0.7))) + both(shape('M330 480C300 500 296 540 320 566C318 540 330 524 350 516Z', PAPER, 3.5)) + brush('M316 470C340 486 380 486 404 470', 6)
    + shape('M262 318L240 196L306 250L360 168L414 250L480 196L458 318C400 296 320 296 262 318Z', GOLD, 4) + both(round(240, 194, 11, GOLDL)) + round(360, 166, 13, GOLDL) + both(round(312, 284, 8, c.main, 2)) + round(360, 276, 11, c.main, 2.4),
  // An octopus in a captain's hat. Every arm holds one more small wish.
  creep: (c) => both([['M300 640C240 700 160 640 150 560C146 520 180 510 186 540C196 600 250 620 290 570Z', 1], ['M310 690C260 790 150 780 120 700C110 660 148 650 158 684C176 740 250 730 290 640Z', 1], ['M330 700C320 820 230 870 180 820C160 794 186 774 208 796C240 824 290 780 292 680Z', 1]].map(([d]) => shape(d, c.main, 4)).join('') + [[226, 640], [200, 622], [178, 594], [210, 742], [176, 734], [150, 712]].map(([x, y]) => round(x, y, 7, c.light, 1.8)).join(''))
    + shape('M360 300C480 300 520 400 500 500C488 560 500 620 470 690C440 740 280 740 250 690C220 620 232 560 220 500C200 400 240 300 360 300Z', c.main, 5)
    + clip('M360 300C480 300 520 400 500 500C488 560 500 620 470 690C440 740 280 740 250 690C220 620 232 560 220 500C200 400 240 300 360 300Z', hatch(200, 300, 310, 740, 8, 3, c.deep, -30))
    + both(face(c.main, eye(302, 500, 38, 0.45))) + brush('M300 606C330 636 400 636 430 590', 8, INK, 0.5, 0.3) + shape('M392 612L404 634L414 602Z', PAPER, 2.4)
    + shape('M190 352C220 250 290 216 360 216C430 216 500 250 530 352C470 320 250 320 190 352Z', INK, 4) + shape('M206 362C250 322 470 322 514 362C520 388 500 400 480 394C410 372 310 372 240 394C220 400 200 388 206 362Z', c.deep, 4) + brush('M196 350C250 318 470 318 524 350', 8, GOLD, 0.5, 0.6)
    + round(360, 276, 28, GOLD) + `<path d="M355 260h10v11h11v10h-11v11h-10v-11h-11v-10h11z" fill="${INK}"/>`
    + [[136, 520, -14], [584, 520, 12], [98, 664, 8], [622, 664, -9]].map(([x, y, a]) => at(x, y, shape('M-34 -40L34 -40L34 40L-34 40Z', PAPER, 3) + brush('M-20 -16L20 -16', 4, INK, 0.5, 0.6) + brush('M-20 2L20 2', 4, INK, 0.5, 0.6) + brush('M-20 20L4 20', 4, INK, 0.5, 0.6), ` rotate(${a})`)).join(''),
  // A dragon with a clock on its chest.
  deadline: (c) => both(shape('M300 560C220 500 150 420 96 300C90 420 110 480 90 560C130 560 140 600 130 660C170 650 190 690 190 740C230 720 280 720 310 740Z', c.deep, 5) + [['M296 590C220 520 150 430 100 318'], ['M290 620C220 590 150 570 100 560'], ['M296 660C240 650 180 656 134 662']].map(([d]) => brush(d, 6, INK, 0.2)).join(''))
    + shape('M360 480C470 480 510 640 530 900L190 900C210 640 250 480 360 480Z', c.main, 5) + clip('M360 480C470 480 510 640 530 900L190 900C210 640 250 480 360 480Z', hatch(180, 480, 300, 900, 8, 3, c.deep, -30))
    + both(shape('M300 300C250 270 220 210 236 140C270 190 310 210 340 260Z', GOLDL, 4) + brush('M244 170C256 220 280 250 310 270', 4, GOLDD, 0.4))
    + shape('M360 236C430 236 480 290 476 360C474 400 440 420 436 470C430 540 400 570 360 570C320 570 290 540 284 470C280 420 246 400 244 360C240 290 290 236 360 236Z', c.main, 5)
    + both(face(c.main, eye(302, 366, 30, 0.9, GOLDL)) + brush('M330 440C322 470 322 490 330 500', 4) + round(334, 486, 7, INK, 0)) + both(shape('M246 356C216 350 196 370 176 356C186 396 220 410 250 400Z', c.deep, 4)) + brush('M296 524C330 548 390 548 424 524', 7, INK, 0.5, 0.4) + both(shape('M312 534L322 562L334 542Z', PAPER, 2.6)) + [300, 326, 350].map((y, i) => shape(`M360 ${y - 50}L${374 - i * 2} ${y - 24}L360 ${y}L${346 + i * 2} ${y - 24}Z`, c.deep, 2.4)).join('')
    + round(360, 700, 88, GOLD, 5) + round(360, 700, 70, PAPER, 3) + Array.from({ length: 12 }, (_, i) => `<path d="M360 ${640}v${i % 3 ? 8 : 14}" stroke="${INK}" stroke-width="${i % 3 ? 3 : 5}" transform="rotate(${i * 30} 360 700)"/>`).join('') + brush('M360 706L360 650', 9, INK, 0.1, 0.5) + brush('M356 700L326 676', 10, c.main, 0.1, 0.5) + round(360, 700, 8, INK, 0),
  // A polite ghost with a tie, always typing and never sending.
  ghost: (c) => shape('M360 250C480 250 540 350 540 480L556 900L164 900L180 480C180 350 240 250 360 250Z', c.pale, 5)
    + clip('M360 250C480 250 540 350 540 480L556 900L164 900L180 480C180 350 240 250 360 250Z', hatch(150, 260, 300, 900, 8, 3, c.light, -30) + both(brush('M250 700C236 780 232 840 240 900', 5) + brush('M300 760C296 810 296 850 300 900', 4)))
    + both(shape('M294 380C316 380 326 404 326 430C326 458 314 476 296 476C276 476 264 456 264 430C264 402 274 380 294 380Z', INK, 0) + `<circle cx="304" cy="414" r="9" fill="${PAPER}"/>` + brush('M256 350C276 336 300 336 322 350', 6)) + shape('M336 520C336 506 384 506 384 520C388 560 376 580 360 580C344 580 332 560 336 520Z', INK, 0)
    + shape('M330 628L390 628L376 660L344 660Z', c.main, 4) + shape('M344 660L376 660L398 800L360 846L322 800Z', c.main, 4) + clip('M344 660L376 660L398 800L360 846L322 800Z', [690, 730, 770, 810].map((y) => brush(`M310 ${y + 24}L410 ${y - 16}`, 9, c.deep, 0.5, 0.8)).join(''))
    + shape('M436 276L436 196C436 180 446 170 462 170L554 170C570 170 580 180 580 196L580 256C580 272 570 282 554 282L496 282L462 316Z', PAPER, 4) + [474, 508, 542].map((x) => round(x, 226, 11, c.main, 2)).join('') + both(shape('M186 560C130 560 110 620 130 670C150 640 176 640 196 660Z', c.pale, 4)),
  // A count made of noodles, with cape, hat and monocle.
  spaghetti: (c) => both(shape('M330 640C250 600 190 560 150 440C140 560 130 720 120 900L360 900Z', INK, 4) + shape('M322 640C262 610 214 570 176 490C180 600 210 680 290 740Z', c.main, 4))
    + shape('M300 620L420 620L450 900L270 900Z', PAPER, 4) + both(shape('M356 672L306 640L306 704Z', c.main, 3.5)) + round(360, 672, 11, c.deep)
    + (() => { let o = ''; const col = [GOLDL, '#F0D9A4', GOLD]; for (let i = 0; i < 26; i += 1) { const t = i / 25, x = 226 + t * 268, len = 130 + Math.sin(i * 1.7) * 46, s = Math.sin(i * 2.3) * 40; const d = `M${f(x)} ${f(400 + Math.cos(i * 1.3) * 30)}C${f(x + s)} ${f(470)} ${f(x - s)} ${f(520)} ${f(x + s * 0.6)} ${f(470 + len)}`; o += `<path d="${d}" fill="none" stroke="${INK}" stroke-width="21" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${col[i % 3]}" stroke-width="15" stroke-linecap="round"/>`; } return o; })()
    + shape('M360 330C450 330 484 390 478 460C470 540 420 570 360 570C300 570 250 540 242 460C236 390 270 330 360 330Z', GOLDL, 4.5)
    + [['M262 420C330 380 330 460 400 420C450 396 470 420 470 440'], ['M254 520C300 540 330 500 380 536C420 556 450 530 462 510'], ['M270 380C320 356 360 380 420 356']].map(([d]) => brush(d, 5, GOLDD, 0.5, 0.5)).join('')
    + both(face(GOLDL, eye(308, 450, 30, 0.55))) + `<circle cx="412" cy="450" r="42" fill="none" stroke="${GOLDD}" stroke-width="7"/>` + brush('M452 464C480 530 470 600 440 650', 4, GOLDD, 0.5, 0.6) + brush('M316 524C340 540 380 540 410 516', 6) + both(brush('M358 506C330 494 300 500 288 484', 8, INK, 0.3, 0.1)) + both(shape('M336 530L342 556L350 532Z', PAPER, 2.2))
    + shape('M270 340L286 196L434 196L450 340Z', INK, 4) + shape('M276 308L279 280L441 280L444 308Z', c.main, 2) + shape('M210 340C260 322 460 322 510 340C500 366 220 366 210 340Z', INK, 4) + brush('M300 210L292 272', 5, '#4A4E57', 0.5),
  // An hourglass that talks, and talks.
  meeting: (c) => [[150, 330, 1, c.pale], [574, 300, -1, PAPER], [138, 560, 1, PAPER], [586, 540, -1, c.pale]].map(([x, y, s, col]) => at(x, y, shape('M-66 -46C-66 -60 -56 -66 -44 -66L44 -66C56 -66 66 -60 66 -46L66 18C66 32 56 40 44 40L30 40L46 74L2 40L-44 40C-56 40 -66 32 -66 18Z', col, 4) + [-34, -10, 14].map((v, i) => brush(`M-42 ${v}L${[42, 30, 8][i]} ${v}`, 6, c.deep, 0.5, 0.7)).join(''), ` scale(${s} 1)`)).join('')
    + shape('M236 300L484 300C490 440 420 500 396 560C420 620 490 680 484 830L236 830C230 680 300 620 324 560C300 500 230 440 236 300Z', '#FBF8F2', 5)
    + clip('M236 300L484 300C490 440 420 500 396 560C420 620 490 680 484 830L236 830C230 680 300 620 324 560C300 500 230 440 236 300Z', shape('M220 400C300 384 420 384 500 400L400 560L320 560Z', c.main, 0) + shape('M220 900L220 800C270 740 330 700 360 690C390 700 450 740 500 800L500 900Z', c.main, 3) + `<path d="M355 560h10v140h-10z" fill="${c.main}"/>` + hatch(220, 300, 290, 840, 8, 2.4, c.light, -30))
    + both(face('#FBF8F2', eye(310, 368, 32, 0.35))) + shape('M318 436C318 420 402 420 402 436C406 480 384 496 360 496C336 496 314 480 318 436Z', INK, 3) + shape('M336 478C346 466 374 466 384 478C376 490 344 490 336 478Z', c.light, 0)
    + shape('M206 250L514 250L514 302L206 302Z', GOLD, 4.5) + shape('M206 828L514 828L514 884L206 884Z', GOLD, 4.5) + both(shape('M214 302L236 302L236 828L214 828Z', GOLDD, 3.5)) + shape('M250 218L470 218L484 250L236 250Z', GOLDL, 4),
  // An old computer with a beard of cables. It has not been touched for years.
  legacy: (c) => shape('M160 900C160 760 220 690 360 690C500 690 560 760 560 900Z', c.deep, 5)
    + (() => { let o = ''; for (let i = 0; i < 13; i += 1) { const x = 236 + i * 20.6, l = 120 - Math.abs(i - 6) * 11, s = (i % 2 ? 1 : -1) * 16; const d = `M${f(x)} 610C${f(x + s)} 660 ${f(x - s)} 690 ${f(x + s * 0.5)} ${f(650 + l)}`; o += `<path d="${d}" fill="none" stroke="${INK}" stroke-width="19" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${[c.main, '#C9C4B8', c.light][i % 3]}" stroke-width="13" stroke-linecap="round"/>`; } return o; })()
    + shape('M180 250L540 250C556 250 562 260 562 274L552 600C552 618 542 626 526 626L194 626C178 626 168 618 168 600L158 274C158 260 164 250 180 250Z', '#DDD5C3', 5) + clip('M158 250L230 250L240 626L158 626Z', hatch(140, 250, 250, 626, 8, 3, '#A99F8A', -30))
    + shape('M214 300L506 300C516 300 520 306 520 314L512 530C512 540 506 546 496 546L224 546C214 546 208 540 208 530L200 314C200 306 204 300 214 300Z', c.dark, 4.5) + Array.from({ length: 14 }, (_, i) => `<path d="M206 ${314 + i * 17}H514" stroke="${c.main}" stroke-width="2" opacity=".55"/>`).join('')
    + both(`<path d="M262 392h56v40h-56z" fill="${c.pale}"/>` + brush('M250 360L332 392', 13, c.pale, 0.5, 0.7)) + `<path d="M290 492h22v-14h22v14h22v-14h22v14h22v-14h22v14h-22v14h-22v-14h-22v14h-22v-14h-22v14h-22z" fill="${c.pale}"/>`
    + round(500, 586, 13, c.main) + [220, 246, 272, 298].map((x) => `<path d="M${x} 572v28" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`).join('') + brush('M262 250L214 168', 7, INK, 0.5, 0.5) + brush('M300 250L372 158', 7, INK, 0.5, 0.5) + round(212, 166, 10, GOLDL) + round(374, 156, 10, GOLDL)
    + [0, 1, 2, 3].map((i) => `<path d="M${560 - i * 26} 250C${556 - i * 18} ${272 + i * 8} ${556 - i * 6} ${280 + i * 14} 562 ${282 + i * 24}" fill="none" stroke="${PAPER}" stroke-width="2.6"/>`).join('') + `<path d="M562 250L470 330M562 250L530 366" stroke="${PAPER}" stroke-width="2.6"/>`,
  // A bell that never stops.
  notify: (c) => both([0, 1, 2].map((i) => `<path d="M${196 - i * 34} ${380 - i * 30}C${164 - i * 40} ${440} ${164 - i * 40} ${520} ${196 - i * 34} ${580 + i * 30}" fill="none" stroke="${GOLDL}" stroke-width="${13 - i * 3}" stroke-linecap="round"/>`).join('') + shape('M176 700L250 690L220 750L268 744L180 860L200 780L150 790Z', GOLDL, 4))
    + round(360, 796, 44, c.deep, 5) + shape('M326 250C326 200 394 200 394 250C480 270 500 350 504 450C508 560 530 620 574 690L146 690C190 620 212 560 216 450C220 350 240 270 326 250Z', c.main, 5)
    + clip('M326 250C326 200 394 200 394 250C480 270 500 350 504 450C508 560 530 620 574 690L146 690C190 620 212 560 216 450C220 350 240 270 326 250Z', hatch(120, 240, 290, 700, 8, 3, c.deep, -30)) + shape('M132 690L588 690C600 690 604 700 604 716C604 734 596 744 584 744L136 744C124 744 116 734 116 716C116 700 120 690 132 690Z', GOLD, 4.5)
    + both(face(c.main, eye(304, 430, 38, 0.8))) + shape('M276 530C300 516 420 516 444 530C440 610 400 636 360 636C320 636 280 610 276 530Z', INK, 4) + shape('M284 536C310 526 410 526 436 536L430 560L290 560Z', PAPER, 2) + shape('M316 616C336 596 384 596 404 616C380 634 340 634 316 616Z', '#D9534A', 0)
    + round(486, 276, 50, '#C3352B', 4.5) + `<path d="M466 250l14 -9h9v68h-13v-50l-10 6z" fill="${PAPER}"/><path d="M498 241h20v12h-9v4c9 0 13 6 13 24s-6 28 -18 28h-10v-12h8c6 0 7 -5 7 -14s-2 -14 -8 -14h-6z" fill="${PAPER}"/>`,
};
const tint = (main, light, pale, deep, dark) => ({ main, light, pale, deep, dark });
const COLOURS = {
  bug: tint('#7C9A2C', '#B9CB7E', '#E3EAC8', '#3F5213', '#26320B'), creep: tint('#C0505F', '#DF98A0', '#F3D6D8', '#6E2530', '#45151D'), deadline: tint('#C2482B', '#E49A80', '#F5D8CB', '#6E2413', '#45150A'), ghost: tint('#5B6FA8', '#A9B6DA', '#E6EAF5', '#2F3D6B', '#1C2544'),
  spaghetti: tint('#9A2C34', '#D58F93', '#F0D5D5', '#561318', '#350A0D'), meeting: tint('#B87514', '#DDB473', '#F3E3C6', '#6B420A', '#432905'), legacy: tint('#2F8F73', '#8CC9B6', '#CDEBE0', '#1C4A3D', '#0F2B24'), notify: tint('#4B2E82', '#9D88C9', '#DDD4EF', '#2A1850', '#1A0E34'),
};

const [X0, Y0, X1, Y1, K] = [38, 62, 682, 984, 26];
const CARD = `M${X0 + K} ${Y0}L${X1 - K} ${Y0}C${X1 - K} ${Y0 + 14} ${X1 - 14} ${Y0 + K} ${X1} ${Y0 + K}L${X1} ${Y1 - K}C${X1 - 14} ${Y1 - K} ${X1 - K} ${Y1 - 14} ${X1 - K} ${Y1}L${X0 + K} ${Y1}C${X0 + K} ${Y1 - 14} ${X0 + 14} ${Y1 - K} ${X0} ${Y1 - K}L${X0} ${Y0 + K}C${X0 + 14} ${Y0 + K} ${X0 + K} ${Y0 + 14} ${X0 + K} ${Y0}Z`;
const WINDOW = 'M84 838L84 400C84 260 200 130 360 130C520 130 636 260 636 400L636 838Z';
export function rivalSvg(id) {
  resetIds();
  const c = COLOURS[id] || COLOURS.bug;
  const line = (i, w, col) => `<path d="${CARD}" fill="none" stroke="${col}" stroke-width="${w}" transform="translate(360 523) scale(${1 - (2 * i) / 644} ${1 - (2 * i) / 922}) translate(-360 -523)"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="1008" viewBox="0 0 720 1008">${shape(CARD, INK, 0)}${line(11, 5, c.main)}${line(20, 1.5, c.light)}`
    + `<path d="${WINDOW}" fill="none" stroke="${c.main}" stroke-width="12"/>${clip(WINDOW, `<path d="M0 0H720V1008H0Z" fill="${c.pale}"/>${rays(360, 480, 32, c.light, 0.7)}${round(360, 480, 190, c.pale, 0)}${(DRAW[id] || DRAW.bug)(c)}`)}${contour(WINDOW, 4)}<path d="M62 838H658" stroke="${c.main}" stroke-width="6"/>${contour(CARD, 3)}</svg>`;
}
