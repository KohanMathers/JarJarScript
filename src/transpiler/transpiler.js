import { NodeType } from '../parser/ast.js';

export class Transpiler {
  transpile(ast) {
    this.out = [];
    this._emitNode(ast);
    return this.out.join('');
  }

  _emit(str) { this.out.push(str); }

  _emitNode(node) {
    if (!node) return;
    switch (node.type) {
      case NodeType.Program:
        node.body.forEach(n => { this._emitNode(n); if (!this._endsWithSemi(n)) this._emit('\n'); });
        break;
      case NodeType.BlockStatement:
        this._emit('{');
        node.body.forEach(n => { this._emitNode(n); if (!this._endsWithSemi(n)) this._emit(';'); });
        this._emit('}');
        break;
      case NodeType.VariableDeclaration:
        this._emit(node.kind + ' ');
        node.declarations.forEach((d, i) => {
          if (i) this._emit(',');
          this._emitNode(d);
        });
        this._emit(';');
        break;
      case NodeType.VariableDeclarator:
        this._emitNode(node.id);
        if (node.init) { this._emit('='); this._emitNode(node.init); }
        break;
      case NodeType.Identifier:
        this._emit(node.name);
        break;
      case NodeType.Literal:
        if (node.value === undefined) this._emit('undefined');
        else if (node.value === null) this._emit('null');
        else if (typeof node.value === 'string') this._emit(JSON.stringify(node.value));
        else this._emit(String(node.value));
        break;
      case NodeType.TemplateLiteral:
        this._emit('`' + node.value + '`');
        break;
      case NodeType.FunctionDeclaration:
        if (node.async) this._emit('async ');
        this._emit('function ');
        this._emitNode(node.id);
        this._emit('(');
        node.params.forEach((p,i) => { if (i) this._emit(','); this._emitNode(p); });
        this._emit(')');
        this._emitNode(node.body);
        break;
      case NodeType.FunctionExpression:
        if (node.async) this._emit('async ');
        this._emit('function');
        if (node.id) { this._emit(' '); this._emitNode(node.id); }
        this._emit('(');
        node.params.forEach((p,i) => { if (i) this._emit(','); this._emitNode(p); });
        this._emit(')');
        this._emitNode(node.body);
        break;
      case NodeType.ReturnStatement:
        this._emit('return');
        if (node.argument) { this._emit(' '); this._emitNode(node.argument); }
        this._emit(';');
        break;
      case NodeType.ExpressionStatement:
        this._emitNode(node.expression);
        this._emit(';');
        break;
      case NodeType.IfStatement:
        this._emit('if('); this._emitNode(node.test); this._emit(')');
        this._emitNode(node.consequent);
        if (node.alternate) { this._emit('else'); this._emitNode(node.alternate); }
        break;
      case NodeType.WhileStatement:
        this._emit('while('); this._emitNode(node.test); this._emit(')');
        this._emitNode(node.body);
        break;
      case NodeType.DoWhileStatement:
        this._emit('do'); this._emitNode(node.body);
        this._emit('while('); this._emitNode(node.test); this._emit(');');
        break;
      case NodeType.ForStatement:
        if (node.forType) {
          this._emit('for('); this._emitNode(node.init); this._emit(' ' + node.forType + ' '); this._emitNode(node.right); this._emit(')');
          this._emitNode(node.body);
        } else {
          this._emit('for(');
          if (node.init) this._emitNode(node.init); else this._emit(';');
          if (node.test) { this._emitNode(node.test); };
          this._emit(';');
          if (node.update) this._emitNode(node.update);
          this._emit(')');
          this._emitNode(node.body);
        }
        break;
      case NodeType.BreakStatement:
        this._emit('break;');
        break;
      case NodeType.ContinueStatement:
        this._emit('continue;');
        break;
      case NodeType.BinaryExpression:
      case NodeType.LogicalExpression:
        this._emitNode(node.left); this._emit(node.operator); this._emitNode(node.right);
        break;
      case NodeType.AssignmentExpression:
        this._emitNode(node.left); this._emit(node.operator); this._emitNode(node.right);
        break;
      case NodeType.UnaryExpression:
        this._emit(node.operator); this._emitNode(node.argument);
        break;
      case NodeType.UpdateExpression:
        if (node.prefix) { this._emit(node.operator); this._emitNode(node.argument); }
        else { this._emitNode(node.argument); this._emit(node.operator); }
        break;
      case NodeType.MemberExpression:
        this._emitNode(node.object);
        if (node.computed) { this._emit('['); this._emitNode(node.property); this._emit(']'); }
        else { this._emit('.'); this._emitNode(node.property); }
        break;
      case NodeType.CallExpression:
        this._emitNode(node.callee);
        this._emit('(');
        node.arguments.forEach((a,i)=>{ if (i) this._emit(','); this._emitNode(a); });
        this._emit(')');
        break;
      case NodeType.NewExpression:
        this._emit('new '); this._emitNode(node.callee);
        this._emit('(');
        node.arguments.forEach((a,i)=>{ if (i) this._emit(','); this._emitNode(a); });
        this._emit(')');
        break;
      case NodeType.ThisExpression:
        this._emit('this');
        break;
      case NodeType.Super:
        this._emit('super');
        break;
      case NodeType.ClassDeclaration:
        this._emit('class '); this._emitNode(node.id);
        if (node.superClass) { this._emit(' extends '); this._emitNode(node.superClass); }
        this._emit('{');
        node.body.forEach(m => this._emitNode(m));
        this._emit('}');
        break;
      case NodeType.MethodDefinition:
        if (node.static) this._emit('static ');
        this._emitNode(node.key);
        this._emit('(');
        node.value.params.forEach((p,i)=>{ if (i) this._emit(','); this._emitNode(p); });
        this._emit(')');
        this._emitNode(node.value.body);
        break;
      case NodeType.SwitchStatement:
        this._emit('switch('); this._emitNode(node.discriminant); this._emit('){');
        node.cases.forEach(c => this._emitNode(c));
        this._emit('}');
        break;
      case NodeType.SwitchCase:
        if (node.test) { this._emit('case '); this._emitNode(node.test); this._emit(':'); }
        else { this._emit('default:'); }
        node.consequent.forEach(n => { this._emitNode(n); if (!this._endsWithSemi(n)) this._emit(';'); });
        break;
      case NodeType.TryStatement:
        this._emit('try'); this._emitNode(node.block);
        if (node.handler) { this._emit('catch('); this._emitNode(node.handler.param); this._emit(')'); this._emitNode(node.handler.body); }
        if (node.finalizer) { this._emit('finally'); this._emitNode(node.finalizer); }
        break;
      case NodeType.ThrowStatement:
        this._emit('throw '); this._emitNode(node.argument); this._emit(';');
        break;
      case NodeType.ImportDeclaration:
        this._emit('import ');
        if (node.specifiers.length === 0) {
          this._emit(JSON.stringify(node.source));
        } else {
          const def = node.specifiers.find(s => s.type === 'ImportDefaultSpecifier');
          const ns = node.specifiers.find(s => s.type === 'ImportNamespaceSpecifier');
          const named = node.specifiers.filter(s => s.type === 'ImportSpecifier');
          let first = true;
          if (def) { this._emit(def.local.name); first = false; }
          if (ns) { if (!first) this._emit(','); this._emit('* as ' + ns.local.name); first = false; }
          if (named.length) {
            if (!first) this._emit(',');
            this._emit('{');
            named.forEach((s,i)=>{ if (i) this._emit(','); this._emit(s.imported.name + (s.local.name !== s.imported.name ? ' as ' + s.local.name : '')); });
            this._emit('}');
          }
          this._emit(' from ' + JSON.stringify(node.source));
        }
        this._emit(';');
        break;
      case NodeType.ExportNamedDeclaration:
        this._emit('export ');
        if (node.declaration) { this._emitNode(node.declaration); }
        else {
          this._emit('{');
          node.specifiers.forEach((s,i)=>{ if (i) this._emit(','); this._emit(s.local.name + (s.exported.name !== s.local.name ? ' as ' + s.exported.name : '')); });
          this._emit('}');
          if (node.source) this._emit(' from ' + JSON.stringify(node.source));
          this._emit(';');
        }
        break;
      case NodeType.ExportDefaultDeclaration:
        this._emit('export default '); this._emitNode(node.declaration); this._emit(';');
        break;
      case NodeType.DebuggerStatement:
        this._emit('debugger;');
        break;
      case NodeType.AwaitExpression:
        this._emit('await '); this._emitNode(node.argument);
        break;
      case NodeType.YieldExpression:
        this._emit('yield '); this._emitNode(node.argument);
        break;
      default:
        throw new Error(`Unhandled node type ${node.type}`);
    }
  }

  _endsWithSemi(node) {
    return [NodeType.VariableDeclaration, NodeType.ExpressionStatement, NodeType.ReturnStatement, NodeType.ThrowStatement, NodeType.BreakStatement, NodeType.ContinueStatement, NodeType.DebuggerStatement].includes(node.type);
  }
}
