import { NodeType } from '../parser/ast.js';

class Scope {
  constructor(parent = null) {
    this.parent = parent;
    this.bindings = new Map();
  }
  define(name, kind) { this.bindings.set(name, { kind, assigned: true }); }
  has(name) { return this.bindings.has(name); }
  get(name) { return this.bindings.get(name) || this.parent?.get(name); }
}

export class Analyzer {
  analyze(ast) {
    const errors = [];
    const scope = new Scope();
    const inLoop = [];

    const visit = (node, sc = scope) => {
      if (!node) return;
      switch (node.type) {
        case NodeType.Program:
          node.body.forEach(n => visit(n, sc));
          break;
        case NodeType.BlockStatement: {
          const inner = new Scope(sc);
          node.body.forEach(n => visit(n, inner));
          break;
        }
        case NodeType.VariableDeclaration:
          node.declarations.forEach(d => {
            const name = d.id.name;
            if (sc.has(name)) errors.push(`Duplicate declaration of ${name}`);
            sc.define(name, node.kind);
            if (d.init) visit(d.init, sc);
          });
          break;
        case NodeType.FunctionDeclaration: {
          sc.define(node.id.name, 'function');
          const inner = new Scope(sc);
          node.params.forEach(p => inner.define(p.name, 'param'));
          visit(node.body, inner);
          break;
        }
        case NodeType.FunctionExpression: {
          const inner = new Scope(sc);
          if (node.id) inner.define(node.id.name, 'function');
          node.params.forEach(p => inner.define(p.name, 'param'));
          visit(node.body, inner);
          break;
        }
        case NodeType.Identifier: {
          const binding = sc.get(node.name);
          if (!binding) errors.push(`Undefined variable ${node.name}`);
          break;
        }
        case NodeType.AssignmentExpression:
          if (node.left.type === NodeType.Identifier) {
            const binding = sc.get(node.left.name);
            if (!binding) errors.push(`Assign to undefined ${node.left.name}`);
            if (binding?.kind === 'const') errors.push(`Cannot reassign const ${node.left.name}`);
          }
          visit(node.right, sc);
          break;
        case NodeType.ReturnStatement:
          if (node.argument) visit(node.argument, sc);
          break;
        case NodeType.IfStatement:
          visit(node.test, sc);
          visit(node.consequent, sc);
          if (node.alternate) visit(node.alternate, sc);
          break;
        case NodeType.WhileStatement:
        case NodeType.DoWhileStatement:
        case NodeType.ForStatement: {
          inLoop.push(true);
          if (node.init) visit(node.init, sc);
          if (node.test) visit(node.test, sc);
          if (node.update) visit(node.update, sc);
          if (node.right) visit(node.right, sc);
          visit(node.body, sc);
          inLoop.pop();
          break;
        }
        case NodeType.BreakStatement:
        case NodeType.ContinueStatement:
          if (inLoop.length === 0) errors.push(`${node.type} outside loop`);
          break;
        case NodeType.ExpressionStatement:
          visit(node.expression, sc);
          break;
        case NodeType.BinaryExpression:
        case NodeType.LogicalExpression:
          visit(node.left, sc); visit(node.right, sc);
          break;
        case NodeType.UnaryExpression:
        case NodeType.UpdateExpression:
          visit(node.argument, sc);
          break;
        case NodeType.MemberExpression:
          visit(node.object, sc); visit(node.property, sc);
          break;
        case NodeType.CallExpression:
        case NodeType.NewExpression:
          visit(node.callee, sc); node.arguments.forEach(a => visit(a, sc));
          break;
        case NodeType.SwitchStatement:
          visit(node.discriminant, sc);
          node.cases.forEach(c => c.consequent.forEach(n => visit(n, sc)));
          break;
        case NodeType.TryStatement:
          visit(node.block, sc);
          if (node.handler) {
            const inner = new Scope(sc);
            inner.define(node.handler.param.name, 'param');
            visit(node.handler.body, inner);
          }
          if (node.finalizer) visit(node.finalizer, sc);
          break;
        case NodeType.ThrowStatement:
          visit(node.argument, sc);
          break;
        case NodeType.ClassDeclaration:
          sc.define(node.id.name, 'class');
          node.body.forEach(m => visit(m.value, sc));
          break;
        case NodeType.TemplateLiteral:
        case NodeType.Literal:
        case NodeType.ThisExpression:
        case NodeType.Super:
        case NodeType.ImportDeclaration:
        case NodeType.ExportNamedDeclaration:
        case NodeType.ExportDefaultDeclaration:
        case NodeType.DebuggerStatement:
        case NodeType.YieldExpression:
        case NodeType.AwaitExpression:
          // Skip or handled elsewhere
          if (node.argument) visit(node.argument, sc);
          if (node.declaration) visit(node.declaration, sc);
          break;
        default:
          break;
      }
    };

    visit(ast, scope);
    return { ok: errors.length === 0, errors };
  }
}
