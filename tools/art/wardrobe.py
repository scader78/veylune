"""Three distinct costumes fitted to the same rig."""
from forge import *

# Ground cloth, highlight, lining, edge, band, embroidery
PALETTES = [
    ('181937','403763','f9e3c0','ffc458','b41728','ffc76a'),
    ('074046','137979','94dfbe','c9efd7','15394f','8af1cd'),
    ('e4e3fe','fff7dc','292551','e1a13c','572f73','ad638a'),
]


from kimono import jacket
from brocade import motif,sprig,strip,stalk


def skirts(index,palette):
    base, glow, ivory, gold, band, motif_color = palette
    out = part('Skirt','outfit_'+str(index),'satin' if index==2 else 'silk')
    folds = [17,13,19][index]
    def drape(a,f,outer=0):
        swell=sin(min(1,max(0,f)*2.12)*pi*.5)
        r=.135+.043*swell+f*(.091+index*.014)
        d=.084+.030*swell+f*(.104+index*.019)
        ripple=(sin(folds*a+f*1.4)*.010+sin((folds-5)*a)*.006)*f
        length=[.353,.320,.386][index]+(.5-.5*cos(a))*[.135,.300,.389][index]
        edge=.026*sin(3*a+.7)+.012*sin(7*a)+.010*sin(4*a-f*.3)
        if index==1:
            edge+=.062*sin(a+.28)
        if index==2:
            edge-=.014*cos(6*a)
        return ((r+ripple+outer)*sin(a),1.055-length*f+edge*f*f,
                (d+ripple+outer)*cos(a)-f*.010)
    def grade(a,f):
        return mix(base,glow,.36+.21*cos(folds*a+f*1.4)+.14*sin(a*6)+.08*cos(2*a+f*10))
    # Continuous bands share the cloth's fold topology to avoid z-fighting at the hem.
    rows=[]
    count=88
    for f,shade in [(0,None),(.10,None),(.2,None),(.30,None),(.4,None),(.5,None),
                    (.60,None),(.7,None),(.8,None),(.856,None),(.866,gold),(.871,gold),
                    (.88,None),(.930,None),(.936,ivory),(.979,ivory),(.984,gold),
                    (.994,gold),(1,base)]:
        row=[]
        for i in range(count):
            a=i*TAU/count
            row.append(out.pt(drape(a,f),shade or grade(a,f)))
        rows.append(row)
    out.rows(rows,reverse=True)
    # A flowing overlapping panel. Every point follows the same pleats as the underlayer.
    def apron(u,f,off=0):
        lo=[-.84+f*.64,-.64+f*.87,-.36-f*.058][index]
        hi=[.12+f*.44,.18+f*.82,.36+f*.058][index]
        a=lo+(hi-lo)*u
        f*=([1.121-.144*u,1.012+.32*u,1.159-.092*abs(2*u-1)][index])
        return drape(a,f,.009+off+.003*sin(u*pi))
    rows=[]
    for j in range(18):
        f=j/17
        row=[]
        for i in range(14):
            u=i/13
            shade=mix(base,glow,.43+.29*sin(i*.97+j*.24))
            row.append(out.pt(apron(u,f),shade))
        rows.append(row)
    out.rows(rows,closed=False,reverse=True)
    for a,b,c in [(0,.017,gold),(.031,.042,ivory),(.96,.97,ivory),(.98,1,gold)]:
        strip(out,lambda f,u:apron(u,f,.0024),a,b,c,19,reverse=True)
    for a,b,c in [(.95,.961,gold),(.977,1,ivory)]:
        strip(out,lambda u,f:apron(u,f,.0021),a,b,c,20)
    # Climbing silver starflowers, a willow, or ginkgo. Scatter individual leaves around the hem.
    def panel_point(x,y,d):
        return apron(.50+x/.18,.612-y/.345,.006+d)
    sprig(out,index,panel_point,motif_color,.95)
    for j in range(19):
        theta=.746+j*(TAU-1.65)/18
        if index==1 and theta<1.14:
            continue
        scale=.015+.010*sin(j*pi*.62)**2
        def hem(x,y,d):
            return drape(theta+x/.246,.791-y/.410,.006+d)
        motif(out,index,hem,0,0,scale,.9*cos(j*1.8),gold if j%3 else motif_color)
    for side in [-1,1]:
        def side_point(x,y,d):
            return drape(side*1.4+x/.21,.57-y/(.445+index*.09),.0056+d)
        sprig(out,index,side_point,motif_color,1.06,side)
    def bend(i,x,y,z):
        # Raise and open the front for bent knees. Pull the train out behind the calves.
        fall=max(0,1.034-y)
        front=max(-1,min(1,z/.152))
        lift=.34*max(0,front)+.24*max(0,-front)
        return x*(1+min(fall,.45)*.2), y+fall*lift, z+fall*front*(.51 if z>0 else .28)
    out.shapes['Bend']=bend
    obi(index,palette)


def obi(index,palette):
    base, glow, ivory, gold, band, jewel = palette
    out=part('Hip','outfit_'+str(index),'satin')
    profile=[(1.000,.177,.122),(1.015,.174,.119),(1.049,.156,.106),
             (1.103,.141,.101),(1.133,.146,.103),(1.164,.149,.111),(1.179,.153,.113)]
    loft(out,profile,lambda p,a,i:mix(band,glow,.06+.046*sin(7*a+i*1.2)),44)
    for h,r,d,c,t in [(1.006,.177,.123,gold,.003),(1.022,.172,.118,ivory,.0016),
                      (1.051,.157,.108,base,.004),(1.119,.146,.104,base,.004),
                      (1.162,.151,.113,ivory,.0018),(1.175,.154,.115,gold,.0035)]:
        ring(out,(0,h,0),r,t,c,n=40,u=X,v=Z,ratio=d/r)
    # Woven sash. Opposite helical strands wrap the obi instead of floating over it.
    for j in range(2):
        points=[]
        for i in range(111):
            a=TAU*i/110
            wave=36*a+j*pi
            points.append(((.154+.0025*cos(wave))*sin(a),1.086+.0033*sin(wave),
                           (.110+.0025*cos(wave))*cos(a)))
        tube(out,points,.0036,gold if j==0 else jewel,segments=4,caps=False,axis=Y)
    bow(out,index,palette,False)
    orb(out,(0,1.086,.153),(.027,.031,.019),base)
    if index==0:
        crescent(out,(0,1.087,.172),.024,gold,-.55,.47)
        orb(out,(.005,1.096,.174),(.007,.007,.004),'77efed',8,5)
    elif index==1:
        for s in [-1,1]:
            tube(out,[(0,1.058,.170,.001),(s*.014,1.078,.173,.005),
                      (s*.016,1.098,.170,.004),(0,1.116,.168,.0004)],None,gold,segments=5,smooth=3)
        orb(out,(0,1.087,.172),(.010,.019,.006),'35d7b3',8,5)
    else:
        ring(out,(0,1.086,.174),.025,.0038,gold,n=20,ratio=1.2)
        orb(out,(0,1.087,.174),(.013,.022,.007),'a872f6',8,5)
    tie=part('Tie','outfit_'+str(index),'satin')
    bow(tie,index,palette,True)
    for s in [-1,1]:
        length=[.388,.532,.587][index]+.076*(s+1)
        reach=[.288,.324,.307][index]
        def tail(f,t,d=0):
            spread=sin(min(1,f*1.24)*pi*.5)
            x=s*(.017+spread*reach+.033*sin(f*6.1))
            z=-.130-.080*spread-.124*f*f-.027*sin(8*f)
            y=1.110-length*f+.029*sin(f*6.0)
            width=(.030+.018*spread)*t
            twist=1.2*f+.35*cos(f*5)
            return (x+width*cos(twist),y+.19*width+.044*abs(t)*f**12,
                    z+width*sin(twist)+.008*t*t-d)
        strip(tie,tail,-1,1,lambda f,t:mix(band,glow,.18+.10*cos(t*8+f*5)),24,5)
        for t in [-1,1]:
            tube(tie,[tail(i/24,t) for i in range(25)],.0021,gold,segments=4)
        for a,b,c in [(.87,.88,gold),(.92,.95,ivory),(.983,1,gold)]:
            strip(tie,lambda t,f:tail(f,t*2-1,.0018),a,b,c,10)
        def stitch(x,y,d):
            return tail(.785-y/length,x/.042,.003+d)
        motif(tie,index,stitch,0,0,.029,.32*s,gold)


def bow(out,index,palette,back):
    base,glow,ivory,gold,band,jewel=palette
    depth=-1 if back else 1
    center=1.111 if back else 1.086
    reach=.175 if back else [.110,.083,.093][index]
    for s in [-1,1]:
        def wing(u,t,d=0):
            wave=sin(u*pi)
            w=.012+u*.030+.013*wave
            h=w*t*(1.43 if back else 1)
            x=(.003+reach*u+.006*(1-t*t)*u)*s
            y=center+h+.014*u+(.026*u if back else 0)
            z=.114+wave*.014+.011*t*t+.017*(1-u)+.005*cos(t*6+u*3)+d
            if back:
                z+=.026
            return x,y,z*depth
        strip(out,wing,-1,1,lambda u,t:mix(band,glow,.16+.13*cos(u*5+t*13)),9,8,reverse=(depth*s>0))
        strip(out,lambda u,t:wing(u,t,-.034*u),-1,1,mix(band,base,.35),8,4,reverse=(depth*s<0))
        for t in [-1,1]:
            strip(out,lambda u,v:wing(u,t*(1-v),.0014),0,.09,gold,8)
        tube(out,[wing(1,i/5-1) for i in range(11)],.0019,gold,segments=4)
        if not back:
            # Two free cord loops curve away from the obi knot.
            r=.032
            path=[(s*.013,center,.156),(s*.046,center+r,.149),
                  (s*.061,center+r*.67,.146),(s*.046,center,.149),
                  (s*.012,center-.003,.155)]
            tube(out,path,.0028,gold,segments=5,smooth=3)
    if back:
        orb(out,(0,center,-.155),(.042,.053,.042),band)
        crescent(out,(0,center,-.198),.027,gold,-.53,.36)


def build():
    for i,p in enumerate(PALETTES):
        jacket(i,p)
        skirts(i,p)
