// Pixel me: long brown hair, white shirt, denim overalls (from the avatar on the old site).
const PAL = {
  h: '#5a3825', H: '#8a5a3a', s: '#f3c9a5', S: '#e2ad87', e: '#2a2020', b: '#f2a08f', m: '#c0605a',
  w: '#f7f3ea', o: '#4f74ab', O: '#3c5b8c', y: '#f3c13a', k: '#3a2a22',
  g: '#b5562c', G: '#7a3a1c', n: '#e8d2b0', z: '#cfd8e6', Z: '#9fb0c8', p: '#f4f0e6', P: '#d9cfbd',
};

const IDLE = [
  '......hhhh......',
  '....hhhhhhhh....',
  '...hhHHhhhhhh...',
  '...hHhhhhhhhh...',
  '..hhhssssssshh..',
  '..hhsssssssshh..',
  '..hhsesssseshh..',
  '..hhsbssssbshh..',
  '..hhhssmmsshhh..',
  '..hhhhSsssShhh..',
  '..hhhwwsswwhhh..',
  '..hhwwwwwwwwhh..',
  '..hhoywwwwyohh..',
  '..hsoowwwwoosh..',
  '...soooooooos...',
  '...soooOOoooos..',
  '....oooOOooo....',
  '....oooooooo....',
  '....oooooooo....',
  '....ooo..ooo....',
  '....ooo..ooo....',
  '....sss..sss....',
  '....kkk..kkk....',
  '...kkkk..kkkk...',
];

const BLINK = IDLE.map((r, i) => (i === 6 ? '..hhsSssssSshh..' : r));

// Holding a guitar across the body.
const GUITAR = IDLE.map((r, i) => {
  const over = {
    12: '..hhoywwwwyonGG.',
    13: '..hsoowwwwonGG..',
    14: '...sooggggnGs...',
    15: '..ggggGGggGgs...',
    16: '.gggggGGgggg....',
    17: '.ggggGkGgggg....',
    18: '..gggggggggo....',
    19: '...ggggggoo.....',
  }[i];
  return over || r;
});

// Lying in bed, seen from the side.
const SLEEP = [
  '........................',
  '........................',
  '..hhhh..................',
  '.hhhhhh.................',
  'phhsssh.zzzzzzzzzzzzzzz.',
  'phhsSsszzZzzzzzzzzzzzzzz',
  'pphssszzzzzzzzzZzzzzzzzz',
  'pPPPPzzzzzzzzzzzzzzzzzzz',
  'nnnnnnnnnnnnnnnnnnnnnnnn',
  'GGGGGGGGGGGGGGGGGGGGGGGG',
];

function draw(rows, scale = 1) {
  const w = Math.max(...rows.map((r) => r.length)), h = rows.length;
  const c = document.createElement('canvas');
  c.width = w * scale; c.height = h * scale;
  const g = c.getContext('2d');
  rows.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      if (PAL[ch]) { g.fillStyle = PAL[ch]; g.fillRect(x * scale, y * scale, scale, scale); }
    });
  });
  return c;
}

// `sit` / `guitarSit` drop the legs so the sprite can sit behind a desk or on a stool.
export function pixelFrames(scale = 1) {
  return {
    idle: draw(IDLE, scale), blink: draw(BLINK, scale), guitar: draw(GUITAR, scale), sleep: draw(SLEEP, scale),
    sit: draw(IDLE.slice(0, 19), scale), sitBlink: draw(BLINK.slice(0, 19), scale), guitarSit: draw(GUITAR.slice(0, 20), scale),
  };
}
