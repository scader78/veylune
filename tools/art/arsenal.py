"""Mio's weapon and shield attachments. Each mesh is local to the wrist pivot."""
from forge import *

GOLD = 'ffd575'
BRASS = 'bb7131'
LACQUER = '18162d'


def weapons(index):
    out = part('HandR', 'weapon_'+str(index),'metal')
    O = V((-.310,.890,.082))
    d = V([(-.53,.68,.49),(-.175,.92,.28),(-.60,.72,.30)][index]).normalized()
    u = d.cross(Z).normalized()
    v = u.cross(d)
    gem = ['fa3d39','40ffe7','99bfff'][index]
    def h(t, x=0, z=0):
        return O+d*t*(.967 if index==1 else 1)+u*x+v*z
    def handle(a,b,r,c):
        tube(out,[h(a),h(b)],r,c,segments=12,axis=v)
    handle(-.13,.127,.016,LACQUER)
    for j in range(13):
        a = -.119+j*.018
        handle(a,a+.007,.0163,BRASS if j%3==0 else '454166')
    for t in [-.14,.109]:
        handle(t,t+.024,.019,GOLD)
    orb(out,h(-.151),(.020,.027,.020),GOLD,axes=(u,d,v))
    orb(out,h(-.15,0,.018),(.010,.013,.006),gem,axes=(u,d,v))
    if index==0:
        handle(.117,.137,.053,BRASS)
        ring(out,h(.135),.050,.0045,GOLD,u=u,v=v)
        handle(.13,.183,.021,GOLD)
        # Laminate, blade ridge, cutting edge and the curved kissaki.
        rails=[[],[],[],[],[]]
        for j in range(19):
            t=j/18
            x=-.079*t*t
            width=.023*(1-.28*t)*(1-t**16)+.00015
            for seq,w,z in zip(rails,[-1,-.38,.68,1,-.38],[0,.006,.004,0,-.005]):
                seq.append(h(.166+t*.770,x+w*width,z*(1-t**12)))
        for j,c in enumerate(['fffbed','94b1d6','e5ecff','738bb2','e8eaff']):
            panel(out,rails[j],rails[(j+1)%5],c)
        tube(out,rails[0],.0015,'fffde6',segments=4)
        # Tassel
        tube(out,[h(-.14),h(-.139,-.043),h(-.182,-.056),h(-.198,.001)],.004,'d21928',smooth=4)
        tube(out,[(*h(-.191,-.005),.006),(*h(-.232,.0),.014),(*h(-.29,.018),.019)],None,'ee1920',smooth=3)
    elif index==1:
        handle(-.732,.693,.013,'146669')
        for t in [-.743,-.701,-.210,.215,.397,.431,.605,.632]:
            handle(t,t+.021,.016,GOLD)
        tube(out,[(*h(-.833),.0001),(*h(-.742),.025)],None,GOLD,axis=v,segments=6)
        tube(out,[(*h(.666),.023),(*h(.821),.081,.019),(*h(1.139),.0003)],None,'28d6c8',axis=v,segments=6)
        for s in [-1,1]:
            tube(out,[(*h(.65),.009),(*h(.738,s*.066),.024),
                      (*h(.820,s*.087),.018),(*h(.905,s*.070),.0001)],None,GOLD,axis=v,smooth=3)
        tube(out,[h(.703,0,.025),h(1.132)],.005,'d4ffff',axis=v)
        orb(out,h(.722,0,.030),(.028,.047,.012),gem,axes=(u,d,v))
    else:
        for s in [-1,1]:
            tube(out,[(*h(.14),.030),(*h(.168,s*.082),.038),
                      (*h(.239,s*.145),.023),(*h(.313,s*.162),.0007)],None,GOLD,axis=v,smooth=4)
        profile=[(.156,.064),(.251,.111),(.354,.092),(.717,.068),(.853,.046),(1.056,.001)]
        for s in [-1,1]:
            outer = [h(t,s*w) for t,w in profile]
            inner = [h(t,s*w*.29,.021) for t,w in profile]
            edge = [h(t,s*w*.84,.008) for t,w in profile]
            panel(out,outer,edge,'fff8e9')
            panel(out,edge,inner,'c2c8ff' if s>0 else '6e75bf')
            panel(out,inner,[h(t,0,.023) for t,w in profile],'4f469b')
            panel(out,outer,[h(t,0,-.018) for t,w in profile],'969ddd')
            tube(out,outer,.003,'fcdf7a',segments=5)
        tube(out,[h(.179,0,.026),h(.798,0,.024),h(1.02)],.007,gem,axis=v)
        crescent(out,h(.214,0,.054),.055,GOLD,-.35,.52)
        orb(out,h(.21,0,.034),(.043,.051,.015),gem,axes=(u,d,v))


def shields(index):
    out = part('HandL','shield_'+str(index),'metal')
    O = V((.388,.941,.145))
    w = V((.55,0,.835)).normalized()
    u, v = Y.cross(w), Y
    def p(x,y,z):
        return O+u*x+v*y+w*z
    # Continuous grip and two brackets connect the fist to the boss.
    tube(out,[(.312,.840,.082),(.312,.949,.082)],.014,LACQUER)
    for h in [-.055,.055]:
        tube(out,[(.312,.893+h,.082),p(0,h-.044,-.020),p(0,h-.044,.046)],.008,BRASS)
    if index==0:
        tube(out,[(*p(0,0,-.030),.132),(*p(0,0,-.016),.165),(*p(0,0,.012),.169),
                  (*p(0,0,.032),.129),(*p(0,0,.050),.062)],None,'222249',segments=40,axis=Y)
        for r,th,z in [(.169,.009,.004),(.149,.004,.029),(.108,.003,.040),(.056,.005,.051)]:
            ring(out,p(0,0,z),r,th,GOLD,n=40,u=u,v=v)
        for i in range(12):
            a=TAU*i/12
            orb(out,p(.129*sin(a),.129*cos(a),.035),(.007,.007,.006),GOLD,8,4)
        orb(out,p(0,0,.055),(.047,.047,.026),'93243d',14,8,axes=(u,v,w))
        for j in range(4):
            d=u*cos(pi*.5*j)+v*sin(pi*.5*j)
            tube(out,[(*(p(0,0,.057)+d*.035),.012),(*(p(0,0,.045)+d*.099),.0001)],None,GOLD,segments=5)
    else:
        # Leaf profile and kite profile have different outline topology.
        profile=[(-.230,.0002),(-.158,.095),(-.077,.129),(.063,.156),(.145,.110),(.208,.068),(.293,.0001)] if index==1 else [
            (-.295,.001),(-.144,.155),(.031,.211),(.156,.201),(.185,.131),(.205,.087),(.251,.0001)]
        def width_at(y):
            for (a,w),(b,v) in zip(profile,profile[1:]):
                if y<=b:
                    return w+(v-w)*(y-a)/(b-a)
            return .0001
        def emblem(f,y,d=.003):
            k=abs(f)
            return p(width_at(y)*f,y,.065-.039*min(1,k/.82)-.026*max(0,(k-.82)/.18)+d)
        for s in [-1,1]:
            t1=[p(s*r,h,.0) for h,r in profile]
            t2=[p(s*r*.82,h,.026) for h,r in profile]
            t3=[p(0,h,.065) for h,r in profile]
            panel(out,t1,t2,'c3faea' if index==1 else 'fff8e3')
            panel(out,t2,t3,('167562' if s>0 else '1ba692') if index==1 else ('d0d5ef' if s>0 else 'fffff2'))
            panel(out,t1,[p(0,h,-.018) for h,r in profile],'285451' if index==1 else '464166')
            tube(out,t1,.010,GOLD,segments=7)
            tube(out,t2,.004,'ae7933',segments=6)
            if index==1:
                for j in range(3):
                    tube(out,[emblem(s*.71*k/5,-.128+.084*j+.090*k/5)
                              for k in range(6)],.005,GOLD,segments=6)
            else:
                # The moon shield has seven fluted enamel bands and raised star rivets.
                for j in range(3):
                    tube(out,[emblem(s*(.07+k*.073),-.214+.037*j+k*.011)
                              for k in range(9)],.004,GOLD,segments=5)
                for j in range(4):
                    orb(out,emblem(.86*s,-.110+.084*j,.005),(.007,.007,.007),GOLD,8,4)
        tube(out,[p(0,profile[0][0],.065),p(0,profile[-1][0],.065)],.006,GOLD)
        orb(out,p(0,.035,.065),(.042,.071,.021),'1cedd2' if index==1 else '886cf3',10,6,axes=(u,v,w))
        if index==2:
            for r,t,c in [(.101,.009,GOLD),(.083,.003,'8669bb')]:
                tube(out,[emblem(r*sin(k*TAU/32)/width_at(.029+r*cos(k*TAU/32)),
                                 .029+r*cos(k*TAU/32),.005) for k in range(33)],t,c,segments=6,axis=w,caps=False)


def build():
    for index in range(3):
        weapons(index)
        shields(index)
