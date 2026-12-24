"""The same rules as src/engine/python.ts, written again on top of Python's own parser, to check it against."""

import ast
import json
import pathlib
import re
import sys
import warnings

CHANGERS = set(
    "append extend insert remove pop clear sort reverse update setdefault popitem add discard appendleft popleft extendleft".split()
)
FUNCTIONS = (ast.FunctionDef, ast.AsyncFunctionDef, ast.Lambda)
COMPREHENSIONS = (ast.ListComp, ast.SetComp, ast.DictComp, ast.GeneratorExp)


def root(node):
    while isinstance(node, (ast.Attribute, ast.Subscript)):
        node = node.value
    return node.id if isinstance(node, ast.Name) else None


class Cell:
    def __init__(self):
        self.reads, self.made, self.sure, self.later = set(), set(), set(), []

    def bind(self, name, brief=False):
        self.sure.add(name)
        if not brief:
            self.made.add(name)

    def change(self, node, known):
        name = root(node)
        if known is None and name and name not in self.sure:
            self.made.add(name)

    # `known` is None at the top level. Anywhere else it's a list of the scopes around, innermost first.
    def visit(self, node, known):
        method = getattr(self, "do_" + type(node).__name__, None)
        if method:
            return method(node, known)
        for child in ast.iter_child_nodes(node):
            self.visit(child, known)

    def body(self, nodes, known):
        for node in nodes:
            self.visit(node, known)

    def branch(self, inside, known):
        if known is not None:
            inside()
            return set()
        before = set(self.sure)
        inside()
        after, self.sure = self.sure, before
        return after

    def has(self, name, known):
        return name in self.sure if known is None else any(name in scope["own"] for scope in known) or (not any("late" in s for s in known) and name in self.sure) or (any("late" in s for s in known) and name in self.made)

    def do_Name(self, node, known):
        if isinstance(node.ctx, ast.Load):
            if not self.has(node.id, known):
                self.reads.add(node.id)
        elif isinstance(node.ctx, ast.Store):
            self.store(node.id, known)

    def store(self, name, known, brief=False):
        if known is None:
            self.bind(name, brief)
        else:
            for scope in known:
                if scope.get("through"):
                    continue
                if name in scope.get("shared", ()):
                    self.made.add(name)
                else:
                    scope["own"].add(name)
                return
            self.bind(name)

    def part(self, node, known):
        if isinstance(node.ctx, (ast.Store, ast.Del)):
            self.change(node, known)
        for child in ast.iter_child_nodes(node):
            if isinstance(child, ast.expr):
                self.visit(child, known)

    do_Attribute = do_Subscript = part

    def do_Assign(self, node, known):
        self.visit(node.value, known)
        self.body(node.targets, known)

    def do_AnnAssign(self, node, known):
        self.visit(node.annotation, known)
        if node.value:
            self.visit(node.value, known)
            self.visit(node.target, known)

    def do_Delete(self, node, known):
        for target in node.targets:
            if isinstance(target, ast.Name) and known is None:
                self.sure.discard(target.id)
                self.made.discard(target.id)
        self.body([t for t in node.targets if not isinstance(t, ast.Name)], known)

    def do_AugAssign(self, node, known):
        if isinstance(node.target, ast.Name):
            if not self.has(node.target.id, known):
                self.reads.add(node.target.id)
            self.visit(node.value, known)
            self.store(node.target.id, known)
        else:
            self.visit(node.value, known)
            self.visit(node.target, known)

    def do_NamedExpr(self, node, known):
        self.visit(node.value, known)
        self.visit(node.target, known)

    def do_Call(self, node, known):
        in_place = any(
            k.arg == "inplace" and isinstance(k.value, ast.Constant) and k.value.value is True for k in node.keywords
        )
        if in_place or (isinstance(node.func, ast.Attribute) and node.func.attr in CHANGERS):
            self.change(node.func, known)
        for child in ast.iter_child_nodes(node):
            self.visit(child, known)

    def do_Import(self, node, known):
        for alias in node.names:
            if alias.name != "*":
                self.store(alias.asname or alias.name.split(".")[0], known)

    do_ImportFrom = do_Import

    def function(self, node, known, body):
        args = node.args
        for value in [*args.defaults, *[d for d in args.kw_defaults if d]]:
            self.visit(value, known)
        every = [*args.posonlyargs, *args.args, *args.kwonlyargs, *[a for a in (args.vararg, args.kwarg) if a]]
        params = {arg.arg for arg in every}

        def run():
            own, shared = own_names(body)
            around = [scope for scope in (known or []) if not scope.get("hidden")]
            inside = {"own": (own | params) - shared, "shared": shared, "late": True}
            self.body(body, [inside, *[s for s in around]] if not shared else [inside, *[{**s, "own": s["own"] - shared} for s in around]])

        self.later.append(run)
        return every

    def do_FunctionDef(self, node, known):
        types = {t.name for t in getattr(node, "type_params", [])}
        typed = [{"own": types, "through": True}, *(known or [])] if types and known is not None else known
        self.body(node.decorator_list, known)
        if types and known is None:
            return self.typed_function(node, types)
        for arg in self.function(node, typed, node.body):
            if arg.annotation:
                self.visit(arg.annotation, typed)
        if node.returns:
            self.visit(node.returns, typed)
        self.store(node.name, known)

    do_AsyncFunctionDef = do_FunctionDef

    def typed_function(self, node, types):
        raise NotImplementedError

    def do_Lambda(self, node, known):
        self.function(node, known, [node.body])

    def do_ClassDef(self, node, known):
        self.body(node.decorator_list, known)
        self.body([*node.bases, *[k.value for k in node.keywords]], known)
        self.body(node.body, [{"own": set(), "hidden": True}, *(known or [])])
        self.store(node.name, known)

    def comprehension(self, node, known):
        own = set()
        inside = [{"own": own, "through": True}, *(known or [])]
        for i, loop in enumerate(node.generators):
            self.visit(loop.iter, known if i == 0 else inside)
            self.visit(loop.target, [{"own": own}, *(known or [])])
            self.body(loop.ifs, inside)
        self.body([node.key, node.value] if isinstance(node, ast.DictComp) else [node.elt], inside)

    do_ListComp = do_SetComp = do_DictComp = do_GeneratorExp = comprehension

    def do_For(self, node, known):
        self.visit(node.iter, known)

        def inside():
            self.visit(node.target, known)
            self.body(node.body, known)

        self.branch(inside, known)
        self.branch(lambda: self.body(node.orelse, known), known)

    do_AsyncFor = do_For

    def do_While(self, node, known):
        self.visit(node.test, known)
        self.branch(lambda: self.body(node.body, known), known)
        self.branch(lambda: self.body(node.orelse, known), known)

    def do_If(self, node, known):
        ends = []
        while True:
            self.visit(node.test, known)
            ends.append(self.branch(lambda: self.body(node.body, known), known))
            if len(node.orelse) == 1 and isinstance(node.orelse[0], ast.If) and node.orelse[0].col_offset == node.col_offset:
                node = node.orelse[0]
                continue
            break
        if node.orelse:
            ends.append(self.branch(lambda: self.body(node.orelse, known), known))
            if known is None:
                self.sure |= set.intersection(*ends)

    def do_Try(self, node, known):
        ends = [self.branch(lambda: self.body(node.body, known), known)]
        for handler in node.handlers:

            def inside():
                if handler.type:
                    self.visit(handler.type, known)
                if handler.name:
                    self.store(handler.name, known, True)
                self.body(handler.body, known)

            ends.append(self.branch(inside, known))
        self.branch(lambda: self.body(node.orelse, known), known)
        if known is None:
            self.sure |= set.intersection(*ends)
        self.body(node.finalbody, known)

    do_TryStar = do_Try

    def do_With(self, node, known):
        for item in node.items:
            self.visit(item.context_expr, known)
            if item.optional_vars:
                self.visit(item.optional_vars, known)
        self.body(node.body, known)

    do_AsyncWith = do_With

    def do_match_case(self, node, known):
        def inside():
            self.visit(node.pattern, known)
            if node.guard:
                self.visit(node.guard, known)
            self.body(node.body, known)

        self.branch(inside, known)

    def do_MatchAs(self, node, known):
        if node.pattern:
            self.visit(node.pattern, known)
        if node.name:
            self.store(node.name, known)

    def do_MatchStar(self, node, known):
        if node.name:
            self.store(node.name, known)

    def do_MatchMapping(self, node, known):
        self.body([*node.keys, *node.patterns], known)
        if node.rest:
            self.store(node.rest, known)

    def do_TypeAlias(self, node, known):
        self.store(node.name.id, known)


def own_names(nodes):
    """Every name a function sets, not counting the functions and classes inside it."""
    own, shared = set(), set()

    def look(node, inner):
        if isinstance(node, ast.Name) and isinstance(node.ctx, ast.Store) and not inner:
            own.add(node.id)
        elif isinstance(node, (ast.Global, ast.Nonlocal)):
            shared.update(node.names)
        elif isinstance(node, (ast.Import, ast.ImportFrom)):
            own.update(a.asname or a.name.split(".")[0] for a in node.names if a.name != "*")
        elif isinstance(node, ast.ExceptHandler) and node.name:
            own.add(node.name)
        elif isinstance(node, (ast.MatchAs, ast.MatchStar)) and node.name:
            own.add(node.name)
        elif isinstance(node, ast.MatchMapping) and node.rest:
            own.add(node.rest)
        elif isinstance(node, ast.NamedExpr):
            own.add(node.target.id)
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            own.add(node.name)
            return
        if isinstance(node, ast.Lambda):
            return
        if isinstance(node, COMPREHENSIONS):
            for loop in node.generators:
                look(loop.target, True)
                look(loop.iter, False)
                for test in loop.ifs:
                    look(test, False)
            for part in [node.key, node.value] if isinstance(node, ast.DictComp) else [node.elt]:
                look(part, False)
            return
        for child in ast.iter_child_nodes(node):
            look(child, inner)

    for node in nodes:
        look(node, False)
    return own - shared, shared


def names(source):
    cell = Cell()
    cell.body(ast.parse(source).body, None)
    while cell.later:
        cell.later.pop(0)()
    return {"reads": sorted(cell.reads), "makes": sorted(n for n in cell.made if not n.startswith("_"))}


def library(size=5):
    """The standard library's own files, and also a few statements at a time, which is closer to what a cell looks like."""
    lib = pathlib.Path(ast.__file__).parent
    packages = ("asyncio", "collections", "concurrent/futures", "email", "http", "importlib", "json", "logging", "unittest", "urllib", "xml/etree")
    for path in sorted([*lib.glob("*.py"), *[file for name in packages for file in (lib / name).glob("*.py")]]):
        source = path.read_text()
        # Lazy imports are newer than Pyodide, and our parser takes the t in t"..." for a name.
        if "\nlazy " in source or re.search(r"""\bt["']""", source):
            continue
        lines = source.splitlines(keepends=True)
        yield source
        starts = [min([s.lineno, *[d.lineno for d in getattr(s, "decorator_list", [])]]) - 1 for s in ast.parse(source).body]
        for i in range(0, len(starts), size):
            yield "".join(lines[starts[i] : (starts[i + size] if i + size < len(starts) else len(lines))])


if __name__ == "__main__":
    warnings.simplefilter("ignore")
    out = []
    for source in library():
        try:
            out.append({"source": source, **names(source)})
        except (NotImplementedError, SyntaxError):
            pass
    json.dump(out, sys.stdout)
