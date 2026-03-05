import { NodeType } from '../parser/ast.js';
import { Environment } from './environment.js';
import { createStdlib } from '../runtime/stdlib.js';

class ReturnSignal { constructor(value) { this.value = value; } }
class BreakSignal {}
class ContinueSignal {}

export class Interpreter {
  constructor(options = {}) {
    this.global = new Environment(null, new Map(Object.entries(createStdlib(options))));
  }

  execute(ast) {
    return this._eval(ast, this.global);
  }

  _eval(node, env) {
    switch (node.type) {
      case NodeType.Program: {
        let result;
        for (const stmt of node.body) {
          result = this._eval(stmt, env);
        }
        return result;
      }
      case NodeType.BlockStatement: {
        const local = new Environment(env);
        let result;
        for (const stmt of node.body) {
          try {
            result = this._eval(stmt, local);
          } catch (e) {
            if (e instanceof ReturnSignal || e instanceof BreakSignal || e instanceof ContinueSignal) throw e;
            throw e;
          }
        }
        return result;
      }
      case NodeType.VariableDeclaration:
        node.declarations.forEach(d => {
          const value = d.init ? this._eval(d.init, env) : undefined;
          env.define(d.id.name, value);
        });
        return undefined;
      case NodeType.FunctionDeclaration: {
        const fn = this._makeFunction(node, env);
        env.define(node.id.name, fn);
        return fn;
      }
      case NodeType.FunctionExpression:
        return this._makeFunction(node, env);
      case NodeType.ReturnStatement:
        throw new ReturnSignal(node.argument ? this._eval(node.argument, env) : undefined);
      case NodeType.ExpressionStatement:
        return this._eval(node.expression, env);
      case NodeType.Identifier:
        return env.get(node.name);
      case NodeType.Literal:
        return node.value;
      case NodeType.TemplateLiteral:
        return new Function(`return \`${node.value}\`;`)();
      case NodeType.IfStatement: {
        const test = this._eval(node.test, env);
        if (test) return this._eval(node.consequent, env);
        if (node.alternate) return this._eval(node.alternate, env);
        return undefined;
      }
      case NodeType.WhileStatement: {
        while (this._eval(node.test, env)) {
          try {
            this._eval(node.body, env);
          } catch (e) {
            if (e instanceof BreakSignal) break;
            if (e instanceof ContinueSignal) continue;
            throw e;
          }
        }
        return undefined;
      }
      case NodeType.DoWhileStatement: {
        do {
          try { this._eval(node.body, env); } catch (e) {
            if (e instanceof BreakSignal) break;
            if (e instanceof ContinueSignal) { /* continue */ }
            else throw e;
          }
        } while (this._eval(node.test, env));
        return undefined;
      }
      case NodeType.ForStatement: {
        if (node.forType) {
          const right = this._eval(node.right, env);
          for (const v in right) {
            if (node.init.type === NodeType.VariableDeclaration) {
              env.define(node.init.declarations[0].id.name, v);
            } else if (node.init.type === NodeType.Identifier) {
              env.assign(node.init.name, v);
            }
            try { this._eval(node.body, env); } catch (e) {
              if (e instanceof BreakSignal) break;
              if (e instanceof ContinueSignal) continue;
              throw e;
            }
          }
          return undefined;
        }
        if (node.init) this._eval(node.init, env);
        while (node.test ? this._eval(node.test, env) : true) {
          try { this._eval(node.body, env); } catch (e) {
            if (e instanceof BreakSignal) break;
            if (e instanceof ContinueSignal) { /* continue */ }
            else throw e;
          }
          if (node.update) this._eval(node.update, env);
        }
        return undefined;
      }
      case NodeType.BreakStatement:
        throw new BreakSignal();
      case NodeType.ContinueStatement:
        throw new ContinueSignal();
      case NodeType.BinaryExpression:
      case NodeType.LogicalExpression:
        return this._applyBinary(node.operator, this._eval(node.left, env), this._eval(node.right, env));
      case NodeType.AssignmentExpression: {
        if (node.left.type === NodeType.Identifier) {
          const value = this._eval(node.right, env);
          if (node.operator === '=') { env.assign(node.left.name, value); return value; }
          const current = env.get(node.left.name);
          const updated = this._applyBinary(node.operator.slice(0, -1), current, value);
          env.assign(node.left.name, updated);
          return updated;
        }
        throw new Error('Unsupported assignment target');
      }
      case NodeType.UnaryExpression:
        return this._applyUnary(node.operator, this._eval(node.argument, env));
      case NodeType.UpdateExpression: {
        if (node.argument.type !== NodeType.Identifier) throw new Error('Unsupported update target');
        const current = env.get(node.argument.name);
        const next = node.operator === '++' ? current + 1 : current - 1;
        env.assign(node.argument.name, next);
        return node.prefix ? next : current;
      }
      case NodeType.MemberExpression: {
        const obj = this._eval(node.object, env);
        const prop = node.computed ? this._eval(node.property, env) : node.property.name;
        return obj[prop];
      }
      case NodeType.CallExpression: {
        const callee = this._eval(node.callee, env);
        const args = node.arguments.map(a => this._eval(a, env));
        return callee(...args);
      }
      case NodeType.NewExpression: {
        const callee = this._eval(node.callee, env);
        const args = node.arguments.map(a => this._eval(a, env));
        return new callee(...args);
      }
      case NodeType.ThisExpression:
        return env.get('this');
      case NodeType.SwitchStatement: {
        const disc = this._eval(node.discriminant, env);
        let matched = false;
        for (const c of node.cases) {
          if (!matched && (c.test === null || this._eval(c.test, env) === disc)) matched = true;
          if (matched) {
            for (const stmt of c.consequent) {
              try { this._eval(stmt, env); } catch (e) {
                if (e instanceof BreakSignal) return undefined;
                throw e;
              }
            }
          }
        }
        return undefined;
      }
      case NodeType.ThrowStatement:
        throw this._eval(node.argument, env);
      case NodeType.TryStatement: {
        try { this._eval(node.block, env); }
        catch (e) {
          if (node.handler) {
            const catchEnv = new Environment(env);
            catchEnv.define(node.handler.param.name, e);
            this._eval(node.handler.body, catchEnv);
          } else throw e;
        } finally {
          if (node.finalizer) this._eval(node.finalizer, env);
        }
        return undefined;
      }
      default:
        throw new Error(`Interpreter: unhandled node type ${node.type}`);
    }
  }

  _applyBinary(op, a, b) {
    switch (op) {
      case '+': return a + b;
      case '-': return a - b;
      case '*': return a * b;
      case '/': return a / b;
      case '%': return a % b;
      case '==': return a == b;
      case '!=': return a != b;
      case '===': return a === b;
      case '!==': return a !== b;
      case '<': return a < b;
      case '<=': return a <= b;
      case '>': return a > b;
      case '>=': return a >= b;
      case '&&': return a && b;
      case '||': return a || b;
      default: throw new Error(`Unsupported operator ${op}`);
    }
  }

  _applyUnary(op, v) {
    switch (op) {
      case '+': return +v;
      case '-': return -v;
      case '!': return !v;
      case 'typeof': return typeof v;
      case 'void': return void v;
      case 'delete': return true;
      case 'await': return v;
      case 'yield': return v;
      default: throw new Error(`Unsupported unary ${op}`);
    }
  }

  _makeFunction(node, env) {
    const fn = (...args) => {
      const local = new Environment(env);
      node.params.forEach((p, i) => local.define(p.name, args[i]));
      try {
        this._eval(node.body, local);
      } catch (e) {
        if (e instanceof ReturnSignal) return e.value;
        throw e;
      }
      return undefined;
    };
    return fn;
  }
}
