export function isValidUnifiedNo(value: string): boolean {
  if (!/^\d{8}$/.test(value)) {
    return false;
  }

  const digits = value.split('').map((char) => Number(char));
  const multipliers = [1, 2, 1, 2, 1, 2, 4, 1];
  let sum = 0;

  for (let i = 0; i < digits.length; i += 1) {
    const product = digits[i] * multipliers[i];
    sum += Math.floor(product / 10) + (product % 10);
  }

  if (sum % 10 === 0) {
    return true;
  }

  return digits[6] === 7 && (sum + 1) % 10 === 0;
}

export function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString('zh-TW', {
    hour12: false
  });
}
