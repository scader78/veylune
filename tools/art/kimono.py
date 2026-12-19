"""Cut, collar, sleeves and bracers of Mio's three costumes."""
from forge import *
from brocade import motif, sprig, strip, stalk

# Neckline references the very same contour as the permanent torso.
CHEST = [(1.258,.116,.078,0),(1.310,.141,.089,.007),
         (1.345,.149,.089,.005),(1.380,.162,.082,.002),
         (1.402,.164,.074,0),(1.418,.147,.066,0),
         (1.437,.112,.058,-.001),(1.454,.070,.050,-.001),
         (1.469,.050,.047,-.002),(1.494,.048,.045,-.003),
         (1.521,.049,.045,-.005),(1.570,.056,.048,-.006)]


def sample(profile, h):
    for a,b in zip(profile,profile[1:]):
        if h <= b[0]:
            f = max(0,(h-a[0])/(b[0]-a[0]))
            return tuple(x+(y-x)*f for x,y in zip(a[1:],b[1:]))
    return profile[-1][1:]


def jacket(index, palette):
    base, glow, ivory, gold, band, motif_color = palette
    out = part('Core', 'outfit_'+str(index))
    cut = [(1.05,.118,.085,0),(1.125,.124,.087,.002),
           (1.179,.136,.094,.009),(1.226,.148,.106,.019),
           (1.283,.167,.120,.028),(1.322,.170,.113,.024),
           (1.364,.171,.103,.014),(1.399,.183,.090,.003),
           (1.420,.179,.081,.001),(1.439,.138,.070,0),
           (1.450,.090,.062,0),(1.470,.065,.057,0)]
    def top(a):
        return 1.336+.117*sin(min(pi*.5,abs(a)*1.045))+.013*max(0,min(1,(abs(a)-1.7)*.94))
    def front(a,h,off=0):
        w,d,z = sample(cut,h)
        proximity = max(0,min(1,1-(top(a)-h)/.048))
        if proximity:
            u,v,q = sample(CHEST,h)
            w+=proximity*(u-w+.002)
            d+=proximity*(v-d+.002)
            z+=proximity*(q-z)
        wave = (.00165*sin(22*a+h*12)+.00065*cos(18*a-h*17))*(1-proximity)
        # The jacket tucks inside the sash when the torso twists.
        cinch = 1-.22*min(1,max(0,(1.192-h)/.051))
        return (sin(a)*(w+wave+off)*cinch,h,(z+cos(a)*(d+off+wave))*cinch)
    fabric=[]
    for j in range(29):
        row=[]
        for k in range(80):
            a=(k/40-1)*pi
            h=1.05+(top(a)-1.05)*j/28
            fold= .27+.18*sin(19*a+h*6)+.11*cos(8*a)+.065*cos(19*a-h*38)
            row.append(out.pt(front(a,h),mix(base,glow,fold)))
        fabric.append(row)
    out.rows(fabric)
    # Continuous layered collar. Right-hand layer tucks behind the left at the cross.
    for s in [-1,1]:
        def lapel(t,v,off=0):
            a = pi-(pi+(-.018 if s<0 else 1.10))*t
            h = top(a) if a>=0 else top(0)+a*(.134-.036*a)
            # The underfold meets the torso. Use a slight raised piping along the edge.
            return front(a*s, h-v, (.00185 if s<0 else .005)+off+.001*sin(v*86))
        strip(out,lapel,0,.031,lambda t,v:mix(ivory,gold,.06+.14*v),64,3,reverse=s<0)
        strip(out,lambda t,v:lapel(t,v,.0013),.002,.004,gold,62,reverse=s<0)
        strip(out,lambda t,v:lapel(t,v,.0014),.0265,.029,gold,62,reverse=s<0)
        strip(out,lambda t,v:lapel(t,v,.0012),.030,.035,base,62,reverse=s<0)
        strip(out,lambda t,v:lapel(t,v,.001),.035,.045,
              mix(glow,gold,.12),62,reverse=s<0)
        strip(out,lambda t,v:lapel(t,v,.0012),.043,.045,gold,62,reverse=s<0)
        # Narrow woven herringbone inside the pale band.
        for j in range(20):
            t=.511+j*.0235
            def herring(u,v,d):
                return lapel(t+u,.015+v,.0018+d)
            stalk(out,herring,[(-.008,0),(0,-.006),(.008,0),(0,.006),(-.008,0)],
                  mix(ivory,gold,.39),.00095,1)
    def sprout(x,y,d):
        return front(.601+x/.169,1.274+y,.0033+d)
    sprig(out,index,sprout,motif_color,.74)
    def left(x,y,d):
        return front(-.62+x/.169,1.30+y,.0034+d)
    motif(out,index,left,-.003,.004,.021,-.74,motif_color)
    motif(out,index,left,-.016,-.037,.012,-.18,gold)
    # Jade's draped half mantle, silver's closed court collar.
    if index==1:
        def scarf(a,t,off=0):
            f=.5+.5*cos(a)
            return ((.065+t*.147+off)*sin(a),
                    1.494-t*(.113+.048*f+.046*sin(a)+.014*cos(4*a))+.004*sin(5*a+t*3),
                    (.061+t*.077+off)*cos(a)-.005+t*f*.009)
        rows=[]
        for j in range(11):
            t=j/10
            rows.append([out.pt(scarf(a,t),mix(base,glow,.4+.26*sin(3*a+t*12)))
                         for a in (i*TAU/52 for i in range(52))])
        out.rows(rows,reverse=True)
        for t,shade,w in [(0,ivory,.003),(.89,motif_color,.002),(.993,gold,.004)]:
            tube(out,[scarf(i*TAU/52,t,.002) for i in range(53)],w,shade,segments=5,axis=Y,caps=False)
        orb(out,(-.095,1.402,.113),(.024,.029,.013),gold)
        orb(out,(-.095,1.403,.123),(.013,.020,.009),'1c8e88')
    if index==2:
        # Match the actual sloping neckline. A full solid cylinder would stick
        # through the back of the white outer coat during the overhead view.
        collar=[]
        for j in range(15):
            row=[]
            t=j/14
            for k in range(80):
                a=(k/40-1)*pi
                low=top(a)-.011
                h=low+(1.499-low)*t
                w,d,z=sample(CHEST,h)
                border=.004+.003*max(0,(h-1.466)/.033)
                row.append(out.pt(((w+border)*sin(a),h,z+(d+border)*cos(a)),ivory))
            collar.append(row)
        out.rows(collar)
        # A gilt moon and embroidered rays just below the collar, easy to read from behind.
        def crest(x,y,d=0):
            return front(pi-x/.168,1.323+y,.004+d)
        for i in range(2):
            r=.046-i*.007
            tube(out,[crest(r*sin(k*TAU/30),r*cos(k*TAU/30),.001)
                      for k in range(31)],.0023 if not i else .0011,gold,
                 axis=Z,segments=4,caps=False)
        for k in range(4):
            motif(out,2,crest,.057*sin(k*pi*.5),.057*cos(k*pi*.5),.008,k*pi*.5,gold)
        motif(out,2,crest,0,0,.032,0,motif_color)
        for h,r,d in [(1.472,.066,.059),(1.493,.061,.056)]:
            ring(out,(0,h,0),r,.0026,gold,n=28,u=X,v=Z,ratio=d/r)
        crescent(out,(0,1.457,.062),.020,gold)
        orb(out,(0,1.456,.071),(.007,.011,.004),'b390ec')
        for s in [-1,1]:
            tube(out,[(0,1.457,.061),(s*.028,1.463,.060),
                      (s*.048,1.473,.041),(s*.063,1.480,.020)],.0017,gold,segments=5,smooth=3)
    for s,name in [(-1,'R'),(1,'L')]:
        sleeve(index,palette,s,name)


def sleeve(index,palette,s,name):
    base,glow,ivory,gold,band,motif_color=palette
    arm = part('Arm'+name,'outfit_'+str(index))
    elbow = part('Elbow'+name,'outfit_'+str(index))
    length=[.239,.174,.252][index]
    width=[.111,.084,.079][index]
    pivot=V((s*.172,1.405,0))
    axis=V((s*.280,-.958,.056)).normalized()
    outward=V((s*.958,.28,0)).normalized()
    forward=V((0,.059,1)).normalized()
    profile=[(-.171,.009),(-.147,.033),(-.085,.056),(.053,.075),
             (.24,.077),(.48,width*.79+.007),(.67,width*.84),(.93,width),(1,width)]
    def surface(a,f,off=0):
        w,=sample(profile,f)
        flare=max(0,f)**1.7
        fold=(.002+.003*flare)*sin(7*a+f*1.4)+.002*cos(4*a-3*f)
        width=w+off+fold
        center=pivot+axis*(length*f)
        hem=.007*sin(3*a)+.003*sin(8*a)
        center+=axis*flare*(hem+[.042,.011,.016][index]*max(0,-cos(a))**2)
        return center+outward*width*sin(a)+forward*width*cos(a)
    shape=[(-.171,base),(-.147,glow),(-.085,glow),(.023,base),(.13,base),
           (.24,base),(.36,base),(.48,base),(.59,base),(.69,base),
           (.77,base),(.81,gold),(.825,gold),(.84,base),(.92,base),(.94,gold),
           (.968,gold),(.976,ivory),(1,ivory),(1.013,ivory)]
    rows=[]
    count=30
    for f,clr in shape:
        row=[]
        for j in range(count):
            a = j*TAU/count
            shade = .32+.21*sin(7*a+f*1.4)+.12*cos(3*a-f*5)
            tone=mix(base,glow,shade) if clr==base else clr
            row.append(arm.pt(surface(a,f),tone))
        rows.append(row)
    # The cuffs have a turned edge and a shadowed interior, with no cap across the wrist.
    for f,delta,clr in [(1.012,-.008,ivory),(.97,-.009,ivory),(.83,-.008,base),(.5,-.008,base)]:
        rows.append([arm.pt(surface(i*TAU/count,f,delta),mix(clr,base,.2)) for i in range(count)])
    arm.rows(rows,reverse=s>0)
    def embroidery(x,y,d):
        return surface(.435+x/.080,.49-y/length,.0037+d)
    sprig(arm,index,embroidery,motif_color,[.83,.58,.75][index],1)
    def midnight(x,y,d):
        return surface(2.15+x/.093,.43-y/length,.003+d)
    sprig(arm,index,midnight,motif_color,.64,-1)
    a=-.125
    moon=surface(a,.278,.006)
    crescent(arm,moon,.021,gold,-.69*s,.39)
    # Lacquered bracers with inlaid thread and a folded border at both ends.
    b=V((s*.307,.940,.061))
    e=V((s*.252,1.152,.012))
    pts=[(0,.033),(.10,.035),(.37,.044),(.65,.049),(.94,.048),(1,.047)]
    tube(elbow,[(*b.lerp(e,f),r) for f,r in pts],None,
         lambda p,a,t:mix(base,glow,.31+.15*cos(8*a)),segments=18)
    for f,r,h,shade in [(0,.034,.054,gold),(.075,.036,.09,ivory),(.153,.0385,.172,gold),
                        (.855,.049,.873,ivory),(.902,.050,.99,gold)]:
        tube(elbow,[(*b.lerp(e,f),r),(*b.lerp(e,h),r+.0008)],None,shade,segments=18,caps=False)
    for sign in (-1,1):
        tube(elbow,[b.lerp(e,.23)+Z*.042,b.lerp(e,.48)+Z*.048+X*(sign*.014),
                    b.lerp(e,.77)+Z*.051],.0018,gold,segments=4)
    orb(elbow,b.lerp(e,.49)+Z*.049,(.007,.012,.004),motif_color,8,5)
    if index==2:
        # Three overlapping lamellae with folded gilt rims.
        for j in range(3):
            P=pivot+s*X*(.026+j*.009)+Y*(.034-j*.029)
            orb(arm,P,(.090-j*.004,.029,.084-j*.002),ivory if j!=1 else base,count=18,vsteps=6)
            ring(arm,P,.089-j*.004,.004,gold,n=20,u=X,v=Z,ratio=.94)
        orb(arm,pivot+s*X*.044+Y*.009+Z*.087,(.017,.025,.009),'a478df',10,5)
