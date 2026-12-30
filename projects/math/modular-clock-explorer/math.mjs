export function mod(value, modulus) {
  if (!Number.isSafeInteger(value) || !Number.isSafeInteger(modulus) || modulus < 2) {
    throw new RangeError('Use integers and a modulus of at least 2.');
  }
  const remainder = value % modulus;
  return remainder < 0 ? remainder + modulus : remainder + 0;
}

export function orbit(start, step, modulus) {
  const first = mod(start, modulus);
  const jump = mod(step, modulus);
  const values = [first];
  const advance = (value) => value >= modulus - jump
    ? value - (modulus - jump)
    : value + jump;
  let current = advance(first);
  while (current !== first) {
    values.push(current);
    current = advance(current);
  }
  return values;
}
