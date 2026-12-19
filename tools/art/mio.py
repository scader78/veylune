"""Generate Mio and her interchangeable wardrobe with Blender 5.3 in background mode."""
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))

from forge import *
import portrait
import wardrobe
from kimono import CHEST
import arsenal


def rig():
    joint('Hip', (0, .943, 0))
    joint('Core', (0, 1.120, 0), 'Hip')
    joint('Head', (0, 1.635, 0), 'Core')
    joint('Tie', (0, 1.108, -.087), 'Hip')
    joint('Skirt', (0, 1.040, 0), 'Hip')
    for s, side in [(-1,'R'),(1,'L')]:
        joint('Bob'+side, (s*.080,1.696,0), 'Head')
        joint('Eye'+side, (s*.046,portrait.EYE_Y,0), 'Head')
        joint('Arm'+side, (s*.179,1.390,0), 'Core')
        joint('Elbow'+side, (s*.255,1.133,.015), 'Arm'+side)
        joint('Hand'+side, (s*.308,.932,.064), 'Elbow'+side)
        joint('Thigh'+side, (s*.094,.922,0), 'Hip')
        joint('Knee'+side, (s*.104,.505,.018), 'Thigh'+side)


def figure():
    chest = part('Core','MioBody','porcelain')
    loft(chest, [(h,w,d,0,z) for h,w,d,z in CHEST],
         lambda p,a,i:mix('ffdbc0','b96a63',min(.78,max(0,(p[1]-1.483)*10))),48)
    body = part('Hip','MioBody')
    loft(body,[(.852,.127,.086),(.931,.171,.106),(1.025,.136,.077),(1.13,.109,.074)],'19172c')
    for s,side in [(-1,'R'),(1,'L')]:
        arm = part('Arm'+side,'MioBody','porcelain')
        tube(arm,[(s*.179,1.399,0,.053),(s*.212,1.311,0,.050),
                  (s*.235,1.229,.01,.042),(s*.255,1.133,.015,.037)],None,portrait.SKIN,segments=14)
        fore = part('Elbow'+side,'MioBody','porcelain')
        tube(fore,[(s*.255,1.133,.015,.036),(s*.266,1.074,.024,.039),
                   (s*.289,.994,.050,.032),(s*.308,.923,.064,.024)],None,portrait.SKIN,segments=14)
        hand = part('Hand'+side,'MioHands','porcelain')
        orb(hand,(s*.312,.893,.067),(.029,.048,.031),portrait.SKIN)
        for i in range(4):
            h = .915-i*.017
            tube(hand,[(s*.328,h,.073),(s*.324,h,.095),(s*.311,h-.001,.103),
                       (s*.297,h-.002,.096),(s*.292,h-.002,.083)], .0096, 'ffcca9',segments=7,smooth=2)
        tube(hand,[(s*.302,.916,.048,.014),(s*.292,.920,.079,.013),
                   (s*.300,.910,.102,.012),(s*.310,.902,.103,.005)],None,portrait.SKIN,segments=8,smooth=3)
        thigh = part('Thigh'+side,'MioLeg')
        shin = part('Knee'+side,'MioBoot')
        # Opaque stretch silk underneath the detachable garments.
        loft(thigh,[(.484,.044,.042,s*.104,.017),(.522,.059,.059,s*.104,.015),
                    (.569,.061,.069,s*.102,.009),(.642,.073,.081,s*.100,.003),
                    (.770,.089,.098,s*.096,.001),(.859,.086,.094,s*.089,0),
                    (.943,.083,.090,s*.090,0)],
             lambda p,a,i:mix('231c33','40314a',.5+.45*cos(a*2)), 20)
        # High boots. Narrow ankle, shaped calf, bevelled sole and a separate heel.
        loft(shin,[(.085,.046,.054,s*.126,-.004),(.141,.037,.047,s*.123,-.014),
                   (.185,.036,.042,s*.121,-.019),(.246,.042,.052,s*.116,-.025),
                   (.329,.058,.065,s*.110,-.020),(.381,.061,.068,s*.108,-.014),
                   (.447,.053,.059,s*.104,.002),(.499,.056,.055,s*.104,.015),
                   (.533,.052,.054,s*.103,.015)],'18172c',20)
        for h,r,d in [(.125,.042,.052),(.482,.056,.058),(.519,.055,.057)]:
            ring(shin,(s*(.124 if h<.2 else .104),h,-.010 if h<.2 else .012),r,.0035,'d79745',n=20,u=X,v=Z,ratio=d/r)
        for layer in range(2):
            rings = [(.005,.052,.119,.055),(.017,.054,.121,.055),(.024,.052,.120,.055)] if not layer else [
                (.022,.052,.120,.056),(.045,.053,.121,.057),(.061,.052,.114,.053),
                (.081,.048,.082,.025),(.116,.043,.051,-.005),(.150,.040,.043,-.014)]
            loft(shin,[(h,w,d,s*(.126+z*.07),z) for h,w,d,z in rings],
                 '2b1d2b' if not layer else '16162a',24)
        for k in range(3):
            tube(shin,[(s*.087,.085+k*.014,.047-k*.010),
                       (s*.128,.083+k*.014,.095-k*.015),
                       (s*.161,.085+k*.014,.050-k*.009)],.003,
                 'bd7b47' if k==1 else '443251',segments=5,smooth=3)
        tube(shin,[(s*.104,.465,.062,.003),(s*.108,.388,.053,.009),
                   (s*.115,.303,.040,.005),(s*.123,.141,.036,.001)],None,'5d4259',segments=6)
        crescent(shin,(s*.104,.458,.067),.019,'f6be64',tilt=s*.3)


rig()
figure()
portrait.head()
portrait.hair()
wardrobe.build()
arsenal.build()
finish()
