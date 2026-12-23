import { LIGHT, pack, rampOf, shadeIndex } from './raster.js';

/** Mikica's colors, matched to photos of the real one: black all over with a brown shine, also her nose and paws. */
export const COAT = {
  fur: rampOf([8, 7, 9], [22, 20, 23], [40, 37, 40], [70, 63, 64], [112, 102, 100]),
  paw: rampOf([18, 17, 20], [36, 34, 38], [64, 59, 62]),
  rim: pack(116, 112, 122),
  seam: pack(66, 68, 80),
  edge: pack(6, 6, 10),
  toe: pack(10, 10, 14),
  innerEar: pack(86, 58, 56),
  tuft: { o: pack(148, 143, 146), W: pack(244, 242, 243) },
  nose: pack(88, 84, 92),
  noseShade: pack(58, 55, 62),
  mouth: pack(104, 97, 102),
  mouthInside: pack(122, 36, 56),
  tongue: pack(255, 128, 150),
  fang: pack(250, 248, 240),
  whisker: pack(198, 195, 198),
  lid: pack(150, 148, 156),
};

const DOTS_PER_UNIT = 16; // the bouquet cat measures fur in units, Mikica in dots

/** Brightness of a hair strand in [-1, 1]. */
function strand(across, along) {
  const bent = across + 0.1 * Math.sin(2.4 * along);
  return Math.sin(17 * bent + 1.6 * Math.sin(4 * along)) * Math.sin(9.7 * bent - 5 * along + 1);
}

// The strands never change, so they are worked out once, four samples per dot, and looked up while drawing.
const FINE_FUR = 4, ACROSS = 60, ALONG = 120, BEFORE = 20; // table size in dots; BEFORE is how far it starts below zero
const STRANDS = Float32Array.from({ length: ACROSS * ALONG * FINE_FUR ** 2 }, (_, at) => {
  const wide = ACROSS * FINE_FUR;
  return strand(((at % wide) / FINE_FUR - ACROSS / 2) / DOTS_PER_UNIT, (Math.floor(at / wide) / FINE_FUR - BEFORE) / DOTS_PER_UNIT);
});

function hairAt(across, along) {
  const x = Math.min(ACROSS * FINE_FUR - 1, Math.max(0, Math.round((across + ACROSS / 2) * FINE_FUR)));
  const y = Math.min(ALONG * FINE_FUR - 1, Math.max(0, Math.round((along + BEFORE) * FINE_FUR)));
  return STRANDS[y * ACROSS * FINE_FUR + x];
}

/** Shader for a round, furry part; shadow darkens it. */
export function furShader(shadow = 0, ramp = COAT.fur) {
  return (nx, ny, nz, along, across) => {
    const light = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
    const hair = hairAt(across, along), light2 = light * light, rim = 1 - nz;
    const tone = 0.1 + 0.3 * light + 0.3 * light2 * light2 * light + 0.28 * rim * rim - shadow
      + 0.1 * hair + (hair > 0.62 ? 0.1 : 0);
    return ramp[shadeIndex(tone)];
  };
}
