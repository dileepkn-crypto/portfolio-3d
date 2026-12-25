// World layout constants (units ~ metres). The corridor runs along -Z.
export const STEP = 36;        // distance between chamber centres
export const W = 14;           // corridor width
export const H = 7.6;          // corridor height
export const DW = 5.6;         // door opening width
export const DH = 4.9;         // door opening height
export const HALF = STEP / 2;

/** z of the centre of chamber i */
export const chamberZ = (i) => -STEP * i;
/** z of door j (door j opens INTO chamber j) */
export const doorZ = (j) => chamberZ(j) + HALF;
/** which side the hero prop sits on (+1 right / -1 left). The text panel takes the other side. */
export const sideOf = (i) => (i % 2 === 0 ? 1 : -1);
