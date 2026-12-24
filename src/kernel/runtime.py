"""
The Python side of a notebook.

Every cell runs in a namespace of its own, holding just the names it asks for from above, and copies of
those. So a cell can't quietly change something another cell made, and running it twice does the same
thing twice. If it does change one of its copies, like with `rows.append(...)`, the changed one is what
the cells below it get.
"""

import ast
import base64
import builtins
import copy
import dataclasses
import datetime
import decimal
import hashlib
import importlib.util
import io
import json
import math
import os
import pathlib
import pickle
import pprint
import random
import sys
import types

from pyodide.code import CodeRunner, find_imports

made = {}  # What each cell left behind: cell -> name -> the real object.

MOST = 1_000_000  # Characters of JSON a value can be before it's too big for a prompt.
ROWS = 200

# Charts, in the same colors as everything around them.
STYLE = """
backend: agg
figure.facecolor: faf5e9
savefig.facecolor: faf5e9
axes.facecolor: faf5e9
figure.dpi: 110
figure.figsize: 7, 4
font.size: 11
text.color: 1f1c22
axes.labelcolor: 1f1c22
axes.edgecolor: 1f1c22
xtick.color: 1f1c22
ytick.color: 1f1c22
axes.linewidth: 1.6
axes.spines.top: False
axes.spines.right: False
axes.titleweight: bold
axes.titlelocation: left
axes.prop_cycle: cycler("color", ["286e75", "b3322b", "df7a3e", "5a4a86", "1f1c22", "9cc6dc"])
lines.linewidth: 2.6
lines.markersize: 7
patch.edgecolor: faf5e9
legend.frameon: False
"""
pathlib.Path("/tmp/matplotlibrc").write_text(STYLE)
os.environ["MATPLOTLIBRC"] = "/tmp/matplotlibrc"


def no_input(*_):
    raise RuntimeError("input() doesn’t work in here, there’s nobody to answer it.")


builtins.input = no_input


# Values, as plain data


def is_frame(value):
    return type(value).__name__ == "DataFrame" and hasattr(value, "to_csv")


def plain(value):
    """The value as JSON would have it. Raises TypeError for things that aren't data."""
    if value is None or isinstance(value, (bool, int, str)):
        return value
    if isinstance(value, float):
        return value if math.isfinite(value) else None
    if isinstance(value, dict):
        return {key if isinstance(key, str) else str(plain(key)): plain(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [plain(item) for item in value]
    if isinstance(value, (set, frozenset)):
        return sorted((plain(item) for item in value), key=repr)
    if isinstance(value, (datetime.date, datetime.time)):
        return value.isoformat()
    if isinstance(value, decimal.Decimal):
        return float(value)
    if dataclasses.is_dataclass(value) and not isinstance(value, type):
        return plain(dataclasses.asdict(value))
    if is_frame(value):
        return plain(value.to_dict("records"))
    if hasattr(value, "tolist") and not isinstance(value, type):  # numpy, and a pandas Series
        return plain(value.tolist())
    raise TypeError(type(value).__name__)


def describe(value):
    about = {"type": type(value).__name__}
    if isinstance(value, types.ModuleType):  # The same module, however much the cell that imported it changes.
        return {**about, "digest": "module " + value.__name__}
    try:
        text = json.dumps(plain(value), ensure_ascii=False)
    except (TypeError, ValueError, RecursionError):
        return about
    about["digest"] = hashlib.md5((about["type"] + text).encode()).hexdigest()
    if len(text) > MOST:
        return {**about, "type": "too big"}
    about["json"] = json.loads(text)
    if is_frame(value):
        about["text"] = value.to_csv(index=False).strip()
    return about


def own(value, memo):
    """A copy that's safe to change, for anything that can be copied."""
    if isinstance(value, (types.ModuleType, types.FunctionType, type)):
        return value
    try:
        return copy.deepcopy(value, memo)
    except Exception:
        return value


def same(before, after):
    if before is after:
        return True
    try:
        if is_frame(before) and is_frame(after):
            return before.columns.equals(after.columns) and before.equals(after)
        return pickle.dumps(before) == pickle.dumps(after)
    except Exception:
        return True


# What a cell shows


def cell_text(value):
    try:
        value = plain(value)
    except TypeError:
        return str(value)
    return value if not isinstance(value, (dict, list)) else json.dumps(value, ensure_ascii=False)


def table(columns, rows, total):
    return {"columns": [str(c) for c in columns], "rows": [[cell_text(v) for v in row] for row in rows], "total": total}


def shown(value):
    """How to show a value, as something the page knows how to draw."""
    if is_frame(value):
        named = value.reset_index() if value.index.names != [None] else value
        return {"kind": "table", "table": table(named.columns, named.head(ROWS).itertuples(index=False), len(named))}
    if type(value).__name__ == "Series" and hasattr(value, "to_frame"):
        return shown(value.to_frame().reset_index())
    if isinstance(value, list) and value and all(isinstance(row, dict) and row for row in value):
        columns = list(dict.fromkeys(key for row in value for key in row))
        if len(columns) <= 12:
            return {"kind": "table", "table": table(columns, [[row.get(c) for c in columns] for row in value[:ROWS]], len(value))}
    if type(value).__name__ == "Figure" and hasattr(value, "savefig"):
        return figure(value)
    for method, kind in (("_repr_png_", "image/png"), ("_repr_svg_", "image/svg+xml"), ("_repr_markdown_", None)):
        if hasattr(value, method) and not isinstance(value, type):
            data = getattr(value, method)()
            if data and kind is None:
                return {"kind": "markdown", "text": data}
            if data:
                raw = data.encode() if isinstance(data, str) else data
                return {"kind": "image", "type": kind, "data": base64.b64encode(raw).decode()}
    text = value if isinstance(value, str) else pprint.pformat(value, width=88, sort_dicts=False, compact=True)
    return {"kind": "value", "text": text[:50_000]}


def figure(fig):
    file = io.BytesIO()
    fig.savefig(file, format="png", dpi=160, bbox_inches="tight")
    return {"kind": "image", "type": "image/png", "data": base64.b64encode(file.getvalue()).decode()}


def figures():
    """Any charts left open, which is how matplotlib leaves them when nobody calls show()."""
    pyplot = sys.modules.get("matplotlib.pyplot")
    if not pyplot:
        return []
    drawn = [figure(pyplot.figure(number)) for number in pyplot.get_fignums()]
    pyplot.close("all")
    return drawn


class Printer(io.TextIOBase):
    """Passes on what a cell prints in lines instead of a letter at a time."""

    def __init__(self, emit):
        self.emit, self.waiting = emit, ""

    def writable(self):
        return True

    def write(self, text):
        self.waiting += text
        if "\n" in text or len(self.waiting) > 2000:
            self.flush()
        return len(text)

    def flush(self):
        if self.waiting:
            self.emit(json.dumps({"kind": "print", "text": self.waiting}))
            self.waiting = ""


def problem(error, cell):
    """The error, and the line of this cell it came from."""
    if isinstance(error, SyntaxError) and error.filename == cell:
        return {"kind": "error", "name": type(error).__name__, "message": error.msg, "line": error.lineno}
    line, trace = None, error.__traceback__
    while trace:
        if trace.tb_frame.f_code.co_filename == cell:
            line = trace.tb_lineno
        trace = trace.tb_next
    message = str(error)
    return {"kind": "error", "name": type(error).__name__, "message": message[:4000], "line": line}


# Running


def missing(source, names):
    """Packages a cell imports that aren't here yet, to be fetched before it runs."""
    try:
        wanted = {name.split(".")[0]: None for name in find_imports(source)}
    except SyntaxError:
        return []
    return [name for name in wanted if name not in names and not name.startswith("_") and importlib.util.find_spec(name) is None]


def gather(inputs):
    given, memo = {}, {}
    for name, cell, data in json.loads(inputs):
        given[name] = data if cell is None else made[cell][name]
    return given, {name: own(value, memo) for name, value in given.items()}


styled = False


def style():
    """Matplotlib only looks for fonts once, so it gets ours before anything's drawn."""
    global styled
    font = pathlib.Path("/tmp/chart.ttf")
    if not styled and font.exists() and importlib.util.find_spec("matplotlib"):
        import matplotlib.font_manager

        matplotlib.font_manager.fontManager.addfont(str(font))
        matplotlib.rcParams["font.family"] = ["Recursive", "DejaVu Sans"]
        styled = True


def seed(text):
    """The same cell on the same values gets the same random numbers."""
    random.seed(text)
    if importlib.util.find_spec("numpy"):
        import numpy

        numpy.random.seed(int(hashlib.md5(text.encode()).hexdigest()[:8], 16))


async def run(cell, fingerprint, source, inputs, emit):
    given, copies = gather(inputs)
    show = lambda output: emit(json.dumps(output, ensure_ascii=False))
    printer = Printer(emit)

    def display(*values):
        printer.flush()
        for value in values:
            show(shown(value))

    scope = {"__name__": "__main__", "__builtins__": builtins, "display": display, **copies}
    before = sys.stdout, sys.stderr
    sys.stdout = sys.stderr = printer
    made.pop(cell, None)
    try:
        seed(fingerprint)
        if "matplotlib" in source or "seaborn" in source or ".plot" in source:
            style()
        value = await CodeRunner(source, filename=cell).compile().run_async(scope)
        printer.flush()
        drawn = figures()
        # plt.plot(...) at the end of a cell also returns what it drew, and nobody wants to read that.
        if value is not None and not (drawn and "matplotlib" in repr(type(value) if not isinstance(value, (list, tuple)) else [type(v) for v in value])):
            show(shown(value))
        for output in drawn:
            show(output)
    except BaseException as error:
        printer.flush()
        show(problem(error, cell))
        figures()
        return json.dumps({"failed": True, "makes": {}, "touched": []})
    finally:
        sys.stdout, sys.stderr = before

    touched = [name for name, value in copies.items() if scope.get(name) is value and not same(given[name], value)]
    kept = {
        name: value
        for name, value in scope.items()
        if not name.startswith("_") and value is not display and (name not in copies or value is not copies[name] or name in touched)
    }
    made[cell] = kept
    return json.dumps({"failed": False, "makes": {name: describe(value) for name, value in kept.items()}, "touched": touched}, ensure_ascii=False)


class Fields(dict):
    """An answer you can also ask with a dot, the way prompts do."""

    def __getattr__(self, name):
        try:
            return self[name]
        except KeyError:
            raise AttributeError(f"it has no {name}, only {', '.join(self)}") from None


def dotted(value):
    if isinstance(value, dict):
        return Fields({key: dotted(item) for key, item in value.items()})
    return [dotted(item) for item in value] if isinstance(value, list) else value


def check(source, inputs, rows, item):
    """Scores answers with one line of Python. 1 is right, 0 is wrong, and a number counts as itself."""
    _, scope = gather(inputs)
    scope["__builtins__"] = builtins
    scores = []
    try:
        code = compile(source.strip(), "check", "eval")
    except SyntaxError as error:
        return json.dumps({"problem": f"That isn’t one line of Python: {error.msg}."}, ensure_ascii=False)
    for answer, about in json.loads(rows):
        try:
            value = eval(code, {**scope, "answer": dotted(answer), **({item: dotted(about)} if item else {})})
            scores.append(float(value) if isinstance(value, (bool, int, float)) else float(bool(value)))
        except Exception as error:
            return json.dumps({"problem": f"{type(error).__name__}: {error}"}, ensure_ascii=False)
    return json.dumps({"scores": scores})


def forget():
    made.clear()
