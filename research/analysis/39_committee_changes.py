"""Apply the examining committee's changes to the final thesis.
Marked mode highlights every change in green; clean mode makes the same changes without highlights.
Usage: python3 39_committee_changes.py <final.docx> <pie.png> <out.docx> marked|clean [abstract_line_spacing]"""
import sys, re, copy
from docx import Document
from docx.shared import Pt, Emu
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from docx.text.paragraph import Paragraph

SRC, PIE, OUT, MODE = sys.argv[1:5]
ABS_LS = float(sys.argv[5]) if len(sys.argv) > 5 else 1.15
FIG11_SCALE = float(sys.argv[6]) if len(sys.argv) > 6 else 0.85
MARKED = MODE == 'marked'
d = Document(SRC); body = d.element.body
W = '{http://www.w3.org/XML/1998/namespace}space'
log = []

def mark(r_el):
    if not MARKED: return
    rpr = r_el.find(qn('w:rPr'))
    if rpr is None: rpr = r_el.makeelement(qn('w:rPr'), {}); r_el.insert(0, rpr)
    for h in rpr.findall(qn('w:highlight')): rpr.remove(h)
    rpr.append(rpr.makeelement(qn('w:highlight'), {qn('w:val'): 'green'}))
def mark_par(p_el):
    for r in p_el.iter(qn('w:r')):
        if r.find(qn('w:t')) is not None: mark(r)
def set_bold(r_el):
    rpr = r_el.find(qn('w:rPr'))
    if rpr is None: rpr = r_el.makeelement(qn('w:rPr'), {}); r_el.insert(0, rpr)
    for tag in ('w:b', 'w:bCs'):
        for o in rpr.findall(qn(tag)): rpr.remove(o)
        rpr.insert(0, rpr.makeelement(qn(tag), {}))
def ptext(p_el): return ''.join(t.text or '' for t in p_el.iter(qn('w:t')))
def paras(): return [Paragraph(p, d._body) for p in body.iter(qn('w:p')) if not any(a.tag == qn('w:sdt') for a in p.iterancestors())]
def find(start):
    for p in paras():
        if ptext(p._p).startswith(start): return p
    raise KeyError(start)

def replace(par, old, new, label=None, highlight=True):
    runs = par.runs; text = ''.join(r.text for r in runs); i = text.find(old)
    if i < 0: raise ValueError(f'not found: {old[:60]!r} in {text[:60]!r}')
    j = i + len(old); pos = 0; first = None
    for r in runs:
        a, b = pos, pos + len(r.text); pos = b
        if b <= i or a >= j: continue
        before = r.text[:max(0, i - a)]; after = r.text[max(0, j - a):] if b > j else ''
        if first is None:
            first = r; r.text = before
            if new:
                nr = copy.deepcopy(r._r); r._r.addnext(nr)
                for x in nr.findall(qn('w:t')) + nr.findall(qn('w:tab')) + nr.findall(qn('w:br')): nr.remove(x)
                t = nr.makeelement(qn('w:t'), {}); t.text = new; t.set(W, 'preserve'); nr.append(t)
                if highlight: mark(nr)
                if after:
                    ar = copy.deepcopy(r._r); nr.addnext(ar)
                    for x in ar.findall(qn('w:t')) + ar.findall(qn('w:tab')) + ar.findall(qn('w:br')): ar.remove(x)
                    t = ar.makeelement(qn('w:t'), {}); t.text = after; t.set(W, 'preserve'); ar.append(t)
        else:
            r.text = after
    if label: log.append(label)

def nxt_text(p):
    n = p._p.getnext()
    return ptext(n) if n is not None and n.tag == qn('w:p') else ''

def append_text(par, text):
    r0 = par.runs[-1]
    for r in reversed(par.runs):
        if r.text.strip(): r0 = r; break
    nr = copy.deepcopy(r0._r); r0._r.addnext(nr)
    for x in nr.findall(qn('w:t')) + nr.findall(qn('w:tab')) + nr.findall(qn('w:br')): nr.remove(x)
    t = nr.makeelement(qn('w:t'), {}); t.text = text; t.set(W, 'preserve'); nr.append(t); mark(nr)

def note_after(anchor_el, ref_note, text):
    """New table note copied from an existing note's formatting ('Note.' bold + text)."""
    n = copy.deepcopy(ref_note._p)
    rs = [r for r in n.findall(qn('w:r'))]
    for r in rs[2:]: n.remove(r)
    rs[0].find(qn('w:t')).text = 'Note. '
    rs[1].find(qn('w:t')).text = text; rs[1].find(qn('w:t')).set(W, 'preserve')
    anchor_el.addnext(n); mark_par(n); return n

# =============================================================== 1. abstract: objective in past tense; keywords on the abstract page
obj = find('Objectives:')
replace(obj, 'To measure the association', 'We measured the association')
replace(obj, ', to compare medical students', ', compared medical students')
replace(obj, 'and to describe online', 'and described online', 'Abstract objectives in the past tense')
for k in ('Background:', 'Objectives:', 'Methods:', 'Results:', 'Conclusion:', 'Keywords:'):
    pf = find(k).paragraph_format; pf.line_spacing = ABS_LS; pf.space_after = Pt(4)
log.append(f'Abstract line spacing {ABS_LS} so the keywords stay on the abstract page')

# =============================================================== 2. Box 1 -> Table 1.1
replace(find('The terms used in this thesis overlap'), 'Box 1', 'Table 1.1')
replace(find('Box 1. '), 'Box 1. ', 'Table 1.1. ', 'Box 1 renamed Table 1.1')

# =============================================================== 3. Methods: ethics before statistics; sample size inside statistics
h_ss = find('2.2 Sample size'); p_ss = find("Using Fisher's z")
h_q = find('2.3 Questionnaire'); h_def = find('2.4 Definitions')
h_st = find('2.5 Statistical analysis'); h_eth = find('2.6 Ethical considerations'); p_eth = find('The study was an anonymous online survey')
h_st._p.addprevious(h_eth._p); h_st._p.addprevious(p_eth._p)              # ethics now before statistics
h_ss._p.getparent().remove(h_ss._p)                                       # sample size heading removed
st1 = find('Data were analysed with IBM SPSS')
st1._p.addprevious(p_ss._p)                                               # sample size becomes the first paragraph of statistics
lab = copy.deepcopy(p_ss.runs[0]._r)
for x in lab.findall(qn('w:t')): lab.remove(x)
t = lab.makeelement(qn('w:t'), {}); t.text = 'Sample size: '; t.set(W, 'preserve'); lab.append(t); set_bold(lab); mark(lab)
p_ss.runs[0]._r.addprevious(lab)
replace(h_q, '2.3', '2.2'); replace(h_def, '2.4', '2.3'); replace(h_eth, '2.6', '2.4')
log.append('Methods: sample size moved into statistical analysis; ethical considerations moved before statistical analysis; sections renumbered 2.1–2.5')

# =============================================================== 4. statistical analysis: trim, charts sentence, SPSS reference, p <= 0.05
replace(st1, "(IBM Corp., Armonk, NY); two-sided p < 0.05 was considered significant", "(IBM Corp., Armonk, NY) [99]; two-sided p ≤ 0.05 was considered significant")
replace(st1, " and Spearman's correlation coefficients and with partial correlation controlling for covariates; Spearman's ρ was used to confirm the Pearson correlations because the scores were not normally distributed.",
        ", confirmed with Spearman's ρ because the scores were not normally distributed, and with partial correlation controlling for covariates.")
st2 = find('Independent predictors of the CSS-12 score')
replace(st2, 'hierarchical multiple linear regression  with', 'hierarchical multiple linear regression with', highlight=False)
replace(st2, 'Binary logistic regression  was', 'Binary logistic regression was', highlight=False)
append_text(st2, ' Results are presented in tables and figures (pie charts, bar charts, a scatter plot, a box plot and a forest plot).')
log.append('Statistical analysis shortened slightly, SPSS cited, sentence on tables and charts added')

for p in paras():
    for old in ('p < 0.05', 'p<0.05'):
        while old in ptext(p._p): replace(p, old, 'p ≤ 0.05')
for t in d.tables:
    for row in t.rows:
        for c in row.cells:
            for p in c.paragraphs:
                while 'p < 0.05' in p.text: replace(p, 'p < 0.05', 'p ≤ 0.05')
log.append('Significance threshold written as p ≤ 0.05 throughout')

# =============================================================== 5. results: pie charts and the shorter Table 3.1
# Figure 1.1 slightly smaller so it stays on the page with the hypotheses instead of standing alone
# (Figure 6 becomes Figure 3.6, which sits above Table 3.10)
for cap_start, sc in (('Figure 1.', 0.8), ('Figure 6.', 0.85)):
    fig_ = next(p for p in paras() if p._p.find('.//' + qn('w:drawing')) is not None and nxt_text(p).startswith(cap_start))
    for tag in ('{http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing}extent', '{http://schemas.openxmlformats.org/drawingml/2006/main}ext'):
        for e in fig_._p.iter(tag):
            e.set('cx', str(int(int(e.get('cx')) * sc))); e.set('cy', str(int(int(e.get('cy')) * sc)))
res = find('All 300 participants completed the questionnaire')
replace(res, '(Table 1)', '(Figure 3.1, Table 3.1)')
fig2_img = next(p for p in paras() if p._p.find('.//' + qn('w:drawing')) is not None and nxt_text(p).startswith('Figure 2.'))
img_p = copy.deepcopy(fig2_img._p)
for r in img_p.findall(qn('w:r')): img_p.remove(r)
res._p.addnext(img_p); ip = Paragraph(img_p, d._body)
ip.add_run().add_picture(PIE, width=Emu(5400000))
cap = copy.deepcopy(fig2_img._p.getnext()); img_p.addnext(cap); cp = Paragraph(cap, d._body)
cp.runs[0].text = 'Figure 3.1. '
cp.runs[1].text = 'Socio-demographic characteristics of the participants: (a) age group, (b) gender, (c) highest education and (d) study or work (n = 300).'
for r in cp.runs[2:]: r._r.getparent().remove(r._r)
mark_par(cap)
t31 = d.tables[3]
assert t31.rows[1].cells[0].text.startswith('Age group') and t31.rows[22].cells[0].text.strip().startswith('Non-health employee')
for row in list(t31.rows)[1:23]: row._tr.getparent().remove(row._tr)
cap31 = find('Table 1. Socio-demographic')
replace(cap31, 'Socio-demographic characteristics of the participants (n = 300)', 'Health-related background, chronic condition and questionnaire language of the participants (n = 300)')
log.append('Results: pie charts (Figure 3.1) for age group, gender, education and study/work; Table 3.1 keeps the other characteristics')

# =============================================================== 6. renumber tables and figures by chapter
TMAP = {str(i): f'3.{i}' for i in range(1, 11)}
FMAP = {'1': '1.1', '2': '3.2', '3': '3.3', '4': '3.4', '5': '3.5', '6': '3.6'}
pat = re.compile(r'\b(Tables?|Figures?) (\d+)(?![.\d]*\d)\b(?!\.\d)')
def renumber(p):
    t = ptext(p._p)
    # replace caption labels first ("Table 6. " at start), then in-text mentions
    m = re.match(r'(Table|Figure) (\d+)\. ', t)
    if m and m.group(2) in (TMAP if m.group(1) == 'Table' else FMAP):
        replace(p, m.group(0), f'{m.group(1)} {(TMAP if m.group(1) == "Table" else FMAP)[m.group(2)]}. ')
    while True:
        t = ptext(p._p); hit = None
        for m in re.finditer(r'\b(Table|Figure) (\d+)\b', t):
            nxt = t[m.end():m.end() + 2]
            if nxt[:1] == '.' and nxt[1:2].isdigit(): continue
            mp = TMAP if m.group(1) == 'Table' else FMAP
            if m.group(2) in mp: hit = m; break
        if hit is None: break
        mp = TMAP if hit.group(1) == 'Table' else FMAP
        replace(p, hit.group(0), f'{hit.group(1)} {mp[hit.group(2)]}')
refs_start = find('6. References')
for p in paras():
    if p._p is refs_start._p: break
    renumber(p)
for t in d.tables:
    for row in t.rows:
        for c in row.cells:
            for p in c.paragraphs: renumber(p)
log.append('Tables numbered by chapter (Table 1.1, 3.1–3.10) and figures (1.1, 3.1–3.6); all mentions in the text updated')

# =============================================================== 7. bold captions
for p in paras():
    if re.match(r'(Table|Figure) \d+\.\d+\. ', ptext(p._p)):
        for r in p._p.findall(qn('w:r')):
            if r.find(qn('w:t')) is not None: set_bold(r)
        mark_par(p._p)
log.append('All table and figure captions in bold')

# =============================================================== 8. stars and bold p-values; significance note under each table with p-values
def stars(v):
    s = v.replace(' ', '')
    if s.startswith('<'):
        x = float(s[1:]); return '***' if x <= 0.001 else ('**' if x <= 0.01 else ('*' if x <= 0.05 else ''))
    try: x = float(s)
    except ValueError: return None
    return '***' if x <= 0.001 else ('**' if x <= 0.01 else ('*' if x <= 0.05 else ''))
NOTE = 'Significance level p ≤ 0.05 (two-sided); * p ≤ 0.05, ** p ≤ 0.01, *** p ≤ 0.001; significant values in bold.'
ref_note = find('Note. Cut-offs of 18, 22 and 29')
for ti in (7, 8, 9, 10, 11, 12):
    t = d.tables[ti]; hdr = [c.text.strip() for c in t.rows[0].cells]
    pcols = [j for j, h in enumerate(hdr) if h in ('p', 'Adj. p', 'Adjusted p') or h.startswith('p ')]
    assert pcols, (ti, hdr)
    for row in t.rows[1:]:
        cells = row.cells
        for j in pcols:
            c = cells[j]; v = c.text.strip(); s = stars(v) if v else None
            if s:
                p = c.paragraphs[0]
                p.runs[0].text = v
                for r in p.runs[1:]: r._r.getparent().remove(r._r)
                set_bold(p.runs[0]._r); mark(p.runs[0]._r)
                sr = copy.deepcopy(p.runs[0]._r); p.runs[0]._r.addnext(sr)
                sr.find(qn('w:t')).text = s
                from docx.text.run import Run
                Run(sr, p).font.superscript = True
                tcpr = c._tc.get_or_add_tcPr()
                if tcpr.find(qn('w:noWrap')) is None:
                    nw = tcpr.makeelement(qn('w:noWrap'), {})
                    after = [x for x in tcpr if x.tag in (qn('w:tcMar'), qn('w:textDirection'), qn('w:tcFitText'), qn('w:vAlign'), qn('w:hideMark'))]
                    (after[0].addprevious(nw) if after else tcpr.append(nw))
    gcs = [x for x in t._tbl.find(qn('w:tblGrid')) if x.tag == qn('w:gridCol')]
    for j in pcols:                                   # room for "<0.001***" on one line
        w = int(gcs[j].get(qn('w:w')))
        if w < 1060:
            # take the width from the two widest short-number columns (never the long "Adjusted effect" text)
            cand = [k for k in range(1, len(gcs)) if k not in pcols and not hdr[k].startswith('Adjusted effect')]
            donors = sorted(cand, key=lambda k: -int(gcs[k].get(qn('w:w'))))[:2]
            need = 1060 - w
            for n_, k in enumerate(donors):
                cut = need // len(donors) + (need % len(donors) if n_ == 0 else 0)
                gcs[k].set(qn('w:w'), str(int(gcs[k].get(qn('w:w'))) - cut))
            gcs[j].set(qn('w:w'), '1060')
    nxt = t._tbl.getnext()
    if ptext(nxt).startswith('Note. p: Mann–Whitney'):
        np_ = Paragraph(nxt, d._body)
        append_text(np_, ' * p ≤ 0.05, ** p ≤ 0.01, *** p ≤ 0.001; significant values in bold.')
    else:
        note_after(t._tbl, ref_note, NOTE)
log.append('Significant p-values in bold with * p ≤ 0.05, ** p ≤ 0.01, *** p ≤ 0.001, and a significance note under every table with p-values')

# =============================================================== 9. Vancouver renumbering (sample size moved, SPSS added)
ref_ps = []; started = False
for p in paras():
    tx = ptext(p._p)
    if p._p is refs_start._p: started = True; continue
    if started:
        if re.match(r'\d+\.\t', p.text): ref_ps.append(p)
        elif tx.startswith('Appendix'): break
spss = copy.deepcopy(ref_ps[-1]._p); ref_ps[-1]._p.addnext(spss); sp = Paragraph(spss, d._body)
sp.runs[0].text = '99.\tIBM Corp. IBM SPSS Statistics for Windows, Version 26.0. Armonk, NY: IBM Corp; 2019.'
for r in sp.runs[1:]: r._r.getparent().remove(r._r)
ref_ps.append(sp)
cite = re.compile(r'\[(\d+(?:\s*[–-]\s*\d+)?(?:\s*,\s*\d+(?:\s*[–-]\s*\d+)?)*)\]')
def expand(s):
    out = []
    for part in s.split(','):
        part = part.strip()
        if re.search('[–-]', part):
            a, b = [int(x) for x in re.split(r'\s*[–-]\s*', part)]; out += list(range(a, b + 1))
        else: out.append(int(part))
    return out
order = []
body_ps = []
for el in body.iterchildren():
    if el is refs_start._p: break
    if el.tag == qn('w:p'): body_ps.append(Paragraph(el, d._body))
    elif el.tag == qn('w:tbl'):
        for p in el.iter(qn('w:p')): body_ps.append(Paragraph(p, d._body))
for p in body_ps:
    for m in cite.finditer(ptext(p._p)):
        for n in expand(m.group(1)):
            if n not in order: order.append(n)
olds = [int(re.match(r'(\d+)\.', ptext(p._p)).group(1)) for p in ref_ps]
for n in olds:
    if n not in order: order.append(n)
NEW = {old: i + 1 for i, old in enumerate(order)}
def compress(nums):
    nums = sorted(set(nums)); out = []; i = 0
    while i < len(nums):
        j = i
        while j + 1 < len(nums) and nums[j + 1] == nums[j] + 1: j += 1
        out.append(f'{nums[i]}–{nums[j]}' if j - i >= 2 else (f'{nums[i]},{nums[j]}' if j == i + 1 else f'{nums[i]}')); i = j + 1
    return ','.join(out)
changed = 0
for p in body_ps:
    while True:
        tx = ptext(p._p); hit = next((m for m in cite.finditer(tx)), None)
        if hit is None: break
        new = '⟦' + compress([NEW[n] for n in expand(hit.group(1))]) + '⟧'
        old_norm = '⟦' + hit.group(1).replace(' ', '') + '⟧'
        replace(p, hit.group(0), new, highlight=(new != old_norm))
        changed += new != old_norm
    while '⟦' in ptext(p._p):
        tx = ptext(p._p); m = re.search(r'⟦([^⟧]*)⟧', tx)
        replace(p, m.group(0), f'[{m.group(1)}]', highlight=False)
new_list = sorted(ref_ps, key=lambda p: NEW[int(re.match(r'(\d+)\.', ptext(p._p)).group(1))])
anchor = refs_start._p
for p in ref_ps: p._p.getparent().remove(p._p)
for p in new_list:
    old = int(re.match(r'(\d+)\.', ptext(p._p)).group(1)); r0 = p.runs[0]
    r0.text = re.sub(r'^\d+\.', f'{NEW[old]}.', r0.text)
    if NEW[old] != old: mark(r0._r)
    anchor.addnext(p._p); anchor = p._p
log.append(f'References renumbered in order of first citation (Vancouver); SPSS added as reference {NEW[99]}; {changed} citations renumbered')

# =============================================================== 10. chapter title pages
# Each chapter (and the references) opens on its own page: a large pale chapter number, a letter-spaced "CHAPTER ONE" label, then the chapter
# name in large bold navy between two navy rules, set a little above the middle of the page; the text starts on the next page.
from docx.enum.style import WD_STYLE_TYPE
NAVY, STEEL, PALE = '1F3B4D', '3F6E8C', 'BFD3E2'
chap_style = d.styles.add_style('Chapter Title', WD_STYLE_TYPE.PARAGRAPH)
chap_style.base_style = d.styles['Heading 1']; chap_style.next_paragraph_style = d.styles['Normal']
_ppr = chap_style.element.get_or_add_pPr(); _ppr.append(_ppr.makeelement(qn('w:outlineLvl'), {qn('w:val'): '0'}))
def E(parent, tag, **attrs):
    e = parent.makeelement(qn(tag), {qn('w:' + k): v for k, v in attrs.items()}); parent.append(e); return e
def rpr(r_el, size, color, bold=True, spacing=None):
    old = r_el.find(qn('w:rPr'))
    if old is not None: r_el.remove(old)
    rp = r_el.makeelement(qn('w:rPr'), {}); r_el.insert(0, rp)
    if bold: E(rp, 'w:b'); E(rp, 'w:bCs')
    E(rp, 'w:color', val=color)
    if spacing: E(rp, 'w:spacing', val=str(spacing))
    E(rp, 'w:sz', val=str(size * 2)); E(rp, 'w:szCs', val=str(size * 2))
WORDS = {'1': 'ONE', '2': 'TWO', '3': 'THREE', '4': 'FOUR', '5': 'FIVE', '6': 'SIX'}
for title in ('1. Introduction', '2. Method', '3. Results', '4. Discussion', '5. Conclusions and Recommendations', '6. References'):
    h = next(p for p in paras() if p.style.name == 'Heading 1' and ptext(p._p).strip() == title)
    num, name = title.split('. ', 1)
    prev = h._p.getprevious()                         # drop empty leftover paragraphs before the title page (they spill onto a blank page)
    while prev is not None and prev.tag == qn('w:p') and not ptext(prev).strip() and prev.find('.//' + qn('w:drawing')) is None \
            and prev.find('.//' + qn('w:sectPr')) is None and prev.find('.//' + qn('w:br')) is None:
        nxt_prev = prev.getprevious(); prev.getparent().remove(prev); prev = nxt_prev
    # spacer: positions the block on the page (space before is dropped at the top of a page, space after is not)
    sp_ = h._p.makeelement(qn('w:p'), {}); ppr = E(sp_, 'w:pPr')
    if num != '1': E(ppr, 'w:pageBreakBefore')
    E(ppr, 'w:spacing', before='0', after='2600', line='240', lineRule='auto')
    h._p.addprevious(sp_)
    # large pale chapter number
    big = h._p.makeelement(qn('w:p'), {}); ppr = E(big, 'w:pPr'); E(ppr, 'w:keepNext')
    E(ppr, 'w:spacing', before='0', after='0', line='240', lineRule='auto'); E(ppr, 'w:jc', val='center')
    br_ = E(big, 'w:r'); rpr(br_, 120, PALE); t = E(br_, 'w:t'); t.text = num
    h._p.addprevious(big)
    # label "CHAPTER ONE"
    lab = h._p.makeelement(qn('w:p'), {}); ppr = E(lab, 'w:pPr'); E(ppr, 'w:keepNext')
    E(ppr, 'w:spacing', before='0', after='300', line='240', lineRule='auto'); E(ppr, 'w:jc', val='center')
    lr = E(lab, 'w:r'); rpr(lr, 16, STEEL, spacing=100); t = E(lr, 'w:t'); t.text = 'CHAPTER ' + WORDS[num]; mark(lr)
    h._p.addprevious(lab)
    # the title itself (stays a level-1 heading for the navigation pane), between a heavy and a light navy rule
    h.style = chap_style
    old = h._p.find(qn('w:pPr')); h._p.remove(old)
    ppr = h._p.makeelement(qn('w:pPr'), {}); h._p.insert(0, ppr)
    E(ppr, 'w:pStyle', val='ChapterTitle'); E(ppr, 'w:keepLines')
    bdr = E(ppr, 'w:pBdr')
    E(bdr, 'w:top', val='single', sz='24', space='20', color=NAVY); E(bdr, 'w:bottom', val='single', sz='8', space='20', color=NAVY)
    E(ppr, 'w:spacing', before='0', after='0', line='240', lineRule='auto')
    E(ppr, 'w:ind', left='567', right='567'); E(ppr, 'w:jc', val='center')
    runs = [r for r in h._p.findall(qn('w:r'))]
    for r in runs[1:]: h._p.remove(r)
    r0 = runs[0]
    for x in r0.findall(qn('w:t')): r0.remove(x)
    rpr(r0, 42, NAVY); t = E(r0, 'w:t'); t.text = name
    brk = h._p.makeelement(qn('w:p'), {}); rr = E(brk, 'w:r'); E(rr, 'w:br', type='page')
    h._p.addnext(brk)
log.append('Each chapter and the references open on their own title page ("CHAPTER ONE" label, chapter name in large bold navy between two rules)')

# picture paragraphs at single line spacing: the 1.5 line spacing was inflating each picture's line and pushing
# Figure 1.1 and Table 3.10 onto pages of their own
for p in paras():
    if p._p.find('.//' + qn('w:drawing')) is not None: p.paragraph_format.line_spacing = 1.0
log.append('Figures given single line spacing so Figure 1.1 and Table 3.10 sit on the previous page')

d.save(OUT)
print('\n'.join('- ' + x for x in log)); print('NEWREF', NEW)
