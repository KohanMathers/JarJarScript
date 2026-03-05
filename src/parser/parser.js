import { TokenType, Keywords } from '../lexer/tokens.js';
import { NodeType, literal } from './ast.js';

const JarJarToJs = new Map(Keywords);

const PRECEDENCE = new Map([
  ['||', 1],
  ['&&', 2],
  ['==', 3], ['!=', 3], ['===', 3], ['!==', 3],
  ['<', 4], ['<=', 4], ['>', 4], ['>=', 4], ['in', 4], ['instanceof', 4],
  ['+', 5], ['-', 5],
  ['*', 6], ['/', 6], ['%', 6],
  ['**', 7],
]);

const ASSIGN_OPS = new Set(['=','+=','-=','*=','/=','%=','**=']);

export class Parser {
  constructor() {
    this.tokens = [];
    this.idx = 0;
  }

  parse(tokens) {
    this.tokens = tokens;
    this.idx = 0;
    const body = [];
    while (!this._match(TokenType.EOF)) {
      body.push(this._parseStatement());
    }
    return { type: NodeType.Program, body };
  }

  _peek(n = 0) {
    return this.tokens[this.idx + n];
  }

  _advance() {
    return this.tokens[this.idx++];
  }

  _match(type, value = null) {
    const tok = this._peek();
    if (!tok) return false;
    if (tok.type !== type) return false;
    if (value !== null && tok.value !== value) return false;
    return true;
  }

  _expect(type, value = null) {
    const tok = this._peek();
    if (!this._match(type, value)) {
      const v = value ? `${type}('${value}')` : type;
      throw this._error(`Expected ${v} but got ${tok?.type}('${tok?.value}')`, tok?.loc);
    }
    return this._advance();
  }

  _error(msg, loc) {
    const l = loc || this._peek()?.loc || { line: 0, column: 0 };
    const err = new Error(`${msg} at ${l.line}:${l.column}`);
    err.loc = l;
    return err;
  }

  _isKeyword(jsName) {
    const tok = this._peek();
    if (!tok || tok.type !== TokenType.KEYWORD) return false;
    return JarJarToJs.get(tok.value) === jsName;
  }

  _isJarJar(val) {
    const tok = this._peek();
    return tok?.type === TokenType.KEYWORD && tok.value === val;
  }

  _consumeKeyword(jsName) {
    if (!this._isKeyword(jsName)) return null;
    return this._advance();
  }

  _consumeJarJar(val) {
    if (!this._isJarJar(val)) return null;
    return this._advance();
  }

  _isKeywordAhead(offset, jsNames) {
    const tok = this._peek(offset);
    if (!tok || tok.type !== TokenType.KEYWORD) return false;
    return jsNames.includes(JarJarToJs.get(tok.value));
  }

  _parseStatement() {
    if (this._isKeyword('let') || this._isKeyword('const') || this._isKeyword('var')) return this._parseVarDecl();
    if (this._isJarJar('Maken') || (this._isJarJar('Goen') && this._peek(1)?.value === 'Maken')) return this._parseFunctionDecl();
    if (this._isKeyword('class')) return this._parseClassDecl();
    if (this._isJarJar('Gos')) {
      if (this._peek(1)?.value === '{' || this._isKeywordAhead(1, ['let','const','var','function','class'])) return this._parseExport();
      return this._parseReturn();
    }
    if (this._isKeyword('if')) return this._parseIf();
    if (this._isKeyword('while')) return this._parseWhile();
    if (this._isKeyword('do')) return this._parseDoWhile();
    if (this._isKeyword('for')) return this._parseFor();
    if (this._isKeyword('break')) { this._advance(); this._consumeSemi(); return { type: NodeType.BreakStatement }; }
    if (this._isJarJar('Goen') && this._peek(1)?.value !== 'Maken') { this._advance(); this._consumeSemi(); return { type: NodeType.ContinueStatement }; }
    if (this._isKeyword('switch')) return this._parseSwitch();
    if (this._isKeyword('throw')) return this._parseThrow();
    if (this._isKeyword('debugger')) { this._advance(); this._consumeSemi(); return { type: NodeType.DebuggerStatement }; }
    if (this._isKeyword('import')) return this._parseImport();
    if (this._isJarJar('Okeeday')) {
      if (this._peek(1)?.value === '{' || this._peek(1)?.type === TokenType.PUNCT && this._peek(1)?.value === '{') {
        return this._parseTry();
      }
    }
    if (this._match(TokenType.PUNCT, '{')) return this._parseBlock();
    const expr = this._parseExpression();
    this._consumeSemi();
    return { type: NodeType.ExpressionStatement, expression: expr };
  }

  _parseBlock() {
    this._expect(TokenType.PUNCT, '{');
    const body = [];
    while (!this._match(TokenType.PUNCT, '}')) {
      body.push(this._parseStatement());
    }
    this._expect(TokenType.PUNCT, '}');
    return { type: NodeType.BlockStatement, body };
  }

  _parseVarDecl() {
    const kind = JarJarToJs.get(this._advance().value);
    const declarations = [];
    do {
      const id = this._parseIdentifier();
      let init = null;
      if (this._match(TokenType.OP, '=')) {
        this._advance();
        init = this._parseExpression();
      }
      declarations.push({ type: NodeType.VariableDeclarator, id, init });
    } while (this._match(TokenType.PUNCT, ',') && this._advance());
    this._consumeSemi();
    return { type: NodeType.VariableDeclaration, kind, declarations };
  }

  _parseIdentifier(allowKeyword = false) {
    if (allowKeyword && this._peek()?.type === TokenType.KEYWORD) {
      const tok = this._advance();
      return { type: NodeType.Identifier, name: tok.value };
    }
    const tok = this._expect(TokenType.IDENT);
    return { type: NodeType.Identifier, name: tok.value };
  }

  _parseFunctionDecl() {
    let async = false;
    if (this._isJarJar('Goen') && this._peek(1)?.value === 'Maken') {
      this._advance();
      async = true;
    }
    this._consumeJarJar('Maken');
    const id = this._parseIdentifier();
    const { params, body } = this._parseFunctionTail();
    return { type: NodeType.FunctionDeclaration, id, params, body, async };
  }

  _parseFunctionExpression() {
    let async = false;
    if (this._isJarJar('Goen') && this._peek(1)?.value === 'Maken') {
      this._advance();
      async = true;
    }
    this._consumeJarJar('Maken');
    let id = null;
    if (this._match(TokenType.IDENT) || this._peek()?.type === TokenType.KEYWORD) id = this._parseIdentifier(true);
    const { params, body } = this._parseFunctionTail();
    return { type: NodeType.FunctionExpression, id, params, body, async };
  }

  _parseFunctionTail() {
    this._expect(TokenType.PUNCT, '(');
    const params = [];
    if (!this._match(TokenType.PUNCT, ')')) {
      do {
        params.push(this._parseIdentifier());
      } while (this._match(TokenType.PUNCT, ',') && this._advance());
    }
    this._expect(TokenType.PUNCT, ')');
    const body = this._parseBlock();
    return { params, body };
  }

  _parseClassDecl() {
    this._consumeKeyword('class');
    const id = this._parseIdentifier();
    let superClass = null;
    if (this._isKeyword('extends')) {
      this._advance();
      superClass = this._parseIdentifier();
    }
    this._expect(TokenType.PUNCT, '{');
    const body = [];
    while (!this._match(TokenType.PUNCT, '}')) {
      const isStatic = this._isKeyword('static');
      if (isStatic) this._advance();
      const key = this._parseIdentifier(true);
      const { params, body: fnBody } = this._parseFunctionTail();
      body.push({ type: NodeType.MethodDefinition, key, static: isStatic, kind: key.name === 'Maken' ? 'constructor' : 'method', value: { type: NodeType.FunctionExpression, id: null, params, body: fnBody, async: false } });
    }
    this._expect(TokenType.PUNCT, '}');
    return { type: NodeType.ClassDeclaration, id, superClass, body };
  }

  _parseReturn() {
    this._advance();
    if (this._match(TokenType.PUNCT, ';')) { this._advance(); return { type: NodeType.ReturnStatement, argument: null }; }
    const argument = this._parseExpression();
    this._consumeSemi();
    return { type: NodeType.ReturnStatement, argument };
  }

  _parseIf() {
    this._consumeKeyword('if');
    this._expect(TokenType.PUNCT, '(');
    const test = this._parseExpression();
    this._expect(TokenType.PUNCT, ')');
    const consequent = this._parseStatement();
    let alternate = null;
    if (this._isJarJar('Okeeday')) {
      this._advance();
      alternate = this._parseStatement();
    }
    return { type: NodeType.IfStatement, test, consequent, alternate };
  }

  _parseWhile() {
    this._consumeKeyword('while');
    this._expect(TokenType.PUNCT, '(');
    const test = this._parseExpression();
    this._expect(TokenType.PUNCT, ')');
    const body = this._parseStatement();
    return { type: NodeType.WhileStatement, test, body };
  }

  _parseDoWhile() {
    this._consumeKeyword('do');
    const body = this._parseStatement();
    this._consumeKeyword('while');
    this._expect(TokenType.PUNCT, '(');
    const test = this._parseExpression();
    this._expect(TokenType.PUNCT, ')');
    this._consumeSemi();
    return { type: NodeType.DoWhileStatement, test, body };
  }

  _parseFor() {
    this._consumeKeyword('for');
    this._expect(TokenType.PUNCT, '(');
    let init = null;
    if (!this._match(TokenType.PUNCT, ';')) {
      if (this._isKeyword('let') || this._isKeyword('const') || this._isKeyword('var')) {
        init = this._parseVarDecl();
      } else {
        init = this._parseExpression();
      }
    }

    if (this._isKeyword('in') || this._isKeyword('of')) {
      const kind = JarJarToJs.get(this._advance().value);
      const right = this._parseExpression();
      this._expect(TokenType.PUNCT, ')');
      const body = this._parseStatement();
      return { type: NodeType.ForStatement, init, test: null, update: null, right, forType: kind, body };
    }

    this._expect(TokenType.PUNCT, ';');
    const test = this._match(TokenType.PUNCT, ';') ? null : this._parseExpression();
    this._expect(TokenType.PUNCT, ';');
    const update = this._match(TokenType.PUNCT, ')') ? null : this._parseExpression();
    this._expect(TokenType.PUNCT, ')');
    const body = this._parseStatement();
    return { type: NodeType.ForStatement, init, test, update, right: null, forType: null, body };
  }

  _parseSwitch() {
    this._consumeKeyword('switch');
    this._expect(TokenType.PUNCT, '(');
    const discriminant = this._parseExpression();
    this._expect(TokenType.PUNCT, ')');
    this._expect(TokenType.PUNCT, '{');
    const cases = [];
    while (!this._match(TokenType.PUNCT, '}')) {
      if (this._isKeyword('case')) {
        this._advance();
        const test = this._parseExpression();
        this._expect(TokenType.PUNCT, ':');
        const consequent = [];
        while (!this._isKeyword('case') && !this._isKeyword('default') && !this._match(TokenType.PUNCT, '}')) {
          consequent.push(this._parseStatement());
        }
        cases.push({ type: NodeType.SwitchCase, test, consequent });
      } else if (this._isKeyword('default')) {
        this._advance();
        this._expect(TokenType.PUNCT, ':');
        const consequent = [];
        while (!this._isKeyword('case') && !this._match(TokenType.PUNCT, '}')) {
          consequent.push(this._parseStatement());
        }
        cases.push({ type: NodeType.SwitchCase, test: null, consequent });
      } else {
        throw this._error('Unexpected token in switch', this._peek().loc);
      }
    }
    this._expect(TokenType.PUNCT, '}');
    return { type: NodeType.SwitchStatement, discriminant, cases };
  }

  _parseTry() {
    this._consumeJarJar('Okeeday');
    const block = this._parseBlock();
    let handler = null;
    let finalizer = null;
    if (this._isKeyword('catch')) {
      this._advance();
      this._expect(TokenType.PUNCT, '(');
      const param = this._parseIdentifier();
      this._expect(TokenType.PUNCT, ')');
      const body = this._parseBlock();
      handler = { param, body };
    }
    if (this._isKeyword('finally')) {
      this._advance();
      finalizer = this._parseBlock();
    }
    return { type: NodeType.TryStatement, block, handler, finalizer };
  }

  _parseThrow() {
    this._advance();
    const argument = this._parseExpression();
    this._consumeSemi();
    return { type: NodeType.ThrowStatement, argument };
  }

  _parseImport() {
    this._consumeKeyword('import');
    let specifiers = [];
    let source = null;
    if (this._match(TokenType.STRING)) {
      source = this._advance().value;
    } else {
      if (this._match(TokenType.IDENT)) {
        const local = this._parseIdentifier();
        specifiers.push({ type: 'ImportDefaultSpecifier', local });
        if (this._match(TokenType.PUNCT, ',')) this._advance();
      }
      if (this._match(TokenType.OP, '*')) {
        this._advance();
        this._consumeKeyword('as');
        const local = this._parseIdentifier();
        specifiers.push({ type: 'ImportNamespaceSpecifier', local });
      } else if (this._match(TokenType.PUNCT, '{')) {
        this._advance();
        while (!this._match(TokenType.PUNCT, '}')) {
          const imported = this._parseIdentifier();
          let local = imported;
          if (this._isKeyword('as')) {
            this._advance();
            local = this._parseIdentifier();
          }
          specifiers.push({ type: 'ImportSpecifier', imported, local });
          if (this._match(TokenType.PUNCT, ',')) this._advance();
        }
        this._expect(TokenType.PUNCT, '}');
      }
      this._consumeKeyword('from');
      source = this._expect(TokenType.STRING).value;
    }
    this._consumeSemi();
    return { type: NodeType.ImportDeclaration, specifiers, source };
  }

  _parseExport() {
    this._consumeJarJar('Gos');
    if (this._isJarJar('Dalee')) {
      this._advance();
      const decl = this._parseExpression();
      this._consumeSemi();
      return { type: NodeType.ExportDefaultDeclaration, declaration: decl };
    }
    if (this._match(TokenType.PUNCT, '{')) {
      this._advance();
      const specifiers = [];
      while (!this._match(TokenType.PUNCT, '}')) {
        const local = this._parseIdentifier();
        let exported = local;
        if (this._isKeyword('as')) {
          this._advance();
          exported = this._parseIdentifier();
        }
        specifiers.push({ local, exported });
        if (this._match(TokenType.PUNCT, ',')) this._advance();
      }
      this._expect(TokenType.PUNCT, '}');
      let source = null;
      if (this._isKeyword('from')) {
        this._advance();
        source = this._expect(TokenType.STRING).value;
      }
      this._consumeSemi();
      return { type: NodeType.ExportNamedDeclaration, specifiers, source, declaration: null };
    }
    if (this._isJarJar('Maken') || this._isKeyword('class') || this._isKeyword('let') || this._isKeyword('const') || this._isKeyword('var')) {
      const declaration = this._parseStatement();
      return { type: NodeType.ExportNamedDeclaration, declaration, specifiers: [], source: null };
    }
    const expr = this._parseExpression();
    this._consumeSemi();
    return { type: NodeType.ExportNamedDeclaration, declaration: expr, specifiers: [], source: null };
  }

  _parseExpression(precedence = 0) {
    let left = this._parseUnary();
    while (true) {
      const tok = this._peek();
      if (tok?.type === TokenType.OP || (tok?.type === TokenType.KEYWORD && (this._isKeyword('in') || this._isKeyword('instanceof')))) {
        const op = tok.type === TokenType.KEYWORD ? JarJarToJs.get(tok.value) : tok.value;
        if (!PRECEDENCE.has(op) || PRECEDENCE.get(op) < precedence) break;
        this._advance();
        const nextPrec = PRECEDENCE.get(op) + (op === '**' ? 0 : 1);
        const right = this._parseExpression(nextPrec);
        const nodeType = (op === '||' || op === '&&') ? NodeType.LogicalExpression : NodeType.BinaryExpression;
        left = { type: nodeType, operator: op, left, right };
        continue;
      }
      if (tok?.type === TokenType.OP && ASSIGN_OPS.has(tok.value)) {
        this._advance();
        const right = this._parseExpression();
        left = { type: NodeType.AssignmentExpression, operator: tok.value, left, right };
        continue;
      }
      break;
    }
    return left;
  }

  _parseUnary() {
    const tok = this._peek();
    if (tok?.type === TokenType.OP && ['+','-','!'].includes(tok.value)) {
      this._advance();
      const argument = this._parseUnary();
      return { type: NodeType.UnaryExpression, operator: tok.value, argument, prefix: true };
    }
    if (tok?.type === TokenType.KEYWORD) {
      const js = JarJarToJs.get(tok.value);
      if (['typeof','delete','void','await','yield'].includes(js)) {
        this._advance();
        const argument = this._parseUnary();
        const type = js === 'await' ? NodeType.AwaitExpression : js === 'yield' ? NodeType.YieldExpression : NodeType.UnaryExpression;
        return { type, operator: js, argument, prefix: true };
      }
    }
    return this._parseUpdate();
  }

  _parseUpdate() {
    if (this._match(TokenType.OP, '++') || this._match(TokenType.OP, '--')) {
      const op = this._advance().value;
      const argument = this._parseLeftHand();
      return { type: NodeType.UpdateExpression, operator: op, argument, prefix: true };
    }
    const argument = this._parseLeftHand();
    if (this._match(TokenType.OP, '++') || this._match(TokenType.OP, '--')) {
      const op = this._advance().value;
      return { type: NodeType.UpdateExpression, operator: op, argument, prefix: false };
    }
    return argument;
  }

  _parseLeftHand() {
    let expr = this._parsePrimary();
    while (true) {
      if (this._match(TokenType.PUNCT, '.')) {
        this._advance();
        const property = this._parseIdentifier(true);
        expr = { type: NodeType.MemberExpression, object: expr, property, computed: false };
        continue;
      }
      if (this._match(TokenType.PUNCT, '[')) {
        this._advance();
        const property = this._parseExpression();
        this._expect(TokenType.PUNCT, ']');
        expr = { type: NodeType.MemberExpression, object: expr, property, computed: true };
        continue;
      }
      if (this._match(TokenType.PUNCT, '(')) {
        const args = this._parseArguments();
        expr = { type: NodeType.CallExpression, callee: expr, arguments: args };
        continue;
      }
      break;
    }
    return expr;
  }

  _parseArguments() {
    this._expect(TokenType.PUNCT, '(');
    const args = [];
    if (!this._match(TokenType.PUNCT, ')')) {
      do {
        args.push(this._parseExpression());
      } while (this._match(TokenType.PUNCT, ',') && this._advance());
    }
    this._expect(TokenType.PUNCT, ')');
    return args;
  }

  _parsePrimary() {
    const tok = this._peek();
    if (!tok) throw this._error('Unexpected end of input');
    if (tok.type === TokenType.NUMBER) { this._advance(); return literal(Number(tok.value), tok.value); }
    if (tok.type === TokenType.STRING) { this._advance(); return literal(tok.value, JSON.stringify(tok.value)); }
    if (tok.type === TokenType.TEMPLATE) { this._advance(); return { type: NodeType.TemplateLiteral, value: tok.value }; }
    if (tok.type === TokenType.IDENT) { this._advance(); return { type: NodeType.Identifier, name: tok.value }; }
    if (tok.type === TokenType.KEYWORD) {
      const js = JarJarToJs.get(tok.value);
      if (js === 'true') { this._advance(); return literal(true, 'true'); }
      if (js === 'false') { this._advance(); return literal(false, 'false'); }
      if (js === 'null') { this._advance(); return literal(null, 'null'); }
      if (js === 'undefined') { this._advance(); return literal(undefined, 'undefined'); }
      if (js === 'this') { this._advance(); return { type: NodeType.ThisExpression }; }
      if (js === 'super') { this._advance(); return { type: NodeType.Super }; }
      if (js === 'function') return this._parseFunctionExpression();
      if (js === 'new') return this._parseNewExpression();
    }
    if (this._match(TokenType.PUNCT, '(')) {
      this._advance();
      const expr = this._parseExpression();
      this._expect(TokenType.PUNCT, ')');
      return expr;
    }
    throw this._error('Unexpected token in expression', tok.loc);
  }

  _parseNewExpression() {
    this._advance();
    const callee = this._parseLeftHand();
    let args = [];
    if (this._match(TokenType.PUNCT, '(')) args = this._parseArguments();
    return { type: NodeType.NewExpression, callee, arguments: args };
  }

  _consumeSemi() {
    if (this._match(TokenType.PUNCT, ';')) this._advance();
  }
}
