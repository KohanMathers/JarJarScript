import { TokenType, KeywordLexemes } from './tokens.js';

const isWhitespace = (ch) => ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r';
const isDigit = (ch) => ch >= '0' && ch <= '9';
const isIdentStart = (ch) => (ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z') || ch === '_' || ch === '$';
const isIdent = (ch) => isIdentStart(ch) || isDigit(ch);

const twoCharOps = new Set(['==','!=','<=','>=','&&','||','++','--','+=','-=','*=','/=','%=','=>','**']);
const threeCharOps = new Set(['===','!==','**=','>>=','<<=']);

export class Lexer {
  constructor() {
    this.source = '';
    this.idx = 0;
    this.line = 1;
    this.col = 1;
  }

  tokenize(source) {
    this.source = source;
    this.idx = 0;
    this.line = 1;
    this.col = 1;
    const tokens = [];
    while (!this._eof()) {
      const ch = this._peek();
      if (isWhitespace(ch)) {
        this._consumeWhitespace();
        continue;
      }
      if (ch === '/' && this._peek(1) === '/') {
        this._consumeLineComment();
        continue;
      }
      if (ch === '/' && this._peek(1) === '*') {
        this._consumeBlockComment();
        continue;
      }
      const start = this._loc();
      if (ch === '"' || ch === "'") {
        tokens.push(this._readString(ch, start));
        continue;
      }
      if (ch === '`') {
        tokens.push(this._readTemplate(start));
        continue;
      }
      if (isDigit(ch)) {
        tokens.push(this._readNumber(start));
        continue;
      }
      if (isIdentStart(ch)) {
        tokens.push(this._readIdent(start));
        continue;
      }
      // operators / punctuators
      const opTok = this._readOperatorOrPunct(start);
      if (opTok) {
        tokens.push(opTok);
        continue;
      }
      throw this._error(`Unexpected character '${ch}'`, start);
    }
    tokens.push({ type: TokenType.EOF, value: 'EOF', loc: this._loc() });
    return tokens;
  }

  _peek(n = 0) {
    return this.source[this.idx + n] || '';
  }

  _advance() {
    const ch = this.source[this.idx++];
    if (ch === '\n') {
      this.line += 1;
      this.col = 1;
    } else {
      this.col += 1;
    }
    return ch;
  }

  _loc() {
    return { line: this.line, column: this.col, index: this.idx };
  }

  _eof() {
    return this.idx >= this.source.length;
  }

  _consumeWhitespace() {
    while (!this._eof() && isWhitespace(this._peek())) {
      this._advance();
    }
  }

  _consumeLineComment() {
    while (!this._eof() && this._peek() !== '\n') {
      this._advance();
    }
  }

  _consumeBlockComment() {
    this._advance();
    this._advance();
    while (!this._eof()) {
      if (this._peek() === '*' && this._peek(1) === '/') {
        this._advance();
        this._advance();
        return;
      }
      this._advance();
    }
    throw this._error('Unterminated block comment', this._loc());
  }

  _readString(quote, start) {
    this._advance();
    let value = '';
    while (!this._eof()) {
      const ch = this._advance();
      if (ch === quote) {
        return { type: TokenType.STRING, value, loc: start };
      }
      if (ch === '\\') {
        const next = this._advance();
        value += ch + next;
      } else {
        value += ch;
      }
    }
    throw this._error('Unterminated string literal', start);
  }

  _readTemplate(start) {
    this._advance();
    let value = '';
    while (!this._eof()) {
      const ch = this._advance();
      if (ch === '`') {
        return { type: TokenType.TEMPLATE, value, loc: start };
      }
      if (ch === '\\') {
        const next = this._advance();
        value += ch + next;
      } else {
        value += ch;
      }
    }
    throw this._error('Unterminated template literal', start);
  }

  _readNumber(start) {
    let value = '';
    while (!this._eof() && isDigit(this._peek())) value += this._advance();
    if (this._peek() === '.' && isDigit(this._peek(1))) {
      value += this._advance();
      while (!this._eof() && isDigit(this._peek())) value += this._advance();
    }
    return { type: TokenType.NUMBER, value, loc: start };
  }

  _readIdent(start) {
    let value = '';
    while (!this._eof() && isIdent(this._peek())) value += this._advance();
    if (KeywordLexemes.has(value)) {
      return { type: TokenType.KEYWORD, value, loc: start };
    }
    return { type: TokenType.IDENT, value, loc: start };
  }

  _readOperatorOrPunct(start) {
    const ch1 = this._peek();
    const ch2 = ch1 + this._peek(1);
    const ch3 = ch2 + this._peek(2);
    if (threeCharOps.has(ch3)) {
      this._advance(); this._advance(); this._advance();
      return { type: TokenType.OP, value: ch3, loc: start };
    }
    if (twoCharOps.has(ch2)) {
      this._advance(); this._advance();
      return { type: TokenType.OP, value: ch2, loc: start };
    }
    const singleOps = '+-*/%<>=!&|?:.,;(){}[]';
    if (singleOps.includes(ch1)) {
      this._advance();
      const type = '+-*/%<>=!&|?:'.includes(ch1) ? TokenType.OP : TokenType.PUNCT;
      return { type, value: ch1, loc: start };
    }
    return null;
  }

  _error(msg, loc) {
    const err = new Error(`${msg} at ${loc.line}:${loc.column}`);
    err.loc = loc;
    return err;
  }
}
