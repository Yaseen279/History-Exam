"""Figure 3.1: pie charts of age group, gender, highest education and study/work (n = 300), from Table 3.1 of the thesis.
Usage: python3 38_pie_demographics.py <out.png>"""
import sys, matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
NAVY = '#1F3B4D'
PAL = ['#1F3B4D', '#3F6E8C', '#7FA7C2', '#BFD3E2', '#E08E45', '#F3C79F']
DATA = [('(a) Age group (years)', [('18–19', 56), ('20–29', 187), ('30–39', 21), ('40–49', 25), ('50–59', 9), ('60+', 2)]),
        ('(b) Gender', [('Female', 169), ('Male', 131)]),
        ('(c) Highest education', [('Currently a student', 189), ('High school or below', 18), ('Diploma/vocational', 7), ('Bachelor', 65), ('Postgraduate', 21)]),
        ('(d) Study or work', [('Medical student', 132), ('Other health-science student', 43), ('Healthcare worker', 15), ('Non-health student', 46), ('Non-health employee/other', 64)])]
f, axes = plt.subplots(2, 2, figsize=(11, 11.5), dpi=220)
for ax, (title, rows) in zip(axes.flat, DATA):
    labels = [r[0] for r in rows]; vals = [r[1] for r in rows]; tot = sum(vals)
    w, _ = ax.pie(vals, colors=PAL[:len(vals)], startangle=90, counterclock=False, wedgeprops=dict(edgecolor='white', linewidth=1.5))
    for wedge, v in zip(w, vals):
        if v / tot >= 0.06:
            import numpy as np
            ang = np.deg2rad((wedge.theta1 + wedge.theta2) / 2); x, y = 0.68 * np.cos(ang), 0.68 * np.sin(ang)
            ax.text(x, y, f'{100 * v / tot:.1f}%', ha='center', va='center', fontsize=10.5, fontweight='bold',
                    color='white' if wedge.get_facecolor()[0] < 0.6 else NAVY)
    ax.legend(w, [f'{l}: {v} ({100 * v / tot:.1f}%)' for l, v in rows], loc='upper center', bbox_to_anchor=(0.5, -0.02), ncol=2, fontsize=10, frameon=False, columnspacing=1.2, handlelength=1.2)
    ax.set_title(title, fontsize=13, fontweight='bold', color=NAVY); ax.set_aspect('equal')
plt.tight_layout(w_pad=2.5, h_pad=3.0)
f.savefig(sys.argv[1], bbox_inches='tight', facecolor='white'); print('wrote', sys.argv[1])
