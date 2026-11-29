"""Figure 3.1: pie charts of age group, gender, highest education and study/work (n = 300), drawn in the style of
IBM SPSS Statistics 26 Chart Builder output (default SPSS colour sequence, framed chart, title above, legend on the right
with the variable name as its title, percentage data labels inside the slices, first slice at 12 o'clock, clockwise).
Usage: python3 38_pie_demographics.py <out.png>"""
import sys, matplotlib
import numpy as np
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Rectangle
plt.rcParams['font.family'] = ['Liberation Sans', 'Arial', 'DejaVu Sans']
SPSS = ['#3E58AC', '#2EB848', '#D3CE97', '#7C287D', '#FBF873', '#EF3338', '#48C2C5']   # SPSS default category colours
DATA = [('Age group', 'Age group (years)', [('18–19', 56), ('20–29', 187), ('30–39', 21), ('40–49', 25), ('50–59', 9), ('60+', 2)]),
        ('Gender', 'Gender', [('Female', 169), ('Male', 131)]),
        ('Highest education', 'Highest level of education', [('Currently a student', 189), ('High school or below', 18), ('Diploma/vocational', 7), ('Bachelor', 65), ('Postgraduate', 21)]),
        ('Study or work', 'Nature of current study or work', [('Medical student', 132), ('Other health-science student', 43), ('Healthcare worker', 15), ('Non-health student', 46), ('Non-health employee/other', 64)])]
f = plt.figure(figsize=(12, 9.6), dpi=220)
for k, (legend_title, title, rows) in enumerate(DATA):
    x0, y0 = (k % 2) * 0.5, 0.5 - (k // 2) * 0.5
    f.patches.append(Rectangle((x0 + 0.008, y0 + 0.008), 0.484, 0.484, transform=f.transFigure, fill=False, edgecolor='#8C8C8C', linewidth=0.8))
    f.text(x0 + 0.25, y0 + 0.455, f'({"abcd"[k]}) {title}', ha='center', va='center', fontsize=12.5, fontweight='bold')
    ax = f.add_axes([x0 + 0.02, y0 + 0.04, 0.27, 0.38])
    vals = [r[1] for r in rows]; tot = sum(vals)
    w, _ = ax.pie(vals, colors=SPSS[:len(vals)], startangle=90, counterclock=False, wedgeprops=dict(edgecolor='black', linewidth=0.6))
    for wedge, v in zip(w, vals):
        if v / tot >= 0.04:
            ang = np.deg2rad((wedge.theta1 + wedge.theta2) / 2); x, y = 0.66 * np.cos(ang), 0.66 * np.sin(ang)
            ax.text(x, y, f'{100 * v / tot:.1f}%', ha='center', va='center', fontsize=9.5,
                    bbox=dict(boxstyle='square,pad=0.15', facecolor='white', edgecolor='none', alpha=1))
    ax.set_aspect('equal')
    leg = f.legend(w, [r[0] for r in rows], title=legend_title, loc='center left', bbox_to_anchor=(x0 + 0.3, y0 + 0.23),
                   fontsize=9.5, title_fontsize=10, frameon=False, handlelength=1.0, handleheight=1.0, borderaxespad=0)
    leg._legend_box.align = 'left'
f.savefig(sys.argv[1], facecolor='white'); print('wrote', sys.argv[1])
