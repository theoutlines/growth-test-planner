"""The Outlines design-system check, one script for every project (owner, 2026-12-09: “the design system
covers every case; reuse what exists; new things go into the system after my check; checks always and full”).

Source of truth: theoutlines/design-system tools/ds_check.py. Projects keep a copy in tools/ds/ with
  - config.json: which files to read, exemptions (with reasons), the app capture selectors, cases pending the
    owner's check (exact selector + the findings they cover), skipped variables;
  - map.json: every class the project styles -> the design-system part it is;
  - tokens.json: the system's colours, shadows and type scale (written by `ds_check.py --export-tokens`),
    used when the design-system repo isn't next to the project (public repos, CI).
Run `python3 tools/ds/ds_check.py` from the project root; exit 1 on any problem.

Fails on: colours that are not token values (also named, hsl, in variables, shadow colours outside shadows),
font sizes off the type scale, weights other than 400/500, lengths off the 4px grid (1 and 2px lines and full
round radii aside), em/rem lengths, lines other than 1, 2 or 4px, shadows that are not tokens or rings, and any
class not mapped to a design-system part.
"""
import glob, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.getcwd()
NAMED = set('''aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen'''.split())   # the 148 CSS named colours
WEIGHTS = {'400', '500'}

def load_system(ds):
    t = json.load(open(os.path.join(ds, 'tokens.json')))
    colors = {norm(x['value']) for x in t['color']['tokens'] if isinstance(x.get('value'), str) and (x['value'].startswith('#') or x['value'].startswith('rgb'))}
    shadows = {re.sub(r'\s+', '', x['value']).lower() for x in t['shadow']['tokens']}
    shadow_colors = set()
    for x in t['shadow']['tokens']:
        shadow_colors |= {norm(c) for c in re.findall(r'rgba?\([^)]*\)', x['value'])}
    sizes = set()
    def walk(o):
        if isinstance(o, dict):
            for k, v in o.items():
                if k == 'fontSize' and str(v).endswith('px'): sizes.add(float(v[:-2]))
                walk(v)
        elif isinstance(o, list):
            for v in o: walk(v)
    walk(t['type'])
    for st in (x for g in t['type']['groups'] for x in g['styles']):
        for a in re.findall(r'mobile (\d+)/', st.get('usage', '')): sizes.add(float(a))
    rl = re.search(r'Type sizes ([\d/]+)', open(os.path.join(ds, 'DESIGN_RULES.md')).read())
    if rl: sizes |= {float(x) for x in rl.group(1).split('/')}
    return {'colors': sorted(colors), 'shadows': sorted(shadows), 'shadow_colors': sorted(shadow_colors), 'type_scale': sorted(sizes)}

def system():
    ds = os.environ.get('DESIGN_SYSTEM') or next((p for p in (os.path.join(os.path.dirname(ROOT), 'design-system', 'system'),) if os.path.exists(os.path.join(p, 'tokens.json'))), None)
    if ds:
        return load_system(ds), 'design-system ' + ds
    return json.load(open(os.path.join(HERE, 'tokens.json'))), 'tools/ds/tokens.json (exported copy)'

SYS, SOURCE = None, None
CFG = json.load(open(os.path.join(HERE, 'config.json'))) if os.path.exists(os.path.join(HERE, 'config.json')) else {}
EXEMPT = CFG.get('exempt', {})
CAPTURE = set(CFG.get('capture', []))
PENDING = {k: tuple(v) for k, v in CFG.get('pending', {}).items()}
SKIP_VARS = set(CFG.get('skip_vars', ['--sans', '--mono']))
ALLOW_EM = set(CFG.get('allow_em', []))   # only the system's VersionLetter is sized in em (owner, 2026-12-10)

def norm(c):
    c = c.strip().lower().replace(' ', '')
    m = re.match(r'#([0-9a-f]{3})$', c)
    if m:
        c = '#' + ''.join(x * 2 for x in m.group(1))
    m = re.match(r'rgba?\((\d+),(\d+),(\d+)(?:,([\d.]+))?\)', c)
    if m:
        a = float(m.group(4)) if m.group(4) is not None else 1.0
        if a == 1.0:
            return '#%02x%02x%02x' % tuple(int(x) for x in m.groups()[:3])
        return 'rgba(%s,%s,%s,%g)' % (m.group(1), m.group(2), m.group(3), a)
    return c


def rules(css):
    css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
    out = []
    def walk(s, media=''):
        i = 0
        while i < len(s):
            j = s.find('{', i)
            if j < 0:
                break
            sel = s[i:j].strip()
            depth, k = 1, j + 1
            while k < len(s) and depth:
                depth += {'{': 1, '}': -1}.get(s[k], 0); k += 1
            body = s[j + 1:k - 1]
            if sel.startswith('@media') or sel.startswith('@supports'):
                walk(body, sel)
            elif not sel.startswith('@keyframes'):
                out.append((sel, body))
            i = k
    walk(css)
    return out

def match(sel, prefix):
    return any(re.match(re.escape(prefix) + r'(?![\w-])', part.strip()) for part in sel.split(','))

def check_decls(where, sel, body, colors, shadows, shadow_colors=frozenset()):
    TYPE_SCALE = set(SYS['type_scale'])
    bad = []
    if any(match(sel, p) for p in EXEMPT):
        return bad
    decls = [d.split(':', 1) for d in body.split(';') if ':' in d]
    d = {k.strip(): v.strip() for k, v in decls}
    h = d.get('height', '')
    for k, v in decls:
        k = k.strip(); v = v.strip().replace('!important', '').strip()
        # custom properties are checked like any other value: a token hidden in a variable is still a token
        if k.startswith('--') and k in SKIP_VARS:
            continue
        if k.startswith('--'):
            vv = re.sub(r'\s+', '', v).lower()
            if vv in shadows or re.sub(r'rgba?\([^)]*\)', lambda m: norm(m.group(0)), vv) in {re.sub(r'rgba?\([^)]*\)', lambda m: norm(m.group(0)), x) for x in shadows}:
                continue   # a variable holding a token shadow
            if 'shadow' in k:
                k = 'box-shadow'   # a shadow variable is checked as a shadow
            elif 'blur' in k:
                continue   # a blur radius feeds filter(), not layout
        from urllib.parse import unquote
        v = re.sub(r'url\(([^)]*)\)', lambda m: unquote(m.group(1)) if 'svg' in m.group(1) else '', v)
        rgbs = {re.sub(r',[\d.]+\)$', ')', re.sub(r'^rgba', 'rgb', c)) for c in colors if c.startswith('rgba')} | {'rgb(%d,%d,%d)' % tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) for c in colors if c.startswith('#')}
        if k not in ('font', 'font-family', 'content', 'transition', 'animation', 'animation-name', 'grid-template-areas', 'grid-area', 'will-change', 'transition-property'):
            plain = re.sub(r'var\([^)]*\)|"[^"]*"|' + r"'[^']*'", '', v)
            for w in re.findall(r'(?<![\w#.-])([a-zA-Z]+)(?![\w(-])', plain):
                if w.lower() in NAMED:
                    bad.append(f'{where} {sel} {{{k}}}: named colour {w}; use a token value')
            if 'hsl' in plain or 'oklch' in plain or 'lab(' in plain:
                bad.append(f'{where} {sel} {{{k}}}: {v}: only token hex or rgba values')
        if k not in ('letter-spacing',) and not any(match(sel, a) for a in ALLOW_EM) and re.search(r'(?<![\w.])[\d.]+r?em\b', v):
            bad.append(f'{where} {sel} {{{k}: {v}}}: em/rem lengths are not in the system; use px on the 4px grid')
        for c in re.findall(r'#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)', v):
            n = norm(c)
            if k == 'box-shadow' and n in shadow_colors:
                continue
            if 'gradient' in v and n.startswith('rgba'):
                if re.sub(r',[\d.]+\)$', ')', n.replace('rgba', 'rgb')) in rgbs:
                    continue   # a fade of a token colour inside a gradient
            if n not in colors:
                bad.append(f'{where} {sel} {{{k}}}: colour {c} is not a design-system token')
        if k == 'font-weight' and v not in WEIGHTS:
            bad.append(f'{where} {sel}: font-weight {v} (the system uses 400 and 500)')
        if k == 'font':
            for w in re.findall(r'\b([1-9]00)\b', v):
                if w not in WEIGHTS:
                    bad.append(f'{where} {sel}: font weight {w} (the system uses 400 and 500)')
            for fs in re.findall(r'(\d+)px', v)[:1]:
                if int(fs) not in TYPE_SCALE:
                    bad.append(f'{where} {sel}: font size {fs}px is off the type scale')
        if k == 'font-size':
            for n in re.findall(r'([\d.]+)px', v):
                if float(n) not in TYPE_SCALE:
                    bad.append(f'{where} {sel}: font size {n}px is off the type scale')
            continue
        if k == 'box-shadow':
            vv = re.sub(r'\s+', '', v).lower()
            vv = re.sub(r'rgba?\([^)]*\)', lambda m: norm(m.group(0)), vv)
            if vv in {re.sub(r'rgba?\([^)]*\)', lambda m: norm(m.group(0)), x) for x in shadows} or vv == 'none':
                continue
            for part in re.split(r',(?![^()]*\))', v):
                part = part.replace('inset', '').strip()
                nums = re.findall(r'(-?[\d.]+)(?:px)?(?=\s|$)', part) if part[:1] in '0-123456789' else re.findall(r'(-?[\d.]+)px', part)
                if len(nums) >= 4 and all(float(x) == 0 for x in nums[:3]):   # a ring: 0 0 0 Npx
                    if float(nums[3]) not in (1, 2, 4):
                        bad.append(f'{where} {sel}: ring {nums[3]}px (lines are 1, 2 or 4px)')
                elif nums:
                    bad.append(f'{where} {sel}: box-shadow {part.strip()} is not a token shadow')
            continue
        if k in ('transform', 'letter-spacing', 'transition', 'animation', 'filter', 'backdrop-filter', 'grid-template-columns', 'content', 'clip-path') or k.startswith('scroll-') and 'padding' not in k:
            continue
        for n in re.findall(r'(-?[\d.]+)px', v):
            x = abs(float(n))
            if x == 0 or x % 4 == 0:
                continue
            if x in (394, 852) and any(match(sel, c) for c in CAPTURE):
                continue
            if x in (1, 2) and (k.startswith('border') or k.startswith('outline') or k in ('gap', 'height', 'width', 'top', 'bottom', 'left', 'right', 'margin-top', 'vertical-align', 'outline-offset', 'stroke-width')):
                continue
            if k == 'border-radius' and h.endswith('px') and float(h[:-2]) == 2 * x:
                continue   # full round
            if k.startswith('margin') and float(n) in (-1, -0.5):
                continue   # centring a 1px or 2px line on its position, as the planner does
            # centring a mark on a point: minus half its size, the size on the grid (a 4px handle −2, a 12px ring −6, a 16px dot −8)
            if (2 * x) % 4 == 0 and (k in ('margin-left', 'margin-top') and float(n) < 0
                                     or k == 'margin' and re.fullmatch(r'0\s+-[\d.]+px', v)
                                     or k in ('left', 'top', 'right', 'bottom') and re.search(r'-\s*' + re.escape(n) + r'px', v)):
                continue
            bad.append(f'{where} {sel} {{{k}: {v}}}: {n}px is off the 4px grid')
    return bad

def split_pending(where, sel, found, bad, warn):
    exact = [p for p in PENDING if sel.strip() == p]
    for f in found:
        if exact and any(x in f for x in PENDING[exact[0]][1]):
            warn.append(f'{where} {sel}: waiting for the owner’s check: {PENDING[exact[0]][0]}  [{f.split(": ", 1)[-1]}]')
        else:
            bad.append(f)

def files(key):
    out = []
    for g in CFG.get(key, []):
        out += sorted(glob.glob(os.path.join(ROOT, g), recursive=True))
    skip = [os.path.join(ROOT, g) for g in CFG.get('skip', [])]
    return [f for f in dict.fromkeys(out) if not any(glob.fnmatch.fnmatch(f, s) for s in skip)]

def rel(f):
    return os.path.relpath(f, ROOT)

def run():
    global SYS, SOURCE
    if SYS is None:
        SYS, SOURCE = system()
    colors, shadows, shadow_colors = set(SYS['colors']), set(SYS['shadows']), set(SYS['shadow_colors'])
    bad, warn = [], []
    sheets = [(rel(f), open(f).read()) for f in files('css')]
    for f in files('html'):
        t = open(f).read()
        sheets += [(rel(f), css.replace('{{CSS}}', '')) for css in re.findall(r'<style[^>]*>(.*?)</style>', t, re.S)]
        for m in re.finditer(r'style="([^"]*)"', t):
            split_pending('', f'{rel(f)} [style]', check_decls(rel(f), '[style]', m.group(1), colors, shadows, shadow_colors), bad, warn)
    for where, css in sheets:
        for sel, body in rules(css):
            split_pending(where, sel, check_decls(where, sel, body, colors, shadows, shadow_colors), bad, warn)
    for f in files('js'):   # inline styles the scripts build; ${…} values are computed, only the fixed numbers around them are checked
        t = open(f).read()
        for m in re.finditer(r'style="((?:[^"$]|\$\{[^}]*\})*)"', t):
            split_pending('', f'{rel(f)} [style]', check_decls(rel(f), '[style]', re.sub(r'\$\{[^}]*\}', 'DYN', m.group(1)), colors, shadows, shadow_colors), bad, warn)
    used = {}
    for where, css in sheets:
        for sel, body in rules(css):
            if sel.startswith('@'): continue
            for c in re.findall(r'\.([a-zA-Z][\w-]*)', re.sub(r'url\([^)]*\)|"[^"]*"|\'[^\']*\'', '', sel)):
                used.setdefault(c, where)
    mp = os.path.join(HERE, 'map.json')
    mapped = json.load(open(mp))['map'] if os.path.exists(mp) else {}
    for c in sorted(set(used) - set(mapped)):
        bad.append(f'{used[c]} .{c}: not in the design system (tools/ds/map.json); draft it, get the owner’s check, add it to the design system, then map it')
    bl = os.path.join(HERE, 'baseline.txt')
    if os.path.exists(bl):   # known findings from before the check came in: warned, never new ones
        known = {l.rstrip('\n') for l in open(bl) if l.strip() and not l.startswith('#')}
        warn += [f'known, waiting for the owner: {x}' for x in bad if x in known]
        bad = [x for x in bad if x not in known]
    return bad, sorted(set(warn))


def system_classes(ds):
    """Classes the design system itself defines: component previews first (class -> component), then its CSS files."""
    idx = {}
    comp = os.path.join(ds, 'components')
    for d in sorted(os.listdir(comp)):
        pv = os.path.join(comp, d, 'preview.html')
        if os.path.exists(pv):
            for cl in re.findall(r'class="([^"]*)"', open(pv).read()):
                for c in cl.split():
                    idx.setdefault(c, d)
    for f in glob.glob(os.path.join(ds, '**', '*.css'), recursive=True):
        for sel, body in rules(open(f).read()):
            for c in re.findall(r'\.([a-zA-Z][\w-]*)', sel):
                idx.setdefault(c, 'design-system ' + os.path.relpath(f, ds))
    return idx

if __name__ == '__main__':
    if len(sys.argv) > 1 and sys.argv[1] == '--map-from-system':
        # adds to map.json every unmapped class the design system itself defines; the rest stay unmapped for the owner
        ds = os.environ.get('DESIGN_SYSTEM') or os.path.join(os.path.dirname(ROOT), 'design-system', 'system')
        idx = system_classes(ds)
        SYS, SOURCE = system()
        bad, _ = run()
        mp = os.path.join(HERE, 'map.json')
        m = json.load(open(mp)) if os.path.exists(mp) else {'_about': 'class -> the design-system part it is', 'map': {}}
        n = 0
        for x in bad:
            r = re.search(r' \.([\w-]+): not in the design system', x)
            if r and r.group(1) in idx:
                m['map'][r.group(1)] = idx[r.group(1)]; n += 1
        json.dump(m, open(mp, 'w'), indent=1, ensure_ascii=False)
        print(f'mapped {n} classes the system defines'); sys.exit(0)
    if len(sys.argv) > 2 and sys.argv[1] == '--export-tokens':
        ds = os.environ.get('DESIGN_SYSTEM') or os.path.join(os.path.dirname(HERE), 'system')
        json.dump(load_system(ds), open(sys.argv[2], 'w'), indent=1)
        print('wrote', sys.argv[2]); sys.exit(0)
    if len(sys.argv) > 1 and sys.argv[1] == '--write-baseline':
        # only when the check first comes into a project: today's findings become known items to decide with the owner
        bl = os.path.join(HERE, 'baseline.txt')
        if os.path.exists(bl): os.remove(bl)
        bad, _ = run()
        open(bl, 'w').write('# Findings from before the design-system check came in (%s). Each waits for the owner: fix it, or move the case into the system.\n# Remove lines as they are fixed; never add new ones.\n' % __import__('datetime').date.today() + ''.join(x + '\n' for x in bad))
        print(f'baseline: {len(bad)} known findings'); sys.exit(0)
    SYS, SOURCE = system()
    bad, warn = run()
    for x in warn: print('!', x)
    for x in bad: print('✗', x)
    print(f'design system ({SOURCE}): {len(bad)} problems, {len(warn)} waiting for the owner')
    sys.exit(1 if bad else 0)
