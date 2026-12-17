"""Report literal local JS dependencies, including URL workers. No file writes."""
from pathlib import Path
import re
desk=Path(__file__).resolve().parent
src=(desk/'../v73/src').resolve()
assert src.is_dir(), 'Set up the frozen sibling per README'
roots={'76':desk/'batch76.js','77':desk/'printed77.js','78':desk/'regions78.js',
       'legacy':src/'main.js','quick':src/'scanner-quick-view-d9jk2.js'}
def reachable(root):
    seen=set()
    todo=[root]
    while todo:
        path=todo.pop()
        if path in seen:continue
        seen.add(path)
        for name in re.findall(r"""(?:\bfrom\s*|\bimport\s*\(?\s*|new URL\(\s*)['"](\.[^'"]+\.js)['"]""",path.read_text()):
            child=(path.parent/name).resolve()
            if child.is_file():todo.append(child)
    return seen
paths={k:reachable(v) for k,v in roots.items()}
print('module,roots,exports')
for p in sorted([*src.rglob('*.js'),*desk.glob('*.js')]):
    if 'node_modules' in p.parts:continue
    names=re.findall(r'export\s+(?:async\s+)?(?:function|class|const|let|var)\s+(\w+)',p.read_text())
    label='src/'+str(p.relative_to(src)) if src in p.parents else 'desk/'+p.name
    print(label,' '.join(k for k,v in paths.items() if p in v) or '-', ' '.join(names),sep=',')
