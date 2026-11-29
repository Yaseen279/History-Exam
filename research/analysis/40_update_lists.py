"""Update the static Table of Contents, List of Tables and List of Figures after the committee changes.
Page numbers are read from a rendered PDF of the same document (footer number of each page).
Usage: python3 40_update_lists.py <in.docx> <rendered.pdf> <out.docx> marked|clean"""
import sys, re, copy, subprocess
from docx import Document
from docx.oxml.ns import qn
from docx.text.paragraph import Paragraph

SRC, PDF, OUT, MODE = sys.argv[1:5]
MARKED = MODE == 'marked'
d = Document(SRC); body = d.element.body

def mark(r_el):
    if not MARKED: return
    rpr = r_el.find(qn('w:rPr'))
    if rpr is None: rpr = r_el.makeelement(qn('w:rPr'), {}); r_el.insert(0, rpr)
    for h in rpr.findall(qn('w:highlight')): rpr.remove(h)
    rpr.append(rpr.makeelement(qn('w:highlight'), {qn('w:val'): 'green'}))

# ---------- page lookup from the PDF
txt = subprocess.run(['pdftotext', '-layout', PDF, '-'], capture_output=True, text=True).stdout
pages = []
for pg in txt.split('\f'):
    L = [l.strip() for l in pg.splitlines() if l.strip()]
    if L: pages.append((L[-1], L))
BODY_START = next(i for i, (_, L) in enumerate(pages) if any(l.strip() == 'Chapter 1' for l in L))
WORDS = {'1': 'ONE', '2': 'TWO', '3': 'THREE', '4': 'FOUR', '5': 'FIVE', '6': 'SIX'}
def page_of(title):
    m = re.match(r'(\d)\. ', title)
    if m:                                             # chapter titles: the page carrying "CHAPTER ONE" etc.
        for foot, L in pages[BODY_START:]:
            if any(l.strip() == 'Chapter ' + m.group(1) for l in L): return foot
    key = re.sub(r'\s+', ' ', title)[:30]
    for foot, L in pages[BODY_START:]:
        for l in L:
            if re.sub(r'\s+', ' ', l).startswith(key): return foot
    short = ' '.join(title.split()[:3])
    for foot, L in pages[BODY_START:]:
        if any(re.sub(r'\s+', ' ', l) == short for l in L): return foot
    raise KeyError(title)

def entry_parts(p):
    """(title, page) of a list entry; the page follows the last tab."""
    t = Paragraph(p, d._body).text
    return t.rsplit('\t', 1) if '\t' in t else (t, '')

def set_page(p, new):
    P = Paragraph(p, d._body)
    for r in reversed(P.runs):
        if '\t' in r.text:
            head, old = r.text.rsplit('\t', 1)
            if old.strip() != new:
                r.text = head + '\t' + new; mark(r._r)
            return

def set_text(p, old, new):
    P = Paragraph(p, d._body)
    for r in P.runs:
        if old in r.text:
            r.text = r.text.replace(old, new, 1); mark(r._r); return
    raise ValueError(old)

sdts = list(body.iter(qn('w:sdt')))
toc, lot, lof = [list(s.iter(qn('w:p'))) for s in sdts[:3]]

# ---------- Table of Contents
RENAME = {'2.3 Questionnaire': '2.2 Questionnaire', '2.4 Definitions': '2.3 Definitions', '2.6 Ethical considerations': '2.4 Ethical considerations'}
eth = stat = None
for p in toc:
    title, _ = entry_parts(p)
    if title.startswith('2.2 Sample size'):
        p.getparent().remove(p); continue
    for o, n in RENAME.items():
        if title.startswith(o): set_text(p, o.split(' ')[0], n.split(' ')[0]); title = n
    if title.startswith('2.4 Ethical'): eth = p
    if title.startswith('2.5 Statistical'): stat = p
    if title.startswith('6. References'):            # the references are not a chapter
        set_text(p, '6. ', ''); title = title[3:]
    if 'Abstract' in title: continue
    try: set_page(p, page_of(title.strip()))
    except KeyError: print('TOC: no page for', title)
stat.addprevious(eth)

# ---------- List of Tables
box_title = next(Paragraph(p, d._body).text for p in body.iter(qn('w:p')) if Paragraph(p, d._body).text.startswith('Table 1.1. '))[len('Table 1.1. '):]
first = lot[0]; plain = lot[1]
new31 = copy.deepcopy(plain); first.addnext(new31)
r = Paragraph(new31, d._body).runs
r[0].text = 'Table 3.1.\t'; r[1].text = Paragraph(first, d._body).runs[2].text.split('\t')[0] + '\t0'
for x in r: mark(x._r)
set_text(first, 'Table 1.', 'Table 1.1.')
fr = Paragraph(first, d._body).runs[2]
fr.text = box_title + '\t0'; mark(fr._r)
set_text(new31, 'Socio-demographic characteristics of the participants (n = 300)', 'Health-related background, chronic condition and questionnaire language of the participants (n = 300)')
for p in lot[1:]:
    t = Paragraph(p, d._body).text
    m = re.match(r'Table (\d+)\.\t', t)
    if m: set_text(p, f'Table {m.group(1)}.', f'Table 3.{m.group(1)}.')
for p in [first, new31] + lot[1:]:
    if 'p < 0.05' in Paragraph(p, d._body).text: set_text(p, 'p < 0.05', 'p ≤ 0.05')
    num = re.match(r'Table ([\d.]+)\.', Paragraph(p, d._body).text).group(1)
    set_page(p, page_of(f'Table {num}. '))

# ---------- List of Figures
first = lof[0]; plain = lof[1]
new31 = copy.deepcopy(plain); first.addnext(new31)
r = Paragraph(new31, d._body).runs
r[0].text = 'Figure 3.1.\t'
r[1].text = 'Socio-demographic characteristics of the participants: (a) age group, (b) gender, (c) highest education and (d) study or work (n = 300).\t0'
for x in r: mark(x._r)
set_text(first, 'Figure 1.', 'Figure 1.1.')
for p in lof[1:]:
    t = Paragraph(p, d._body).text
    m = re.match(r'Figure (\d+)\.\t', t)
    if m: set_text(p, f'Figure {m.group(1)}.', f'Figure 3.{m.group(1)}.')
    if 'orange: p < 0.05' in Paragraph(p, d._body).text: set_text(p, 'p < 0.05', 'p ≤ 0.05')
for p in [first, new31] + lof[1:]:
    num = re.match(r'Figure ([\d.]+)\.', Paragraph(p, d._body).text).group(1)
    set_page(p, page_of(f'Figure {num}. '))

# wider hanging indent so labels such as "Figure 3.3." and "Table 3.10." fit before the tab
for p in list(sdts[1].iter(qn('w:p'))) + list(sdts[2].iter(qn('w:p'))):
    ppr = p.find(qn('w:pPr'))
    for tab in ppr.iter(qn('w:tab')):
        if tab.get(qn('w:pos')) == '1134': tab.set(qn('w:pos'), '1420')
    ind = ppr.find(qn('w:ind'))
    if ind is not None and ind.get(qn('w:left')) == '1134': ind.set(qn('w:left'), '1420'); ind.set(qn('w:hanging'), '1420')

d.save(OUT)
print('lists updated')
