import math
# Mockup: five traditional point sticks standing upright, on two backgrounds.
def stick(x, color, edge, dots, w=62, top=70, h=372):
    cx = x + w / 2
    s = f'<g><rect x="{x}" y="{top}" width="{w}" height="{h}" rx="12" fill="{color}" stroke="{edge}" stroke-width="3"/>'
    # soft highlight down the left side for a rounded look
    s += f'<rect x="{x+8}" y="{top+20}" width="{w*0.22}" height="{h-40}" rx="{w*0.11}" fill="#ffffff" opacity="0.22"/>'
    for (dx, dy, r, c) in dots:
        s += f'<circle cx="{cx+dx}" cy="{top + h/2 + dy}" r="{r}" fill="{c}"/>'
    return s + '</g>'

W, BL, RD = '#ffffff', '#1b1b1b', '#d42a2a'
small = 6.5
def grid(cols, rows, gap, r, c):
    out = []
    for i in range(cols):
        for j in range(rows):
            out.append(((i - (cols-1)/2) * gap, (j - (rows-1)/2) * gap, r, c))
    return out

BIG = 11
# Spacing measured from the photo of the 5,000 stick (stick 68 px wide): big r 11.9, small r 7.7,
# small dots 13 px either side and 25.6 px above/below the centre. Scaled to our 62 px stick.
k = 62 / 68
SM, DX, DY = 7.7 * k, 13 * k, 25.6 * k
corners = lambda c: [(-DX, -DY, SM, c), (DX, -DY, SM, c), (-DX, DY, SM, c), (DX, DY, SM, c)]
# 10,000 measured from the photo (stick 78 px wide): end dots r 14 at 103 px from centre, centre r 11.4,
# small r 6.8 at the four corners (13, 26) and above/below (0, 51).
q = 62 / 78
rs = lambda dx, dy, r: (dx * q, dy * q, r * q, W)
ten_thousand = [rs(0, -103, 14), rs(0, 103, 14), rs(0, 0, 11.4),
                rs(-13, -26, 6.8), rs(13, -26, 6.8), rs(-13, 26, 6.8), rs(13, 26, 6.8), rs(0, -51, 6.8), rs(0, 51, 6.8)]
five_thousand = [(0, 0, BIG, RD)] + corners(RD)
one_thousand = [(0, 0, BIG, W)]
five_hundred = grid(2, 4, 17, small, W)
one_hundred = grid(2, 4, 17, small, BL)

def icon(bg, name):
    sticks = [('#c8202a', '#8e1218', ten_thousand), ('#f4c21b', '#b88a07', five_thousand),
              ('#1f48b0', '#12306f', one_thousand), ('#16935a', '#0c6239', five_hundred), ('#f6f6f2', '#b9b9b0', one_hundred)]
    gap = (512 - 2*42 - 5*62) / 4
    body = ''.join(stick(42 + i * (62 + gap), c, e, d) for i, (c, e, d) in enumerate(sticks))
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" fill="{bg}"/>{body}</svg>'
    open(f'{name}.svg', 'w').write(svg)

icon('#1E5A43', 'green')
icon('#F7F3E8', 'cream')
