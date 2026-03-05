export function createStdlib(options = {}) {
  const std = {
    console: console,
    Math: Math,
    Date: Date,
    Array: Array,
    Object: Object,
    String: String,
    Number: Number,
    Boolean: Boolean,
    JSON: JSON,
    Promise: Promise,
    setTimeout,
    setInterval,
    clearTimeout,
    clearInterval,
  };
  if (options.globals) {
    for (const [k, v] of Object.entries(options.globals)) std[k] = v;
  }
  return std;
}
