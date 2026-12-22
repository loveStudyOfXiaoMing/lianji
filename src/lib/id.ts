let fallbackCounter = 0;

export function uid(prefix = ''): string {
  const cryptoObj = globalThis.crypto;
  let value: string;
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
    value = cryptoObj.randomUUID();
  } else {
    fallbackCounter += 1;
    value = `${Date.now().toString(36)}-${fallbackCounter.toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 10)}`;
  }
  return prefix ? `${prefix}-${value}` : value;
}
