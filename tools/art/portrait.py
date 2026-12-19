"""Mio's fixed head. All expressions share the same continuous facial surface."""
from forge import *
from bob import hair

SKIN = 'ffdbc7'
INK = '17112a'
GOLD = 'ffce71'
EYE_Y = 1.641
# y, half-width, forward extent, depth of the back of the head
profile = spline([
    (1.512, .004, .091, .084), (1.515, .018, .101, .068),
    (1.531, .044, .110, .005), (1.554, .068, .114, -.043),
    (1.582, .088, .117, -.088), (1.613, .101, .120, -.115),
    (1.651, .105, .117, -.129), (1.684, .106, .118, -.130),
    (1.718, .100, .111, -.126), (1.750, .083, .089, -.107),
    (1.775, .054, .056, -.076), (1.785, .010, .004, -.021)
], 4)


def face(x, y):
    a, b = profile[-2:]
    for lo, hi in zip(profile, profile[1:]):
        if y <= hi[0]:
            a, b = lo, hi
            break
    f = (y-a[0])/(b[0]-a[0])
    r, front, back = [i + (j-i)*f for i, j in zip(a[1:], b[1:])]
    z = .5*(front+back) + .5*(front-back)*max(0, 1-(abs(x)/max(.002,r))**2.5)**.49
    return z + sculpt(x, y)


def sculpt(x, y):
    u = abs(x)
    def fall(a, b, w, h):
        return exp(-((u-a)/w)**2 - ((y-b)/h)**2)
    return (.010*fall(0, 1.621, .014, .041) + .0105*fall(0, 1.597, .012, .011)
            + .004*fall(.010, 1.590, .007, .006) + .004*fall(0, 1.560, .030, .011)
            - .0031*fall(.047, 1.642, .031, .016) + .0035*fall(.048, 1.612, .042, .02)
            + .002*fall(.041, 1.674, .034, .019))


def makeup(p, a, i):
    x,y,z = p
    if z < 0:
        return 'd48872'
    u = abs(x)
    cheek = exp(-((u-.060)/.026)**2 - ((y-1.616)/.014)**2)
    lid = exp(-((u-.049)/.032)**2 - ((y-1.649)/.020)**2)
    lower = exp(-((u-.048)/.027)**2 - ((y-1.625)/.004)**2)
    temple = max(0,min(1,(u-.061)*23))**2
    shade = min(1,max(0,(y-1.668+.44*u)*24))
    nose = exp(-(x/.015)**2 - ((y-1.594)/.016)**2)
    chin = exp(-(x/.026)**2 - ((y-1.548)/.0045)**2)
    paint = mix(SKIN,'f87774',.52*cheek+.25*nose+.20*lower)
    paint = mix(paint,'b35554',.53*lid+.19*chin)
    return mix(paint,'aa534f',.32*temple+.34*shade)


def line(out, points, c, d=.0016, steps=4, seg=6):
    """Apply makeup strokes to the sculpted face rather than a flat decal."""
    path=[(x,y,face(x,y)+d,r,r*.24) for x,y,r in spline(points,steps)]
    tube(out,path,None,c,segments=seg)


def head():
    out = part('Head','MioFace','porcelain')
    def features(p,angle,i):
        x,y,z=p
        return x,y,face(x,y) if cos(angle)>0 else z
    loft(out,[(y,r,(f-b)*.5,0,(f+b)*.5) for y,r,f,b in profile],makeup,92,features)
    for s,name in [(-1,'R'),(1,'L')]:
        orb(out,(s*.103,1.611,-.003),(.016,.031,.014),'ffc0a5')
        orb(out,(s*.111,1.613,.008),(.007,.017,.005),'d08376')
        eye(s,name)
        line(out,[(s*.004,1.588,.00006),(s*.009,1.589,.00070),(s*.012,1.589,.00004)],
             'b35d57',.0008)
        for j in range(4):
            x=.051+.0055*j
            y=1.615-.0019*cos(j*1.4)
            line(out,[(s*(x+.002),y+.002,.00005),(s*x,y,.00030),(s*(x-.001),y-.002,.00006)],
                 'f39988',.00073,2,4)
    line(out,[(-.0018,1.598,.0001),(-.001,1.601,.00115),(0,1.603,.0002)],'ffede0',.0008)
    lips()
    brows()


def lips():
    out = part('Head','MioLips','porcelain')
    lines = [[],[],[],[],[]]
    for i in range(35):
        t = i/17-1
        x = .023*t
        mid = 1.559+.0032*t*t+.0008*t
        amp = 1-t*t
        for q,(y,d) in enumerate([
            (mid+.0049*amp*(1-.32*exp(-(t/.25)**2)),.0005),
            (mid+.0019*amp,.0014),(mid,.0015),
            (mid-.0033*amp,.002),(mid-.0058*amp,.0004)
        ]):
            lines[q].append((x,y,face(x,y)+d))
    for q,c in enumerate(['d65c5a','bc4546','e35b54','fc8b78']):
        panel(out,lines[q],lines[q+1],lambda p,f,t:mix(c,'8e3841',.62*abs(t*2-1)**4))
    line(out,[(-.0235,1.562,.0002),(-.019,1.561,.00075),(-.010,1.559,.00052),
              (0,1.559,.00060),(.011,1.560,.00053),(.020,1.562,.00065),(.023,1.563,.00032)],
         '702735',.0023)
    line(out,[(-.010,1.556,.00005),(-.005,1.5555,.00078),(.002,1.5555,.00004)],'ffe6ce',.0023)
    line(out,[(.004,1.556,.0001),(.005,1.556,.00053),(.006,1.556,.00008)],'ffdab2',.0023,2)
    def expression(s):
        def move(i,x,y,z):
            u=x/.023
            a=x*(1+.10*s)
            b=y+s*.0048*u*u
            return a,b,z+face(a,b)-face(x,y)
        return move
    out.shapes.update(Smile=expression(1),Focus=expression(-.95))


def brows():
    out=part('Head','MioBrow','porcelain')
    for s in (-1,1):
        line(out,[(s*x,y,r) for x,y,r in [
            (.016,1.667,.00035),(.026,1.670,.0021),(.043,1.675,.0026),
            (.061,1.678,.0017),(.075,1.674,.00012)]],'392236',.0014,5)
        for j in range(3):
            a=.020+.005*j
            line(out,[(s*a,1.667+.001*j,.0001),
                      (s*(a+.004),1.671+.001*j,.00047),
                      (s*(a+.010),1.675+.001*j,.00009)],'623945',.00155,2,4)
    def expression(s):
        def move(i,x,y,z):
            b=y+s*(.004-.20*(abs(x)-.021))
            return x,b,z+face(x,b)-face(x,y)
        return move
    out.shapes.update(Smile=expression(.46),Focus=expression(-1))


def eye(s,name):
    out=part('Eye'+name,'MioIris','porcelain')
    def pos(u,y,d=0):
        return (s*u,y,face(u,y)+d)
    def lid(t):
        a=max(0,1-t*t)
        mid=EYE_Y+.0038*t
        return mid+.0108*(a**.82),mid-.0088*(a**.94)
    def line_at(x):
        return lid((x-.045)/.028)
    white,bottom,fold=[],[],[]
    for j in range(33):
        t=j/16-1
        x=.045+.028*t
        up,down=lid(t)
        row=[]
        for k in range(7):
            f=k/6
            row.append(out.pt(pos(x,up*f+down*(1-f),.00105+.00035*(1-t*t)),
                              mix('fff8ee','80526a',f**4*.63+abs(t)**5*.21)))
        white.append(row)
        bottom.append((*pos(x,down,.00185),.00016+.00065*t*t+.00019*t))
        fold.append((*pos(x,up+.0037+.0013*(1-t*t),.001),.00054*(1-t*t)+.0001))
    out.rows(white,closed=False,reverse=s>0)
    tube(out,bottom,None,'8f5357',segments=4)
    tube(out,fold,None,'a95e57',segments=4)
    # Depth-coloured limbal ring, dark pupil and refracted lower iris.
    rings=[]
    xx,yy=.043,EYE_Y+.0023
    for f,top,lower in [(.002,INK,INK),(.43,'090c1c','111633'),(.52,'091328','182133'),
                        (.58,'11273b','22a3b1'),(.72,'123043','80f8d9'),
                        (.84,'13162e','309499'),(.92,'151329','1f4852'),(.95,INK,'111832'),(1,INK,INK)]:
        row=[]
        for j in range(44):
            a=j*TAU/44
            x=xx+.0128*f*cos(a)
            up,down=line_at(x)
            y=min(up,max(down,yy+.0135*f*sin(a)))
            ray=.83+.10*cos(a*13)+.07*sin(a*17)
            row.append(out.pt(pos(x,y,.0022),mix(top,lower,((.57-.57*sin(a))**1.6)*ray)))
        rings.append(row)
    out.rows(rings,reverse=s>0)
    for dx,dy,rx,ry,c in [
        (-.0046,.0033,.0025,.0027,'fffdf4'),(-.0078,.0004,.0011,.0011,'c0edff'),
        (.0035,.002,.00083,.00090,'fff1cc'),(.0062,-.005,.0015,.0017,'edfff5'),
        (-.0031,-.0083,.0012,.00055,'9afbdd')]:
        orb(out,pos(xx+s*dx,yy+dy,.00286),(rx,ry,.00034),c,count=9,vsteps=4)
    # Lashes remain a full dark curved stroke while the eye closes.
    lash_start=len(out.verts)
    lashes=[]
    for j in range(33):
        t=j/16-1
        x=.045+.028*t
        up,_=lid(t)
        b=.0002+.00175*(1-t*t)**.53*(1+.89*t)+.0015*max(t,0)**4
        lashes.append((*pos(x,up,.0032),b,.00062))
    for j in range(1,8):
        f=j/7
        lashes.append((*pos(.073+.012*f,EYE_Y+.0038+.008*f**1.4,.0027),
                       .00178*(1-f)+.00005,.00042*(1-f)+.00004))
    tube(out,lashes,None,'1c1124')
    for x0,length in [(.049,.004),(.055,.005),(.060,.006),(.064,.0068),(.068,.0078),(.072,.008)]:
        y0=line_at(x0)[0]
        line(out,[(s*x0,y0,.00135),(s*(x0+length*.40),y0+.0028,.00090),
                  (s*(x0+length*.88),y0+length,.00007)],'241529',.00342,3,4)
    lower_start=len(out.verts)
    for x0 in [.063,.068,.071]:
        y0=line_at(x0)[1]
        line(out,[(s*x0,y0,.00045),(s*(x0+.003),y0-.0026,.00005)],'6a363b',.00255,3,4)
    def close(i,x,y,z):
        t=(abs(x)-.045)/.028
        rolled=EYE_Y+.002*t-.0040*(1-t*t)
        if i < lash_start or i >= lower_start:
            return x,rolled,face(x,rolled)-.0014
        # Preserve graphic lash thickness. Carry the wing with the outer corner.
        yy=rolled+.67*(y-line_at(abs(x))[0])
        return x,yy,face(x,yy)+.0018+(z-face(x,y)-.0032)*.45
    out.shapes['Blink']=close
