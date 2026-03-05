# JarJarScript

A JavaScript-like programming language with Gungan-inspired keywords, because meesa thought it was a good idea.

## Overview

JarJarScript (`.jj`) transpiles and interprets a dialect of JavaScript where all reserved keywords are replaced with phrases from Jar Jar Binks' Gungan speech. It includes a full pipeline: lexer, parser, semantic analyzer, transpiler, and interpreter.

## Installation

```bash
npm install
npm link  # makes `jarjar` available globally
```

Requires Node.js >= 18.

## CLI

```bash
jarjar run file.jj         # interpret a .jj file directly
jarjar build file.jj       # compile to JavaScript
jarjar transpile file.jj   # print transpiled JS to stdout
```

## Keyword Reference

| JarJarScript | JavaScript  |
|--------------|-------------|
| `Yousa`      | `let`       |
| `Dat`        | `const`     |
| `Bees`       | `var`       |
| `Maken`      | `function`  |
| `Gos`        | `return`    |
| `Mesa`       | `this`      |
| `Bombad`     | `super`     |
| `Yesa`       | `true`      |
| `Nosa`       | `false`     |
| `Nutten`     | `null`      |
| `NoKnow`     | `undefined` |
| `Wesa`       | `if`        |
| `Okeeday`    | `else`      |
| `Looky`      | `switch`    |
| `Disa`       | `case`      |
| `Dalee`      | `default`   |
| `Longo`      | `while`     |
| `Tenska`     | `for`       |
| `Doen`       | `do`        |
| `HowWude`    | `break`     |
| `Goen`       | `continue`  |
| `Hep`        | `catch`     |
| `Nutsen`     | `throw`     |
| `Tis`        | `finally`   |
| `Comen`      | `import`    |
| `Frum`       | `from`      |
| `Asa`        | `as`        |
| `Selongabye` | `await`     |
| `Machineeks` | `class`     |
| `Biggen`     | `static`    |
| `Whosa`      | `typeof`    |
| `Bein`       | `instanceof`|
| `Gongen`     | `delete`    |
| `Insa`       | `in`        |
| `Offa`       | `of`        |
| `Giben`      | `yield`     |

## Examples

### Functions

```jj
Dat greet = Maken(name) {
  Wesa (name === NoKnow) {
    Gos "Yousa nobody!";
  }
  Gos `Hello, ${name}!`;
};

Yousa result = greet("Anakin");
console.log(result);
```

### Loops

```jj
Yousa sum = 0;
Tenska (Yousa i = 0; i < 5; i++) {
  sum = sum + i;
}
console.log(sum);
```

### Classes

```jj
Machineeks Greeter {
  Maken(name) {
    Mesa.name = name;
  }
  say() {
    Gos `Hello, ${Mesa.name}!`;
  }
}

Yousa g = Maken Greeter("Jar Jar");
console.log(g.say());
```

## Project Structure

```
src/
  lexer/        # Tokenizer — maps Gungan keywords to token types
  parser/       # Builds AST from token stream
  analyzer/     # Semantic analysis
  transpiler/   # Converts AST to standard JavaScript
  interpreter/  # Directly evaluates AST
  runtime/      # Standard library
  cli/          # Command-line interface
examples/       # Sample .jj files
tests/          # Jest test suite
```

## Development

```bash
npm test        # run tests
```
