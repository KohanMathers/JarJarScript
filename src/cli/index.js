#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { Lexer } from '../lexer/lexer.js';
import { Parser } from '../parser/parser.js';
import { Analyzer } from '../analyzer/analyzer.js';
import { Transpiler } from '../transpiler/transpiler.js';
import { Interpreter } from '../interpreter/interpreter.js';

const [,, cmd, file] = process.argv;

function usage() {
  console.log('Usage: jarjar <run|build|transpile> <file.jj>');
  process.exit(1);
}

if (!cmd) usage();
if (cmd === 'repl') {
  console.log('REPL not implemented yet.');
  process.exit(1);
}
if (!file) usage();

const source = fs.readFileSync(file, 'utf8');
const lexer = new Lexer();
const parser = new Parser();
const analyzer = new Analyzer();
const transpiler = new Transpiler();

const tokens = lexer.tokenize(source);
const ast = parser.parse(tokens);
const analysis = analyzer.analyze(ast);
if (!analysis.ok) {
  console.error('Analysis errors:\n' + analysis.errors.join('\n'));
  process.exit(1);
}

if (cmd === 'transpile' || cmd === 'build') {
  const js = transpiler.transpile(ast);
  const outFile = cmd === 'build'
    ? path.join(path.dirname(file), path.basename(file, path.extname(file)) + '.js')
    : null;
  if (outFile) fs.writeFileSync(outFile, js, 'utf8');
  else console.log(js);
  process.exit(0);
}

if (cmd === 'run') {
  const js = transpiler.transpile(ast);
  const runner = new Function(js);
  runner();
  process.exit(0);
}

usage();
