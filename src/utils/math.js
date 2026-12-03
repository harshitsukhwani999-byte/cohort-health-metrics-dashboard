// Small numeric helpers shared by every calculation.

export function isValidNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

// Round to one decimal place (79 stays 79, 70.333 becomes 70.3).
export function round1(value) {
  if (!isValidNumber(value)) return null;
  return Math.round(value * 10) / 10;
}

// Safe percentage: returns null instead of dividing by zero (Rule 6).
export function percentage(numerator, denominator) {
  if (!isValidNumber(numerator) || !isValidNumber(denominator) || denominator <= 0) return null;
  return (numerator / denominator) * 100;
}

export function mean(values) {
  const valid = values.filter(isValidNumber);
  if (valid.length === 0) return null;
  return valid.reduce((sum, v) => sum + v, 0) / valid.length;
}
