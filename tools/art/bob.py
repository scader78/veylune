"""A side-parted midnight bob. Each tapered ribbon has a hand-shaded cross section."""
from forge import *
from math import asin

DARK='08091a'
MID='202443'
BLUE='626da8'
GOLD='ffca67'


def hair():
    crown=part('Head','MioCrown','hair')
    # The continuous underpainting follows the skull into the nape. The
    # top converges to a tiny capped ring, as the player sees it from above.
    rows=[]
    for j in range(19):
        f=j/18
        row=[]
        for k in range(72):
            a=k*TAU/72
            blend=min(1,max(0,(cos(a)-.47)/.5))
            line=1.564+.166*blend**.47+.005*cos(a*11)
            theta=asin((line-1.651)/.155)
            theta=theta*(1-f)+(pi/2-.002)*f
            h=1.651+.155*sin(theta)
            r=cos(theta) if theta>0 else 1+.058*sin(theta)
            radius=r*(1+.010*cos(17*a+2*f))
            point=(.017*f*f+.122*radius*sin(a),h,-.014+.148*radius*cos(a))
            paint=mix(DARK,MID,.33+.14*cos(a*39+f*2)+.24*max(0,cos(a)))
            row.append(crown.pt(point,paint))
        rows.append(row)
    crown.rows(rows)
    crown.faces.append(tuple(rows[-1]))
    for s,side in [(-1,'R'),(1,'L')]:
        hair=part('Bob'+side,'MioBob','hair')
        back_locks(s,hair)
        fringe(s,crown,hair)
    hairpin()


def lock(out,path,axis=Z,tone=.6,streak=False,steps=4,accent=0):
    """Fixed stroke boundaries and a narrow anisotropic glint that follows the strand."""
    pts=spline(path,steps)
    rows=[]
    for j,(x,y,z,w,d) in enumerate(pts):
        f=j/(len(pts)-1)
        p=V((x,y,z))
        delta=(V(pts[min(len(pts)-1,j+1)][:3])-V(pts[max(0,j-1)][:3])).normalized()
        u=delta.cross(axis).normalized()
        v=u.cross(delta).normalized()
        row=[]
        for k in range(14):
            a=TAU*k/14
            q=sin(a)
            volume=cos(a)
            p2=p+u*(q*max(.0001,w))+v*(volume*max(.00015,d))
            # The band follows the implied key light from high above screen left.
            t=p2[1]+.009*sin(q*2+accent)+.016*p2[0]
            glint=exp(-((t-1.727)/.014)**2)
            tip=exp(-((t-1.574)/.021)**2)
            rays=.5+.18*sin(8*a+2*f+accent)+.16*sin(6*a)+.16*cos(3*a-f)
            c=mix(DARK,MID,(.58+.37*tone+.22*sin(a+accent))*max(0,volume)*rays)
            sheen=(.24*glint+.08*tip)*(.24+.76*tone)*max(0,volume)*rays
            c=mix(c,BLUE,sheen)
            row.append(out.pt(p2,c))
        rows.append(row)
    out.rows(rows,caps=True)
    if streak:
        shine=0 if tone<.35 else .6
        # Secondary flyaway picks out a fine edge along the crest.
        strand=[]
        for j in range(1,len(pts)-1,2):
            x,y,z,w,d=pts[j]
            f=j/(len(pts)-1)
            tangent=(V(pts[j+1][:3])-V(pts[j-1][:3])).normalized()
            u=tangent.cross(axis).normalized()
            v=u.cross(tangent)
            a=.36*sin(f*3+accent)+.27
            p=V((x,y,z))+u*(w*sin(a))+v*(d*cos(a)+.00024)
            strand.append((*p,.00006+.00047*sin(f*pi)))
        if len(strand)>2:
            tube(out,strand,None,
                 lambda p,a,f:mix('1e2344','687bbe',(.2+.55*shine)*sin(f*pi)**2),segments=4)


def back_locks(s,hair):
    # Loose sections overlap like roof shingles. Their tips turn in toward
    # the jaw in front, rise above the nape at the back, and never trail down.
    for i in range(9):
        k=i+s*.12
        a=1.016+i*.256
        drift=.08*sin(i*3.7+s)
        height=1.518+.032*(a-1.01)/2.1+.010*cos(5*k)
        axis=V((s*sin(a),.06,cos(a)))
        def p(r,h,turn,w,d,part=0):
            return (part+s*r*sin(a+turn),h,-.014+1.13*r*cos(a+turn),w,d)
        lock(hair,[
            p(.014,1.802,-.11,.007,.004,.014),
            p(.069,1.788,-.13,.018,.008,.010),
            p(.110,1.747,-.04+drift,.023,.010,.003),
            p(.131,1.681,.03+drift,.026,.009),
            p(.137+.006*cos(k),1.618,.04+drift,.026,.009),
            p(.132+.008*sin(k),1.574,.005,.025,.008),
            p(.116,height+.014,-.121,.014,.005),
            p(.089,height,-.32+drift,.00018,.00019)
        ],axis,.52+.35*cos(4*k),i%2==0,3,k)
        if i in (1,3,6,7):
            # A thinner separated curl overlaps each mass, with a deliberate
            # offset at the tip to catch rim light in a three-quarter view.
            path=[p(.074,1.792,-.17,.001,.001,.012),p(.123,1.738,-.19,.008,.004),
                  p(.142,1.652,-.065,.010,.004),p(.149,1.600,-.005,.009,.0035),
                  p(.133,1.548,-.1,.006,.003),p(.097,height-.005,-.36,.00015,.00013)]
            lock(hair,path,axis,.72,True,3,2*k)
    wisps=[
      [(s*.120,1.704,.016,.0002),(s*.143,1.649,.021,.00066),
       (s*.154,1.592,.019,.00063),(s*.129,1.534,.044,.00008)],
      [(s*.121,1.675,-.064,.0003),(s*.148,1.610,-.060,.0007),
       (s*.132,1.55,-.032,.0006),(s*.091,1.524,-.009,.00008)],
      [(s*.087,1.618,-.119,.0003),(s*.107,1.580,-.112,.00069),
       (s*.110,1.541,-.066,.00015)],
    ]
    for i,path in enumerate(wisps):
        tube(hair,path,None,['322f58','493c60','1a203d'][i],smooth=7,segments=4)


def fringe(s,crown,hair):
    # Segmented side sweeps. One side is loosely pinned behind the crescent.
    path=[(.020,1.797,.019,.005,.002),
          (s*.050+.015,1.777,.081,.019,.009),
          (s*.085+.008,1.735,.094,.026,.009),
          (s*.110,1.680,.072,.025,.010),
          (s*.113,1.618,.071,.021,.013),
          (s*.109,1.569,.068,.023,.012),
          (s*.093,1.533,.083,.016,.008),
          (s*.063,1.523,.098,.0002,.0001)]
    lock(hair,path,V((s*.58,0,.82)),.57,True,4,s)
    # Slim, curling face-framing locks instead of a uniform curtain.
    end=1.576 if s>0 else 1.547
    lock(hair,[
        (s*.086,1.722,.091,.003,.002),
        (s*.098,1.679,.101,.011,.005),
        (s*.099,1.633,.102,.009,.004),
        (s*.086,1.603,.109,.006,.003),
        (s*.062,end+.009,.120,.003,.0012),
        (s*.047,end+.013,.120,.0001,.00015),
    ],Z,.75,True,4,1)
    lock(hair,[
        (s*.106,1.693,.086,.002,.002),
        (s*.109,1.639,.092,.006,.0038),
        (s*.102,1.590,.092,.004,.003),
        (s*.072,1.563,.109,.0001,.0001),
    ],Z,.72,False,4,2)
    # Parting flows to the left at the fringe, with wispy ends and differing lengths.
    if s<0:
        locks=[
            [(.024,1.746,.107,.003,.002),(.004,1.748,.122,.014,.007),
             (-.017,1.730,.133,.016,.007),(-.037,1.701,.138,.014,.007),
             (-.061,1.676,.128,.009,.004),(-.093,1.656,.101,.0002,.0002)],
            [(.024,1.760,.092,.003,.002),(-.008,1.759,.116,.013,.007),
             (-.040,1.734,.126,.017,.007),(-.066,1.700,.115,.017,.006),
             (-.094,1.680,.103,.011,.004),(-.136,1.663,.060,.0001,.0002)],
            [(.021,1.786,.058,.003,.001),(-.016,1.785,.093,.018,.007),
             (-.059,1.755,.108,.023,.008),(-.098,1.710,.094,.017,.008),
             (-.115,1.684,.064,.009,.005),(-.124,1.634,.044,.0001,.0002)],
            [(.019,1.749,.116,.002,.002),(.003,1.733,.134,.006,.003),
             (-.002,1.695,.141,.0042,.002),(-.016,1.671,.133,.0026,.0015),
             (-.033,1.661,.123,.0001,.0001)],
        ]
    else:
        locks=[
            [(.019,1.746,.111,.003,.002),(.041,1.740,.123,.010,.005),
             (.065,1.709,.120,.011,.006),(.079,1.683,.110,.007,.004),
             (.102,1.661,.092,.0002,.0002)],
            [(.018,1.754,.099,.003,.002),(.042,1.754,.114,.014,.007),
             (.069,1.738,.105,.020,.008),(.095,1.704,.091,.016,.007),
             (.122,1.678,.063,.0001,.0002)],
            [(.012,1.779,.073,.003,.002),(.043,1.779,.090,.013,.009),
             (.073,1.760,.094,.017,.007),(.108,1.730,.072,.017,.007),
             (.128,1.715,.036,.0001,.0002)],
            [(.018,1.749,.108,.003,.001),(.025,1.729,.128,.004,.002),
             (.033,1.700,.132,.0023,.001),(.023,1.679,.130,.0001,.0001)],
        ]
    for i,path in enumerate(locks):
        lock(crown,path,Z,.40+.18*i,True,5,i*3)
    strands=[
        [(.018,1.746,.120,.00028),
         ((.039 if s>0 else -.012),1.728,.141,.00080),
         ((.045 if s>0 else -.035),1.699,.141,.00060),
         ((.062 if s>0 else -.069),1.679,.131,.00025)],
        [(s*.080,1.684,.097,.00029),(s*.092,1.652,.106,.00088),
         (s*.084,1.605,.112,.00067),(s*.064,1.592,.126,.00014)],
        [(s*.103,1.657,.097,.00045),(s*.111,1.606,.095,.00093),
         (s*.091,1.562,.093,.00070),(s*.064,1.552,.104,.00012)],
    ]
    for i,path in enumerate(strands):
        tube(hair if i else crown,path,None,'151630',segments=5,smooth=8)


def hairpin():
    # Gold crescent, tiny pearl, graduated chain and a flared scarlet silk tassel.
    pin=part('Head','MioMoon','metal')
    center=V((.110,1.716,.113))
    crescent(pin,center,.029,GOLD,-.84,.50)
    crescent(pin,center+Z*.0031,.027,'f5a632',-.84,.19)
    orb(pin,(.104,1.699,.120),(.004,.004,.003),'ffefd1',10,5)
    orb(pin,(.117,1.693,.114),(.005,.006,.005),GOLD,10,5)
    tube(pin,[(.117,1.693,.114),(.130,1.671,.102),(.136,1.657,.098)],.0012,'b8782a',smooth=4)
    for i in range(3):
        orb(pin,(.121+.006*i,1.685-.010*i,.110-.0045*i),(.0035,.004,.0035),GOLD,8,5)
    ring(pin,(.125,1.677,.107),.006,.0012,GOLD,n=12)
    tassel=part('Head','MioCrown','hair')
    path=[(.134,1.663,.099,.0045),(.138,1.651,.094,.006),(.148,1.629,.087,.012),
          (.162,1.607,.077,.017)]
    tube(tassel,path,None,lambda p,a,f:mix('930e29','ff2823',.45+.38*cos(7*a+f)+.14*cos(a)),
         segments=19,smooth=4)
    for i in range(6):
        a=i/5*2.2-1.0
        pts=[(x+r*sin(a),y+.002*sin(a),z+r*cos(a),.0006+.0003*sin(a*4)) for x,y,z,r in path]
        tube(tassel,pts,None,'d32e20' if i%2 else 'f76639',segments=4,smooth=3)
    orb(pin,(.137,1.654,.096),(.008,.005,.007),GOLD)
    orb(pin,(.135,1.661,.099),(.005,.004,.005),'bf1627')
