"""Textile work drawn directly onto parametrised garment surfaces."""
from forge import *


def strip(out, surface, a, b, colorant, n, cross=1, closed=False, reverse=False):
    rows = []
    for i in range(n if closed else n+1):
        t = i/n
        row = []
        for j in range(cross+1):
            f = j/cross
            p = surface(t, a+(b-a)*f)
            row.append(out.pt(p, colorant(t,f) if callable(colorant) else colorant))
        rows.append(row)
    if closed:
        rows.append(rows[0])
    out.rows(rows, closed=False, reverse=reverse)


def stalk(out, point, knots, c, width=.0015, steps=3):
    """Variable-width satin stitch on any (x, y, surface offset) chart."""
    pts = spline(knots, steps)
    rows=[]
    for i, (x, y) in enumerate(pts):
        a = V(pts[max(0,i-1)])
        b = V(pts[min(len(pts)-1,i+1)])
        d = (b-a).normalized()*width*(1.1-.82*i/(len(pts)-1))
        rows.append([out.pt(point(x-s*d.y,y+s*d.x,.0008), c) for s in [-1,1]])
    out.rows(rows,closed=False)


def motif(out, index, point, x, y, size, angle, c, dark=None):
    """A single ginkgo fan, willow leaf or four-petal star at the given scale."""
    co, si = cos(angle)*size, sin(angle)*size
    def p(u,v,d=.0014):
        return point(x+co*u+si*v, y+co*v-si*u, d)
    middle = dark or ['ad682c','278787','72428d'][index]
    light = ['fff3b4','eaffcb','fff2bc'][index]
    if index == 0:
        # Two scalloped lobes, drawn radially so vein direction follows the fan.
        rows=[]
        for j in range(15):
            a=(j/7-1)*1.15
            length=1-.18*abs(a)**3+.038*sin(j*pi*.68)-.23*exp(-((j-7)/.66)**2)
            u,v=sin(a)*length,cos(a)*length
            rows.append([out.pt(p(u*t,v*t),tone) for t,tone in [
                (.025,middle),(.45,mix(c,middle,.30+(.5 if j%2 else .03))),
                (.89,mix(c,middle,.76 if j%2 else .04)),(1,light)]])
        out.rows(rows,closed=False)
        for j in range(3):
            f=.52+j*.16
            stalk(out,p,[(0,-.14),(.0,.1),((j-1)*.41,f)],light,.014,2)
    elif index == 1:
        rows=[]
        for j in range(8):
            t=j/7
            w=.34*sin(t*pi)**.85
            u=.21*t*t
            rows.append([out.pt(p(u+f*w,t),tone) for f,tone in [
                (-1,c),(-.16,middle),(0,light),(.21,c),(1,middle)]])
        out.rows(rows,closed=False)
    else:
        for k in range(4):
            a=k*pi*.5
            def q(u,v):
                return p(u*cos(a)+v*sin(a),u*-sin(a)+v*cos(a))
            rows=[]
            for v,w in [(.04,.01),(.47,.18),(.93 if k%2==0 else .69,.005)]:
                rows.append([out.pt(q(w*f,v),tone) for f,tone in [(-1,c),(0,middle),(1,c)]])
            out.rows(rows,closed=False)


def sprig(out,index,point,c,scale=1,mirror=1):
    """A climbing branch with alternating small and large leaves."""
    def canvas(u,v,d):
        return point(u*scale*mirror,v*scale,d)
    stalk(out,canvas,[(-.023,-.084),(-.012,-.045),(.009,-.016),(.015,.017),
                      (.004,.042),(-.012,.073)],c,.0016,4)
    for x,y,dx,dy,size,tilt in [(-.016,-.054,.014,-.045,.027,1.1),
                               (.004,-.022,-.029,.003,.032,-.54),
                               (.014,.002,.034,.025,.023,.58),
                               (.010,.033,-.018,.046,.015,-1.04),
                               (-.007,.065,-.015,.075,.022,-.38)]:
        stalk(out,canvas,[(x,y),(dx,(y+dy)*.5),(dx,dy)],c,.001,3)
        motif(out,index,canvas,dx,dy,size,tilt,c)
