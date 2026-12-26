import { ADVANCED } from '../data/advanced';
import { AdvancedId, CharmId, EnemyTypeId, HackId, HeroClassId, StarId } from '../types/game';
import { PixBuf } from './pixbuf';

/** Shared palette for every sprite in the game. All art faces RIGHT; enemies are flipped on draw. */
export const PALETTE: Record<string, string> = {
  k: '#15101c',
  e: '#1b1420',
  s: '#f4c99c',
  S: '#cf9264',
  w: '#fbf8ee',
  W: '#c3c8d6',
  g: '#959cb0',
  G: '#5a6078',
  y: '#ffd23f',
  Y: '#b67a16',
  r: '#e5383b',
  R: '#8f1d2c',
  b: '#3f82f0',
  B: '#23479e',
  n: '#4cb944',
  N: '#24702f',
  p: '#a45cf0',
  P: '#5d2a9c',
  o: '#fb8b24',
  O: '#b3490f',
  t: '#a4683a',
  T: '#5c371d',
  c: '#5ee0f5',
  C: '#1e88a8',
  m: '#f56fb0',
  M: '#ad2c72',
  x: '#2f2c40',
  X: '#4c4866',
  v: '#e8dfc4',
  V: '#a99c79',
  l: '#a7e34b',
  L: '#5d8a1f',
  h: '#ffe9a8',
};

const A = (rows: string) => PixBuf.ascii(rows.replace(/^\n/, '').replace(/\n\s*$/, '').split('\n'));

export const HERO_SPRITES: Record<HeroClassId, PixBuf> = {
  fighter: A(`
......bb........
.....bbbb.......
....gwwggg......
...gwwggggg.....
...gwggggyg.....
...ggyyyyyy...w.
...ggsseses..ww.
...gGsseses.ww..
....Gsssss.ww...
...bBBBBBByw....
.gggbbyybbsy....
gyyygbyybb.Y....
gybygbbbbb......
gyyygBbbbB......
.ggg.GG.GG......
.....TT.TT......`),
  ranger: A(`
.....nnnn.......
....nnnnnn......
...nnNNNNnn.....
..nnNssssNn..t..
..nnNseses...wt.
..nnNseses...w.t
..nNNssssN...w.t
...nNNNNN....w.t
..tnnnnnnn...w.t
.tTnnttnnnsssw.t
.tTNnnnnnn...w.t
.tTNnnnnN....wt.
..TNNttNN....t..
...nnnnnn.......
....TT.TT.......
....TT.TT.......`),
  wizard: A(`
.......pp.......
......ppp.......
.....pppp.......
....Ppppp....cc.
....Pyyyy...cwcc
..PPpppppppp.cc.
....sseses...T..
....sseses...T..
....wwwwww...T..
...pPwwwwp...T..
..pppwwwppp..T..
..ppppwwppsssT..
..Ppppyyppp..T..
..Pppppppp...T..
..PPpppppp...T..
...PPPPPPP......`),
  rogue: A(`
.....XXXX.......
....XXXXXX......
...XXxxxxXX.....
...XxssssxX.....
...Xxseses......
...Xxseses......
...xooooooo.....
..oooOOOOo....w.
.oo.XxxxxX...ww.
.o.XXxxxxXX.ww..
...XXxxxxXXsy...
..sXxxyyxX......
.yw.XxxxX.......
.ww.xxxxx.......
.w..XX.XX.......
....xx.xx.......`),
  cleric: A(`
.....yyyy.......
....wwwwww......
...wwwyywww.....
...wwyyyyww..y..
...wwwyywww.yyy.
...wwseses.yyhyy
...Wwseses..yyy.
...Wwsssss...y..
....WwwwwW...t..
...wwwyywww..t..
..wwwyyyywwsst..
..wWwwyywww..t..
...Wwwyyww...t..
...Wwwwwww...t..
...WWwwwww......
....TT..TT......`),
  barbarian: A(`
..w........w....
..ww.gggg.ww.gg.
..wwggggggwwgwwg
...wGggggGw.gwwg
....sseses..gwgt
....sseses...g.t
....ooooooo....t
....ooooooo....t
...sSoooooss...t
..sssSooossss..t
..sssstttssssssT
..SssSssssSs...t
...S.tttttt....t
.....TTTTTT....t
.....ss.ss......
.....TT.TT......`),
  bard: A(`
..yy............
.yyymmmmm.......
..ymmmmmmm......
.MmmmmmmmmmM....
....tseses......
....tseses......
...ttsssss......
....tsssss......
....mMyyMm......
...mmmyymmm.oo..
...mmmmmmsoooo..
...MmmsttttTooo.
....mmmmm.oooo..
....MmmmM..oo...
....MM.MM.......
....TT.TT.......`),
  dragon: A(`
.......RR.....................
......RrrR............y..y....
.....RroorR..........yy.yy....
....RrooorrR........rrrrrr....
...RroooorrrR......rrrrrrrr...
..RrooooorrrrR.....rrrywrrrrr.
..RroooorrrrrR.....rrryerrrrrr
.RrooRoorrrrrrR....RrrrrrrrRre
.RroR.RorrrRrrR....Rrrrrrrrrrr
.RoR...RorrR.RrR..rRrrrrrwRwRw
.RR.....RorR..RRrrrrRrrrrrrrr.
.R.......RrrrrrrrrrrrRyyRRRR..
..........rrrrrrrrrrryyy......
.........rrrrrrrrrrrryyy......
..r.....Rrrrrrrrrrrryyyy......
.rr....Rrrrrrrrrrrryyyy.......
rr....Rrrrrrrrrrrrryyy........
Rrr..RrrRrrrrrrrRryyy.........
.RrrrrrR.RrrrR..RrrR..........
..RRRRR..RrrR...RrrR..........
.........RrrrR..RrrrR.........
.........wrwrw..wrwrw.........`),
};

/** Colour swaps applied once a hero is promoted at Lv.3. */
/** Advanced jobs wear a dark gold outline so they stand out in a crowd. */
const ADV_OUTLINE = '#7a4a00';

export const PROMOTED_SWAP: Record<HeroClassId, Record<string, string>> = {
  fighter: { b: '#fbf8ee', B: '#b67a16', g: '#ffd23f', G: '#b67a16', w: '#fff6c9' },
  ranger: { n: '#3c6e8f', N: '#1b3650', t: '#c3c8d6' },
  wizard: { p: '#3f82f0', P: '#1c2f7a', T: '#ffd23f', c: '#ff8a5c' },
  rogue: { X: '#7c1f3a', x: '#3c1024', o: '#d7dbe6', O: '#959cb0' },
  cleric: { w: '#fff6c9', W: '#ffd23f', y: '#fb8b24' },
  barbarian: { g: '#e5383b', G: '#8f1d2c', t: '#4c4866', T: '#2f2c40', o: '#fbf8ee' },
  bard: { m: '#5ee0f5', M: '#1e88a8', o: '#ffd23f' },
  dragon: { r: '#ffc531', R: '#b3640f', o: '#fff1b0', y: '#fbf8ee' },
};

// ---------------------------------------------------------------- bosses (shape-built)

function owlbear(): PixBuf {
  const b = new PixBuf(34, 34);
  b.disc(15, 21, 11, 10, 'T').disc(16, 20, 10, 9, 't');
  b.disc(17, 23, 6, 6, 'V').disc(17, 22, 6, 6, 'v');
  for (const [x, y] of [[13, 20], [17, 21], [21, 20], [15, 24], [19, 24]]) b.set(x, y, 'V').set(x + 1, y, 'V');
  b.disc(17, 10, 9, 8, 'T').disc(18, 9, 8, 7, 't');
  b.line(9, 4, 7, 0, 'T', 2).line(25, 4, 28, 0, 'T', 2);
  b.disc(15, 9, 3.4, 3.4, 'v').disc(23, 9, 3.4, 3.4, 'v');
  b.disc(15.5, 9, 1.6, 1.6, 'r').disc(23.5, 9, 1.6, 1.6, 'r').set(16, 9, 'k').set(24, 9, 'k');
  b.stamp(['yyyy', 'yyyy', '.yY.', '.YY.'], 18, 11);
  b.line(6, 17, 3, 25, 'T', 5).line(26, 17, 30, 23, 't', 5);
  b.stamp(['w.w.w'], 1, 28).stamp(['w.w.w'], 28, 26);
  b.rect(8, 29, 6, 4, 'T').rect(18, 29, 6, 4, 't');
  b.stamp(['w.w.w.'], 8, 33).stamp(['w.w.w.'], 18, 33);
  return b;
}

function beholder(): PixBuf {
  const b = new PixBuf(36, 34);
  const stalks: [number, number, number, number][] = [
    [10, 12, 3, 7],
    [14, 9, 10, 2],
    [18, 8, 18, 1],
    [22, 9, 26, 2],
    [26, 12, 33, 7],
  ];
  for (const [x0, y0, x1, y1] of stalks) {
    b.line(x0, y0, x1, y1, 'P', 2).disc(x1, y1, 2, 2, 'p').set(x1, y1, 'y').set(x1 + 1, y1, 'k');
  }
  b.disc(18, 20, 14, 13, 'P').disc(19, 19, 12.6, 11.6, 'p');
  b.disc(12, 13, 2.4, 1.6, 'm');
  b.disc(20, 16, 6.6, 5.4, 'w').disc(21, 16, 3.6, 4, 'r').disc(21.5, 16, 1.8, 2.8, 'k').set(20, 14, 'w');
  b.disc(20, 26, 8, 3.6, 'k');
  for (let x = 13; x <= 27; x += 3) b.set(x, 24, 'w').set(x, 25, 'w').set(x + 1, 28, 'w');
  b.set(8, 22, 'M').set(9, 25, 'M').set(30, 21, 'M').set(29, 24, 'M');
  return b;
}

function lich(): PixBuf {
  const b = new PixBuf(32, 34);
  b.stamp(['y.y.y.y', 'yyyyyyy', 'yryryry'], 11, 0);
  b.disc(14.5, 8, 5.5, 5.5, 'v').disc(13, 9, 4, 4, 'V').disc(15, 8, 4.8, 4.8, 'v');
  b.rect(13, 7, 3, 3, 'k').rect(18, 7, 3, 3, 'k').set(14, 8, 'c').set(19, 8, 'c').set(17, 10, 'k');
  b.stamp(['vkvkvkv', '.v.v.v.'], 12, 12);
  for (let y = 15; y < 33; y++) {
    const half = 5 + (y - 15) * 0.38;
    b.line(14 - half, y, 16 + half, y, 'C');
    b.line(15 - half * 0.55, y, 16 + half * 0.6, y, 'x');
  }
  b.line(4, 15, 9, 13, 'C', 4).line(20, 14, 26, 16, 'C', 4);
  b.rect(14, 16, 3, 15, 'P').set(15, 18, 'y').set(15, 21, 'y').set(15, 24, 'y');
  b.line(8, 19, 4, 23, 'C', 3).set(3, 25, 'v').set(4, 25, 'v').set(5, 25, 'v');
  b.line(27, 6, 27, 33, 'T').line(28, 6, 28, 33, 't');
  b.disc(27.5, 4, 3.2, 3.2, 'c').disc(27.5, 3.5, 1.5, 1.5, 'w');
  b.set(26, 17, 'v').set(29, 17, 'v').set(26, 18, 'v').set(29, 18, 'v');
  for (let x = 4; x < 28; x += 3) b.set(x, 33, '.');
  return b;
}

function tiamat(): PixBuf {
  const b = new PixBuf(52, 42);
  // wings
  b.line(18, 24, 6, 6, 'R', 2);
  for (let i = 0; i < 12; i++) b.line(6 + i * 0.6, 6 + i * 1.4, 1 + i * 0.4, 20 + i, 'R').line(7 + i, 7 + i * 1.4, 2 + i, 22 + i * 0.6, 'r');
  // body + tail
  b.line(14, 34, 3, 38, 'R', 5).line(3, 38, 0, 34, 'R', 3);
  b.disc(21, 30, 12, 8, 'R').disc(22, 29, 11, 7, 'r').disc(27, 32, 6, 5, 'y');
  b.rect(12, 35, 5, 6, 'R').rect(24, 35, 5, 6, 'r');
  b.stamp(['w.w.w.'], 12, 41).stamp(['w.w.w.'], 24, 41);
  // five chromatic heads
  const heads: [number, number, string, string][] = [
    [24, 4, 'w', 'W'],
    [35, 6, 'x', 'X'],
    [43, 13, 'r', 'R'],
    [44, 23, 'b', 'B'],
    [40, 32, 'n', 'N'],
  ];
  for (const [hx, hy, c, d] of heads) {
    b.line(25, 26, (25 + hx) / 2 + 1, (26 + hy) / 2 - 1, d, 4).line((25 + hx) / 2 + 1, (26 + hy) / 2 - 1, hx, hy + 1, d, 4);
    b.line(26, 26, (26 + hx) / 2 + 1, (26 + hy) / 2 - 1, c, 2).line((26 + hx) / 2 + 1, (26 + hy) / 2 - 1, hx, hy + 1, c, 2);
    b.disc(hx + 1, hy, 3.6, 2.8, c).rect(hx + 3, hy, 5, 2, c).rect(hx + 2, hy + 3, 5, 1, d);
    b.set(hx + 1, hy - 1, 'y').set(hx + 2, hy - 1, 'k').set(hx + 7, hy, 'k');
    b.set(hx + 4, hy + 2, 'w').set(hx + 6, hy + 2, 'w');
    b.set(hx - 2, hy - 3, 'y').set(hx - 3, hy - 4, 'y').set(hx + 1, hy - 4, 'y').set(hx + 1, hy - 3, 'y');
  }
  return b;
}

export const ENEMY_SPRITES: Record<EnemyTypeId, PixBuf> = {
  goblin: A(`
.....lllll......
....lllllll.....
ll.lllllllll.ll.
.lllllyellyell..
..lLlllllllll...
....llllllll....
....LwLwLwL.....
....ttttttt...W.
...lttTTttll.WW.
...l.ttttt.lWW..
.....tttt..T....
....ll..ll......
....LL..LL......`),
  kobold: A(`
...v....v.......
...vv..vv.......
...oooooo.......
..oooyeooyoo....
..oooooooooooo..
...oOooooowow...
....oooooo.....W
..o.ttottto...tW
.oo.ooyyoo.oott.
.o.ooyyyoo.tt...
.ooooyyyott.....
..OO.oooo.......
....oo..oo......
....OO..OO......`),
  hobgoblin: A(`
.....GGGGG......
....GggggGG.....
...GggggggGG....
.rrrryerryer....
...rrrrrrrrr..w.
....RwrrrwR..ww.
...GGrrrrG..ww..
..GgGGGGGG.ww...
.rGggggggGGw....
.rrGgyyggrrY....
.rr.Gggggr......
....GttttG......
....Gg..gG......
....rr..rr......
....TT..TT......`),
  orc: A(`
......xxx.......
....LxxxLL......
...LLLLLLLL.....
..LLLreLLreL.gg.
..LLLLLLLLLLgwwg
...LwLLLLwL.gwwg
...LLLLLLL..gwgt
.LLLttttttLL.g.t
LLLLtTTTTtLLL..t
LLLLttttttLLLLLT
.LL.LLLLLL.....t
.LL.tttttt.....t
....TttttT......
....LL..LL......
....TT..TT......`),
  skeleton: A(`
.....vvvvv......
....vvvvvvv.....
....vkkvkkv.....
....vkrvkrv...w.
....vvvkvvv..ww.
.....vkvkv..ww..
......VvV..ww...
...vvvvvvv.w....
..v.VkvkV.vY....
.GGGvvvvv..Y....
GgggG.v.........
GgygGvvv........
.GGG.v.v........
....vv.vv.......
....V..V........`),
  ghoul: A(`
.....XXXX.......
....XcccccX.....
....ccccccc.....
...cckrckrc.....
...cccccccc.....
...cCwkwkwC.....
....cCCCCC......
..ccccccccc.....
.cc.cCCCc.ccc...
.cc.ccccc..cww..
.cw.CcccC...w...
.ww..ttt........
....cc.cc.......
...cc...cc......
...CC...CC......`),
  mimic: A(`
....TTTTTTTT....
..TTttttttttTT..
.TtttttttttttyT.
.TtttttyyttttyT.
.YYYYYYyyYYYYYY.
.w.w.w.w.w.w.w..
.kwkwkwkwkwkwk..
.krekkkkrekkkk..
.kkkmmmmmmkkkk..
.kwkmmmmmmmwkw..
.w.w.wmmmmmw.w..
.YYYYYYmmmmmYYY.
.TttttttmmmmmyT.
.TttttttttmmmmT.
.TTTTTTTTTTTmTT.`),
  drow: A(`
.....wwwww......
....wwwwwww.....
...wwPPPPPw.....
..Pwwreprew.....
...wwPPPPP....t.
...wwPPPPP....wt
...wwwPPP.....wt
...wxxxxxx....wt
..xxXpyypXx...wt
..xxxxxxxxPPtttt
..PxxXxxXx....wt
...xxxxxxx....wt
...XxxxxxX....t.
....xx.xx.......
....XX.XX.......`),
  wight: A(`
....C.CCC.C.....
....CCCCCCC.....
....BbbbbbB...c.
....Bkckckb..cc.
....BbbbbbB.cc..
..BBBBBBBB.cc...
.BbBbcccbbBc....
.BbbBbccbbBC....
.BbBBbccbBbb....
..B.BbbbbB......
..x.BBCCBB......
.xx.xbbbbx......
.xx.xBxxBx......
.x..BB.BB.......
....xx.xx.......`),
  gargoyle: A(`
G.........g...G.
GG..g...gg...GG.
GGG.ggggg...GGG.
GgGGgyegyegGGgG.
GggGgggggggGggG.
.GgGgkwkwkgGgG..
..GGGggggGGGG...
..GgggggggggG...
.gg.gGGGGg.ggg..
.gg.ggGGgg..gg..
.ww.GggggG..ww..
....gGGGGg......
....gg..gg......
...ggg..ggg.....
...w.w..w.w.....`),
  mindflayer: A(`
.....mmmmm......
....mmmmmmm.....
...mmmmmmmmm....
...mMwemmwem....
...mmmmmmmmm....
...MmmMmmMmm....
....m.mm.m.m....
.PPPm.m.mm.mPP..
PPpPP.m.m.PPpPP.
PppPyyyyyyPPppP.
PppPxxpxxxPPppm.
mP.PxxpxxxP..mm.
...PxxpxxxP.....
...PxxpxxxP.....
..PPxxpxxxPP....
..PPPPPPPPPP....`),
  dragonborn: A(`
...v...v........
....vrrrrr......
....rrrrrrr.....
...Rrryerryrr...
...RrrrrrrrrrR..
...RRrrrrwrwr.w.
....RRRrrR...ww.
..GGGGGGGGG.ww..
.GggGyyyGggww...
.rrGggyggGry....
.rr.GgyggG.Y....
r...GggggG......
rr..RttttR......
.rrrrr.rr.......
...RR..RR.......`),
  wyvern: A(`
.OO.....................
.OooO..........y.y......
..OoooO.......yooo......
..OoyooO.....ooooooo....
...OoyyooO...oooyeooooo.
...OoyyyooO..ooooooooook
....OoyyyyoOOooOwowowo..
.....OoyyooooooO........
......OOooooooo.........
O....OoooooyyyO.........
oO..OooooooyyO..........
.oooooOoooooO...........
..OOO.OoO.OoO...........
......oo..oo............
.....w.w.w.w............`),
  fire_elemental: A(`
.......r........
...r..rr...r....
...rr.rro.rr....
....rrroorrr.r..
..r.rroooorrrr..
..rrrooooooorr..
.rrroooyyyooor..
.rroowkyyywkorr.
.rroowkyyywkoor.
.rrooyyyyyyyoor.
..rooyykkkkyorr.
..rrooyyyyyoor..
...rroooooorr...
....rrroorrr....
......rrrr......`),
  boss_owlbear: owlbear(),
  boss_beholder: beholder(),
  boss_lich: lich(),
  boss_tiamat: tiamat(),
};

export const NPC_SPRITES = {
  shop: A(`
.....tttt.......
....tttttt......
..TTTTTTTTTT....
....sseses......
....sseses......
....SvvvvS......
....vvvvvv......
...nnvvvvnn.....
..nnnnyynnnn....
..nnTnnnnTnn.TT.
..sn.TttT.nsTttT
...N.nnnn..TtyyT
...N.nnnn..TtyyT
.....nnnn..TtttT
....NN..NN.TTTT.
....TT..TT......`),
  scout: A(`
.....TTTT.......
....TttttT......
...TTTTTTTT.....
....sseses......
....sseses...GG.
....ssssss..gwcG
.....sssss.ggGG.
...bbbbbbbggG...
..bbbyybbsG.....
..bBbbbbbbsT....
..sBbyybb.T.T...
...Bbbbb..T..T..
...Bbbbb.T...T..
....BB.BB....T..
....TT.TT.......
....TT.TT.......`),
  trainer: A(`
......gggg......
.....gWWWWg.....
....gWWWWWWg....
....rrrrrrrrr...
....sseses..r...
....sseses...y..
....sWWWWs..yyy.
....WWWWWW...T..
...RRrWWrRR..T..
..RRRrrWrRRR.T..
..RRrrrrrrRRsT..
..sR.yyyy.Rs.T..
....RRRRRR...T..
....RRRRRR...T..
.....RR.RR...T..
.....TT.TT......`),
};

/** Rainbow d20: the wild slot symbol. */
export const WILD_SPRITE = A(`
.......rr.......
.....rrrroo.....
...rrrrroooooo..
..mrrrrooooooyy.
..mmkkkkkkkkyyy.
..mmmkwwwwkyyyy.
..pmmkwwwwkyynn.
..ppmmkwwkyynnn.
..pppmkwwkynnnn.
..ppppmkkynnnnn.
..pppppkkcnnnnn.
..bbbpbbccccnnn.
...bbbbbccccccn.
.....bbbbccc....
.......bcc......`);

// ---------------------------------------------------------------- star tree icons (9x9)

const SWORD = A(`
.......ww
......wWw
.....wWw.
....wWw..
Y..wWw...
.YwWw....
..Yw.....
.T.Y.....
T...Y....`);
const HEART = A(`
.rr...rr.
rhhr.rrrr
rhrrrrrrr
rrrrrrrrR
rrrrrrrrR
.rrrrrrR.
..rrrrR..
...rrR...
....R....`);
const CARD = A(`
..wwwwww.
..wyyyyw.
..wyrryw.
..wyrryw.
..wyyyyw.
..wwwwww.
..wBBBBw.
..wBBBBw.
..wwwwww.`);
const COIN = A(`
..yyyyy..
.yhhhhyY.
yhyyyyyyY
yhyYYYyyY
yhyYyyyyY
yhyYYYyyY
yhyyyyyyY
.yyyyyyY.
..YYYYY..`);
const PLUS = A(`
.........
...nnn...
...nln...
.nnnlnnn.
.nlllllN.
.nnnlnNN.
...nln...
...NNN...
.........`);
const EYE = A(`
.........
..mmmmm..
.mwwwwwm.
mwwCCCwwm
mwwCkCwwm
mwwCCCwwm
.mwwwwwm.
..mmmmm..
.........`);
const KEY = A(`
.yyy.....
yy.yy....
y...y....
yy.yy....
.yyyyyyyy
...Y..y.y
......y.y
.........
.........`);

export const STAR_ICONS: Record<StarId, PixBuf> = {
  atk1: SWORD,
  atk2: SWORD,
  atk3: SWORD,
  hp1: HEART,
  hp2: HEART,
  hp3: HEART,
  noble: A(`
.........
y...y...y
yy.yyy.yy
yyyyyyyyy
yryybyyry
yyyyyyyyy
YYYYYYYYY
.........
.........`),
  mentor: A(`
.........
BBBB.BBBB
BwwwBwwwB
BwWwBwWwB
BwwwBwwwB
BwWwBwWwB
BwwwBwwwB
BBBBBBBBB
....B....`),
  card4: CARD,
  cardrare: A(`
..mmmmmm.
..mpppPm.
..mpyypm.
..myyyym.
..mpyypm.
..mpppPm.
..mppppm.
..mPPPPm.
..mmmmmm.`),
  purse: COIN,
  recruit: A(`
.r.......
.rrrrrrr.
.rrrwrrr.
.rrwwwrr.
.rrrwrrr.
.rrrrrrr.
.T.......
.T.......
.T.......`),
  cheap: A(`
.nn....n.
n..n..n..
n..n.n...
.nn.n....
...n.....
..n..nn..
.n..n..n.
n...n..n.
.....nn..`),
  luck: A(`
....w....
..wwwww..
.wwWwWww.
wwWkkkWww
wWkkwkkWw
wwkkkkkww
.wwWWWww.
..wwwww..
....w....`),
  rainbow: A(`
..rrrrr..
.rooooor.
royyyyyor
oynnnnnyo
yn.bbb.ny
n.b...b.n
n.b...b.n
.........
.........`),
  padplus: A(`
.........
GGGGGGGGG
GrrrrrrrG
GGGGGGGGG
.........
...yyy...
....y....
...y.y...
.........`),
  coins: A(`
...yyyy..
..yhyyyY.
..yyyyyY.
.yyyyYYYY
yhyyyY...
yyyyyYyy.
.YYYYhyyY
....yyyyY
.....YYY.`),
  room1: PLUS,
  room2: PLUS,
  legacy: A(`
...www...
..wwwww..
.wkwwkww.
.wwwwwww.
.wwkkwww.
.wwwwwww.
.wwwwwww.
.w.ww.ww.
.........`),
  sale: A(`
.ooooo...
oowooooo.
owkwooooo
oowoooooo
.oooooooo
..oooooO.
...oooO..
....oO...
.........`),
  stock4: A(`
rwrwrwrwr
rwrwrwrwr
RWRWRWRWR
.T.....T.
.Ty.c.mT.
.TTTTTTT.
.TtttttT.
.T.....T.
.........`),
  gift: A(`
..yy.yy..
...yyy...
rrrryrrrr
rrrryrrrr
.RRRyRRR.
.rrryrrr.
.rrryrrr.
.RRRyRRR.
.........`),
  smith: A(`
.gggggg..
gWWWWWWg.
gGGGGGGg.
.gg.tt...
....tt...
....tt...
....tt...
....tt...
....TT...`),
  hack4: EYE,
  hack0: KEY,
  heart: HEART,
  comfort: A(`
....y....
...yyy...
..yyhyy..
.TTTTTTT.
.TyhyyyT.
.tttttttT
.ttttttTT
.TTTTTTT.
.........`),
  mend: A(`
.yyyyyyy.
yoooooooy
yyooooY.y
.yooooYy.
..yoooY..
...yyY...
....Y....
...yyY...
..yyyyY..`),
};

// ---------------------------------------------------------------- item icons (12x12)

export const CHARM_ICONS: Record<CharmId, PixBuf> = {
  bag_of_holding: A(`
...T....T...
....TttT....
....yyyy....
...tttttt...
..tttttttt..
.tttthtttTt.
.ttthhhttTt.
.tttthtttTt.
.tttttttTTt.
..TttttTTT..
...TTTTTT...`),
  necklace_of_fireballs: A(`
.yy......yy.
.y........y.
.y........y.
..y......y..
..y......y..
...yy..yy...
..ro.yy.or..
.rooo..ooor.
.royo..oyor.
..rrorrorr..
....ryyr....
.....rr.....`),
  stone_of_good_luck: A(`
...nn..nn...
..nlln.nlln.
..nllnnnlln.
...nnlllnn..
....nllln...
...nnlllnn..
..nllnnnlln.
..nlln.nlln.
...nn.N.nn..
......N.....
.....NN.....`),
  ring_of_vampirism: A(`
.....rr.....
....rmrr....
....rrrR....
...yyrRyy...
..yy.yy.yy..
.yy......yY.
.y........Y.
.y........Y.
.yy......YY.
..yy....YY..
...yYYYYY...`),
  belt_of_giant_strength: A(`
............
............
TT........TT
tTT......TTt
tttTTTTTTttt
ttttyyyytttt
ttttyTTytttt
ttttyTTytttt
tTTtyyyytTTt
TT.TTTTTT.TT
............`),
  bards_golden_lute: A(`
.........TT.
........TyT.
.......Tt...
......tt....
.....tt.....
...yyty.....
..yyyyyy....
.yyyTTyyY...
.yyyTTyyY...
.yyyyyyYY...
..yyyyYY....
...YYYY.....`),
  periapt_of_revival: A(`
..y......y..
...y....y...
....y..y....
.....yy.....
....wwww....
...wwyyww...
..wwyyyyww..
..wwyyyyww..
...wwyyww...
....wwww....
.....ww.....`),
  boots_of_haste: A(`
...ttt......
...ttt......
.w.ttt......
wwwttt......
.wwwtt......
..wwttt.....
...ttttttt..
...ttttttttt
...TTTTTTTTT
..T.T..T.T..`),
  cloak_of_protection: A(`
....yyyy....
...bbyybb...
..bbbbbbbb..
..bbBbbBbb..
.bbbBbbBbbb.
.bbbBbbBbbb.
.bbBbbbbBbb.
.bbBbbbbBbb.
bbbBbbbbBbbb
bbBbbbbbbBbb
.BB.BBBB.BB.`),
  wand_of_lightning: A(`
.......yy.c.
......yyyc..
.....yyyyyy.
....c..yyy..
......yyy.c.
.....tTy....
....tT......
...tT..c....
..tT........
.tT.........
.T..........`),
  dragon_scale_talisman: A(`
.....yy.....
....y..y....
...rrrrrr...
..rroorroor.
.rrorrorrorR
.rrrrrrrrrrR
.rroorroorRR
..rorrorrRR.
...rrrrrRR..
....rrrRR...
.....rRR....`),
  d20_amulet: A(`
.....pp.....
...pppppp...
..ppwwwwpp..
.pppwPPwppP.
.ppwppppwPP.
.ppwwwwwwPP.
.pwppppppwP.
.pppppppPPP.
..ppppPPPP..
...PPPPPP...
.....PP.....`),
  crown_of_greed: A(`
............
.y....y....y
.yy..yyy..yy
.yyyyyyyyyyy
.yyryybyynyy
.yyyyyyyyyyy
.YYYYYYYYYYY
.yyyyyyyyyyy
............`),
  scroll_of_frost: A(`
.VvvvvvvvV..
VvV.....vVV.
.vvvvcvvvv..
.vvcvcvcvv..
.vvvcccvvv..
.vccccccc...
.vvvcccvvv..
.vvcvcvcvv..
.vvvvcvvvv..
VvV.....vVV.
.VvvvvvvvV..`),
};

export const HACK_ICONS: Record<HackId, PixBuf> = {
  loaded_dice_fighter: HERO_SPRITES.fighter,
  loaded_dice_wizard: HERO_SPRITES.wizard,
  loaded_dice_ranger: HERO_SPRITES.ranger,
  loaded_dice_rogue: HERO_SPRITES.rogue,
  dragon_magnet: WILD_SPRITE,
  super_elastic: A(`
...llllll...
..llwwllll..
.llwwlllllL.
.lllllllllL.
.llllllllLL.
..lllllLLL..
...LLLLLL...
............
..c.c..c.c..
.c...cc...c.`),
  bullseye_triple: A(`
...rrrrrr...
..rwwwwwwr..
.rwwrrrrwwr.
.rwrrwwrrwr.
.rwrwyywrwr.
.rwrwyywrwr.
.rwrrwwrrwr.
.rwwrrrrwwr.
..rwwwwwwr..
...rrrrrr...`),
  sacrifice_refund: A(`
.....cc.....
....cccc....
...ccwwcc...
...cwkkwc...
...cwwwwc...
...ccwwcc...
....cccc....
..GGGGGGGG..
.GgggggggGG.
.GGGGGGGGGG.`),
  expanded_crit_18: A(`
.....yy.....
...yyyyyy...
..yykkkkyy..
.yyykYYkyyY.
.yykyyyykYY.
.yykkkkkkYY.
.ykyyyyyykY.
.yyyyyyyYYY.
..yyyyYYYY..
...YYYYYY...
.....YY.....`),
  free_first_reroll: A(`
.........rr.
.GGGGGGG.rr.
.GyyyyyG.g..
.GwwwwwG.g..
.GwrbnwGgg..
.GwwwwwGg...
.GyyyyyG....
.GgggggG....
.GGkkkGG....
.GGGGGGG....`),
  pad_overcharge: A(`
......yyy...
.....yyy....
....yyy.....
...yyyyyy...
..yyyyyy....
.....yyy....
....yyy.....
...yyy......
...yy.......
...y........`),
  twin_launch: A(`
...cccccc...
..cwwccccc..
.cwwcccccpc.
.cwcccccppc.
.cccccccppc.
.ccccccpppc.
.ccpppppppc.
..cpppppcc..
...cccccc...
.....tt.....
.....tt.....`),
};

// ---------------------------------------------------------------- baking & drawing

type Baked = { canvas: HTMLCanvasElement; w: number; h: number };
const cache = new Map<string, Baked>();

let ids = 0;
const spriteIds = new WeakMap<PixBuf, number>();
function idOf(s: PixBuf): number {
  let id = spriteIds.get(s);
  if (!id) spriteIds.set(s, (id = ++ids));
  return id;
}

export interface SpriteOpts {
  flip?: boolean;
  tint?: 'white' | 'stone' | 'shadow' | 'slow';
  swap?: Record<string, string>;
  swapKey?: string;
  outline?: string;
  /** 0 = standing, 1/2 = alternate feet lifted */
  step?: 0 | 1 | 2;
}

function shade(hex: string, tint: SpriteOpts['tint']): string {
  if (tint === 'white') return '#ffffff';
  if (tint === 'shadow') return '#1a1626';
  if (!tint) return hex;
  const n = parseInt(hex.slice(1), 16);
  const lum = (((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) | 0;
  if (tint === 'stone') {
    const v = Math.round(58 + lum * 0.42);
    return `rgb(${v},${v},${v + 10})`;
  }
  return `rgb(${(lum * 0.45) | 0},${Math.min(255, 70 + lum * 0.6) | 0},${Math.min(255, 130 + lum * 0.5) | 0})`;
}

/** Bakes a sprite (with 1px outline) into an offscreen canvas. */
export function bake(s: PixBuf, o: SpriteOpts = {}): Baked {
  const key = `${idOf(s)}|${o.flip ? 1 : 0}|${o.tint ?? ''}|${o.swapKey ?? ''}|${o.outline ?? ''}|${o.step ?? 0}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const w = s.w + 2;
  const h = s.h + 2;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const mid = s.w * 0.44;
  const at = (x: number, y: number) => {
    // lift one foot: the lowest row vanishes for that half of the body
    if (o.step && y === s.h - 1 && (o.step === 1 ? x < mid : x >= mid)) return '.';
    return s.get(x, y);
  };
  const plot = (x: number, y: number, c: string) => {
    ctx.fillStyle = c;
    ctx.fillRect(o.flip ? w - 1 - x : x, y, 1, 1);
  };
  const line = o.outline ?? PALETTE.k;
  for (let y = -1; y <= s.h; y++) {
    for (let x = -1; x <= s.w; x++) {
      const ch = at(x, y);
      if (ch !== '.') plot(x + 1, y + 1, shade(o.swap?.[ch] ?? PALETTE[ch] ?? '#ff00ff', o.tint));
      else if (at(x - 1, y) !== '.' || at(x + 1, y) !== '.' || at(x, y - 1) !== '.' || at(x, y + 1) !== '.')
        plot(x + 1, y + 1, line);
    }
  }
  const out = { canvas, w, h };
  cache.set(key, out);
  return out;
}

/** Draw with the sprite's feet at (x, y). `scale` = screen px per sprite px. */
export function drawSprite(
  ctx: CanvasRenderingContext2D,
  s: PixBuf,
  x: number,
  y: number,
  scale: number,
  o: SpriteOpts = {},
  alpha = 1,
  rot = 0
) {
  const b = bake(s, o);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha *= alpha;
  ctx.translate(Math.round(x), Math.round(y));
  if (rot) ctx.rotate(rot);
  ctx.drawImage(b.canvas, Math.round((-b.w * scale) / 2), Math.round(-(b.h - 1) * scale), b.w * scale, b.h * scale);
  ctx.restore();
}

export function heroSpriteOpts(classId: HeroClassId, level: number, adv?: AdvancedId): SpriteOpts {
  if (adv) return { swap: ADVANCED[adv].swap, swapKey: `adv-${adv}`, outline: ADV_OUTLINE };
  return level >= 3 ? { swap: PROMOTED_SWAP[classId], swapKey: `promo-${classId}` } : {};
}
