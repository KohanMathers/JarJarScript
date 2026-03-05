export class Environment {
  constructor(parent = null, values = new Map()) {
    this.parent = parent;
    this.values = values;
  }
  define(name, value) { this.values.set(name, value); }
  assign(name, value) {
    if (this.values.has(name)) { this.values.set(name, value); return; }
    if (this.parent) return this.parent.assign(name, value);
    throw new Error(`Undefined variable ${name}`);
  }
  get(name) {
    if (this.values.has(name)) return this.values.get(name);
    if (this.parent) return this.parent.get(name);
    throw new Error(`Undefined variable ${name}`);
  }
}
