import type { SyntaxNode } from '@lezer/common';
import { parser } from '@lezer/python';

export type Python = {
  /** Names it needs from above, and everywhere in the source it asks for them. */
  reads: Map<string, number[]>;
  /** Names it leaves behind for the cells below. */
  makes: string[];
  /** The ones of those it only imported. */
  imports: Set<string>;
};

/** Methods that change what they're called on. */
const CHANGERS = new Set(
  'append extend insert remove pop clear sort reverse update setdefault popitem add discard appendleft popleft extendleft'.split(' '),
);
const FUNCTIONS = new Set(['FunctionDefinition', 'LambdaExpression']);

const kidsOf = (node: SyntaxNode) => {
  const kids: SyntaxNode[] = [];
  for (let kid = node.firstChild; kid; kid = kid.nextSibling) kids.push(kid);
  return kids;
};

/**
 * Works out what a cell takes from the ones above it and what it leaves for the ones below, without
 * running it. It goes in the order Python would: `x = x + 1` needs an `x`, and `x = 1; x += 1` doesn't.
 * When a name might not have been set yet, like after an `if`, it counts as needed.
 */
export function readPython(source: string): Python {
  const reads = new Map<string, number[]>();
  const made = new Set<string>();
  const imports = new Set<string>();
  /** Function bodies run later, so they get read last, once every name in the cell is known. */
  const later: (() => void)[] = [];
  const text = (node: SyntaxNode) => source.slice(node.from, node.to);
  const need = (node: SyntaxNode) => {
    const name = text(node);
    reads.set(name, [...(reads.get(name) ?? []), node.from]);
  };

  /** Where a name lives. `bind` and `read` do whatever this scope does with one. */
  type Scope = {
    has: (name: string) => boolean;
    /** A name that's `brief`, like the one in `except … as error`, is gone before the next cell. */
    bind: (name: string, brief?: boolean) => void;
    drop: (name: string) => void;
    /** A function made here sees these instead. */
    inner: (name: string) => boolean;
    /** Runs `inside` with its own idea of what's been set, and says what that ended up as. */
    branch: (inside: () => void) => Set<string>;
    settle: (sure: Set<string>[]) => void;
    top: boolean;
  };

  const topScope = (): Scope => {
    let sure = new Set<string>();
    return {
      has: (name) => sure.has(name),
      bind: (name, brief) => (sure.add(name), brief || made.add(name)),
      drop: (name) => (sure.delete(name), made.delete(name)),
      inner: () => false,
      branch: (inside) => {
        const before = sure;
        sure = new Set(before);
        inside();
        const after = sure;
        sure = before;
        return after;
      },
      settle: ([first, ...rest]) => first?.forEach((name) => rest.every((other) => other.has(name)) && sure.add(name)),
      top: true,
    };
  };

  /** For everything but the top level, names don't come and go: they're in or they're not. */
  const fixedScope = (own: Set<string>, outer: Scope, options: { bind?: Scope['bind']; hidden?: boolean } = {}): Scope => ({
    has: (name) => own.has(name) || outer.has(name),
    bind: options.bind ?? ((name) => own.add(name)),
    drop: () => {},
    inner: (name) => (!options.hidden && own.has(name)) || outer.inner(name),
    branch: (inside) => (inside(), new Set()),
    settle: () => {},
    top: false,
  });

  /** The name a target hangs off of: `rows` in `rows[0].text = 1`. */
  const rootOf = (node: SyntaxNode): SyntaxNode | null =>
    node.name === 'VariableName' ? node : node.name === 'MemberExpression' && node.firstChild ? rootOf(node.firstChild) : null;

  /** Setting part of something from above makes this cell's copy the one that counts from here on. */
  const change = (node: SyntaxNode, scope: Scope) => {
    const root = rootOf(node);
    if (scope.top && root && !scope.has(text(root))) made.add(text(root));
  };

  /** Something being assigned to. Reads what it needs to get there, then binds it. */
  const target = (node: SyntaxNode, scope: Scope) => {
    if (node.name === 'VariableName') scope.bind(text(node));
    else if (node.name === 'MemberExpression') {
      change(node, scope);
      visit(node, scope);
    } else if (/^(Tuple|Array|Parenthesized)Expression$/.test(node.name)) kidsOf(node).forEach((kid) => target(kid, scope));
  };

  /** Every name a function sets anywhere is its own the whole way through, unless it says otherwise. */
  const ownNames = (nodes: SyntaxNode[]) => {
    const own = new Set<string>();
    const shared = new Set<string>();
    const collect: Scope = { has: () => true, bind: (name) => own.add(name), drop: () => {}, inner: () => true, branch: (inside) => (inside(), new Set()), settle: () => {}, top: false };
    const look = (node: SyntaxNode) => {
      if (node.name === 'ScopeStatement') kidsOf(node).slice(1).forEach((kid) => kid.name === 'VariableName' && shared.add(text(kid)));
      if (FUNCTIONS.has(node.name) || node.name === 'ClassDefinition') return;
      kidsOf(node).forEach(look);
    };
    quiet(() => nodes.forEach((node) => visit(node, collect)));
    nodes.forEach(look);
    shared.forEach((name) => own.delete(name));
    return { own, shared };
  };

  /** While collecting names, nothing should count as a read or set off another function. */
  let muted = false;
  const quiet = (inside: () => void) => {
    const before = muted;
    muted = true;
    inside();
    muted = before;
  };

  const parameters = (list: SyntaxNode | undefined, scope: Scope) => {
    const names = new Set<string>();
    let value = false;
    for (const kid of list ? kidsOf(list) : []) {
      if (kid.name === ',') value = false;
      else if (kid.name === 'AssignOp') value = true;
      else if (kid.name === 'VariableName' && !value) names.add(text(kid));
      else visit(kid, scope);
    }
    return names;
  };

  const makeFunction = (params: Set<string>, body: SyntaxNode[], scope: Scope) => {
    if (muted) return;
    later.push(() => {
      const { own, shared } = ownNames(body);
      params.forEach((name) => own.add(name));
      const outside: Scope = {
        has: (name) => (!shared.has(name) && scope.inner(name)) || made.has(name),
        bind: () => {},
        drop: () => {},
        inner: (name) => scope.inner(name),
        branch: (inside) => (inside(), new Set()),
        settle: () => {},
        top: false,
      };
      const inside = fixedScope(own, outside, { bind: (name) => (shared.has(name) ? made.add(name) : own.add(name)) });
      body.forEach((node) => visit(node, inside));
    });
  };

  const comprehension = (node: SyntaxNode, scope: Scope) => {
    const kids = kidsOf(node);
    const own = new Set<string>();
    // `:=` in here belongs to whoever is outside.
    const inside = fixedScope(own, scope, { bind: scope.bind });
    const loops = fixedScope(own, scope);
    const start = kids.findIndex((kid) => kid.name === 'for' || kid.name === 'async');
    let part: 'target' | 'first' | 'rest' = 'rest';
    let seen = false;
    for (const kid of kids.slice(start)) {
      if (kid.name === 'for') part = 'target';
      else if (kid.name === 'in' && part === 'target') {
        part = seen ? 'rest' : 'first';
        seen = true;
      } else if (kid.name === 'if') part = 'rest';
      else if (part === 'target') target(kid, loops);
      else visit(kid, part === 'first' ? scope : inside);
    }
    kids.slice(0, start).forEach((kid) => visit(kid, inside));
  };

  const pattern = (node: SyntaxNode, scope: Scope) => {
    if (node.name === 'CapturePattern') {
      if (text(node) !== '_') scope.bind(text(node));
    } else if (node.name === 'AsPattern') {
      kidsOf(node).forEach((kid) => (kid.name === 'VariableName' ? scope.bind(text(kid)) : pattern(kid, scope)));
    } else if (node.name === 'KeywordPattern') kidsOf(node).slice(1).forEach((kid) => pattern(kid, scope));
    else if (node.name === 'VariableName') visit(node, scope);
    else kidsOf(node).forEach((kid) => pattern(kid, scope));
  };

  function visit(node: SyntaxNode, scope: Scope): void {
    const kids = kidsOf(node);
    const body = kids.filter((kid) => kid.name === 'Body');
    switch (node.name) {
      case 'VariableName':
        if (!muted && !scope.has(text(node))) need(node);
        return;

      case 'AssignStatement': {
        const ops = kids.filter((kid) => kid.name === 'AssignOp');
        const last = ops.at(-1);
        kids.filter((kid) => kid.name === 'TypeDef' || (last && kid.from > last.from)).forEach((kid) => visit(kid, scope));
        if (last) kids.filter((kid) => kid.from < last.from && kid.name !== 'TypeDef').forEach((kid) => target(kid, scope));
        // The parser gives up partway through `with a as (b, c):` and leaves the rest looking like this.
        else if (kids[0].name === 'TupleExpression') target(kids[0], scope);
        return;
      }
      case 'UpdateStatement':
        visit(kids[0], scope);
        kids.slice(1).forEach((kid) => visit(kid, scope));
        if (kids[0].name === 'VariableName') scope.bind(text(kids[0]));
        else change(kids[0], scope);
        return;
      case 'NamedExpression':
        kids.slice(1).forEach((kid) => visit(kid, scope));
        target(kids[0], scope);
        return;
      case 'DeleteStatement':
        kids.slice(1).forEach((kid) => {
          if (kid.name === 'VariableName') return scope.drop(text(kid));
          if (kid.name === 'MemberExpression') change(kid, scope);
          visit(kid, scope);
        });
        return;
      case 'CallExpression': {
        const [called] = kids;
        const method = called.name === 'MemberExpression' && called.lastChild?.name === 'PropertyName' ? text(called.lastChild) : '';
        const inPlace = kids.some((kid) => kid.name === 'ArgList' && /\binplace\s*=\s*True\b/.test(text(kid)));
        if (CHANGERS.has(method) || inPlace) change(called, scope);
        kids.forEach((kid) => visit(kid, scope));
        return;
      }
      case 'Decorator':
        kids.forEach((kid, i) => kids[i - 1]?.name !== '.' && visit(kid, scope));
        return;
      case 'ArgList':
        if (kids.some((kid) => kid.name === 'for')) return comprehension(node, scope);
        // The name in `key=value` belongs to whoever is being called. The one in `key := value` is ours.
        kids.forEach((kid) => {
          const op = kid.name === 'VariableName' && kid.nextSibling?.name === 'AssignOp' ? text(kid.nextSibling) : '';
          if (!op) visit(kid, scope);
          else if (op === ':=') scope.bind(text(kid));
        });
        return;

      case 'ImportStatement': {
        const [first] = kids;
        const from = first.name === 'from' ? kids.findIndex((kid) => kid.name === 'import') : 0;
        const parts: SyntaxNode[][] = [[]];
        kids.slice(from + 1).forEach((kid) => (kid.name === ',' ? parts.push([]) : parts.at(-1)!.push(kid)));
        for (const part of parts) {
          const names = part.filter((kid) => kid.name === 'VariableName');
          const as = part.some((kid) => kid.name === 'as');
          if (!names.length) continue;
          const name = text(as ? names.at(-1)! : names[0]);
          scope.bind(name);
          if (scope.top) imports.add(name);
        }
        return;
      }

      case 'FunctionDefinition': {
        const name = kids.find((kid) => kid.name === 'VariableName');
        const types = kids.find((kid) => kid.name === 'TypeParamList');
        const typed = fixedScope(new Set(types ? kidsOf(types).filter((kid) => kid.name === 'TypeParam').map((kid) => text(kid.firstChild!).replace(/^\*+/, '')) : []), scope);
        const params = parameters(kids.find((kid) => kid.name === 'ParamList'), typed);
        kids.filter((kid) => kid.name === 'TypeDef').forEach((kid) => visit(kid, typed));
        if (name) scope.bind(text(name));
        makeFunction(params, body, typed);
        return;
      }
      case 'LambdaExpression': {
        const list = kids.find((kid) => kid.name === 'ParamList');
        const colon = kids.findIndex((kid) => kid.name === ':');
        makeFunction(parameters(list, scope), kids.slice(colon + 1), scope);
        return;
      }
      case 'ClassDefinition': {
        const name = kids.find((kid) => kid.name === 'VariableName');
        kids.filter((kid) => kid.name === 'ArgList').forEach((kid) => visit(kid, scope));
        const inside = fixedScope(new Set(), scope, { hidden: true });
        body.forEach((kid) => visit(kid, inside));
        if (name) scope.bind(text(name));
        return;
      }
      case 'TypeDefinition': {
        const name = kids.find((kid) => kid.name === 'VariableName');
        if (name) scope.bind(text(name));
        return;
      }
      case 'ScopeStatement':
        return;

      case 'ForStatement': {
        const [forAt, inAt] = [kids.findIndex((kid) => kid.name === 'for'), kids.findIndex((kid) => kid.name === 'in')];
        kids.slice(inAt + 1).filter((kid) => kid.name !== 'Body').forEach((kid) => visit(kid, scope));
        scope.branch(() => {
          kids.slice(forAt + 1, inAt).forEach((kid) => target(kid, scope));
          visit(body[0], scope);
        });
        body.slice(1).forEach((kid) => scope.branch(() => visit(kid, scope)));
        return;
      }
      case 'WhileStatement':
        kids.forEach((kid) => (kid.name === 'Body' ? scope.branch(() => visit(kid, scope)) : visit(kid, scope)));
        return;
      case 'IfStatement': {
        const ends: Set<string>[] = [];
        kids.forEach((kid) => (kid.name === 'Body' ? ends.push(scope.branch(() => visit(kid, scope))) : visit(kid, scope)));
        if (kids.some((kid) => kid.name === 'else')) scope.settle(ends);
        return;
      }
      case 'TryStatement': {
        const ends: Set<string>[] = [];
        let block: SyntaxNode[] = [];
        const lastly: SyntaxNode[] = [];
        kids.forEach((kid) => {
          if (kid.name !== 'Body') return void (block.length || kid.name !== ',' ? block.push(kid) : 0);
          const [word, ...about] = block;
          block = [];
          if (word.name === 'finally') return void lastly.push(kid);
          if (word.name === 'else') return void scope.branch(() => visit(kid, scope));
          ends.push(
            scope.branch(() => {
              const as = about.findIndex((part) => part.name === 'as');
              about.slice(0, as < 0 ? about.length : as).forEach((part) => visit(part, scope));
              if (as >= 0) about.slice(as + 1).forEach((part) => scope.bind(text(part), true));
              visit(kid, scope);
            }),
          );
        });
        scope.settle(ends);
        lastly.forEach((kid) => visit(kid, scope));
        return;
      }
      case 'WithStatement':
        kids.forEach((kid, i) => (kids[i - 1]?.name === 'as' ? target(kid, scope) : visit(kid, scope)));
        return;
      case 'MatchClause':
        scope.branch(() => kids.forEach((kid) => (/Pattern$/.test(kid.name) ? pattern(kid, scope) : visit(kid, scope))));
        return;

      default:
        if (/ComprehensionExpression$/.test(node.name)) comprehension(node, scope);
        else kids.forEach((kid) => visit(kid, scope));
    }
  }

  visit(parser.parse(source).topNode, topScope());
  for (let next = later.shift(); next; next = later.shift()) next();
  return { reads, makes: [...made].filter((name) => !name.startsWith('_')), imports };
}

const seen = new Map<string, Python>();
/** The same source comes up on every keystroke in some other cell. */
export function python(source: string): Python {
  let known = seen.get(source);
  if (!known) {
    if (seen.size > 500) seen.clear();
    seen.set(source, (known = readPython(source)));
  }
  return known;
}

/** Changes the name of something from above, only where the cell means that one. */
export function renameReads(source: string, from: string, to: string) {
  const spots = [...(python(source).reads.get(from) ?? [])].sort((a, b) => b - a);
  return spots.reduce((text, at) => text.slice(0, at) + to + text.slice(at + from.length), source);
}
