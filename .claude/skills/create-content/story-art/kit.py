"""Drawing kit for story pictures: full colour, and everything alive moves a little.

Each character is one function, so it looks the same on every page. `frames.py` runs a story's script once per frame
with `T` going from 0 to 1; every movement is a whole number of waves of `T`, so the last frame meets the first.
"""
import math
T=0.0; PH=.3; OUT="."; FRAME=0
def wv(n=1,ph=0): return math.sin(2*math.pi*(n*T+ph))
def pulse(n=1,ph=0): return .5-.5*math.cos(2*math.pi*(n*T+ph))
def turn(body,x,y,deg,n=1,ph=0): return f'<g transform="rotate({deg*wv(n,ph):.2f} {x} {y})">{body}</g>'
def drift(body,dx=0,dy=0,n=1,ph=0): return f'<g transform="translate({dx*wv(n,ph):.2f} {dy*wv(n,ph):.2f})">{body}</g>'
def lean(body,x,y,deg,n=1,ph=0): return f'<g transform="translate({x} {y}) skewX({deg*wv(n,ph):.2f}) translate({-x} {-y})">{body}</g>'
def _phase(x):
    """Characters in one picture blink and breathe at different moments. Never a blink on frame 0, the still."""
    global PH
    PH=.1+.7*((abs(x)*.00618)%1); return PH
def _shut(): return (T+PH)%1>.94
def _hand(a,i,ph,grip):
    if a is None or grip: return a
    up=a[1]<-115; m=10 if up else 2.5; w=wv(2 if up else 1,ph+i*.4)
    return (round(a[0]+m*w,2),round(a[1]+m*.35*w,2))
def _hop(y,k,mood,grip): return y-(0 if grip or mood!="laugh" else 7*k*pulse(2))
INK="#3D3A50"; W="#FFFFFF"; PALE="#ECEAF1"; GREY="#DEDBE6"
ORANGE="#F5A24B"; ORANGE2="#FFE3BF"; CORAL="#FF7D68"; GREEN="#4FB56A"; YELLOW="#FFD03F"; RUST="#CB6138"; RUST2="#FBDDC2"
BLUE="#4A97E0"; BLUE2="#DDF1FC"; LEAF="#8ED26B"; LEAF2="#C3EBA6"; SHELL="#C9854A"; BLUSH="#F79C92"; MOUTH="#D9534A"
SKIN="#E3AB7C"; HAIR="#40344A"; BEAR="#AD7A58"; BEAR2="#EBCDAE"
LW=9
class K:
    def __init__(s,k): s.k=k; s.lw=LW/k
    def st(s,f="none",w=1,c=INK): return f'fill="{f}" stroke="{c}" stroke-width="{s.lw*w:.2f}" stroke-linecap="round" stroke-linejoin="round"'
    def p(s,d,f="none",w=1,c=INK): return f'<path d="{d}" {s.st(f,w,c)}/>'
    def e(s,x,y,rx,ry=None,f=W,w=1,rot=0):
        ry=rx if ry is None else ry
        return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" transform="rotate({rot} {x} {y})" {s.st(f,w)}/>'
    def r(s,x,y,w,h,f=W,rx=6): return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" {s.st(f)}/>'
    def blob(s,x,y,rx,ry=None,f=PALE): return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{rx if ry is None else ry}" fill="{f}"/>'
    def dot(s,x,y,r=5): return s.blob(x,y,r,f=INK)
    def tube(s,d,w,f,joint=None):
        a='fill="none" stroke-linecap="round" stroke-linejoin="round"'
        o=f'<path d="{d}" {a} stroke="{INK}" stroke-width="{w+2*s.lw*.95:.2f}"/><path d="{d}" {a} stroke="{f}" stroke-width="{w}"/>'
        if joint: o+=s.blob(joint[0],joint[1],w/2+s.lw*1.05,f=f)
        return o
    def limb(s,a,b,w,f,bend=14,join=True):
        mx,my=(a[0]+b[0])/2,(a[1]+b[1])/2
        side=1 if a[0]>=0 else -1
        return s.tube(f"M{a[0]},{a[1]} Q{mx+side*bend},{my+bend} {b[0]},{b[1]}",w,f,a if join else None)
    def face(s,x,y,dx,mood="smile",look=(0,0),my=26,mw=14,er=5.5):
        lx,ly=look; o=""
        for q in(-1,1):
            ex,ey=x+q*dx+lx*5,y+ly*5
            if mood=="laugh": o+=s.p(f"M{ex-7},{ey+3} Q{ex},{ey-9} {ex+7},{ey+3}",w=.8)
            elif mood=="sleep": o+=s.p(f"M{ex-7},{ey-2} Q{ex},{ey+7} {ex+7},{ey-2}",w=.8)
            elif _shut(): o+=s.p(f"M{ex-6},{ey} Q{ex},{ey+5} {ex+6},{ey}",w=.8) if er else ""
            elif er: o+=s.dot(ex,ey,er)+f'<circle cx="{ex+er*.32:.1f}" cy="{ey-er*.36:.1f}" r="{er*.34:.1f}" fill="#fff"/>'
            if mood in("sad","worry"): o+=s.p(f"M{ex-q*7},{ey-17} L{ex+q*7},{ey-12}",w=.65)
            if mood=="stubborn": o+=s.p(f"M{ex-q*8},{ey-12} L{ex+q*8},{ey-16}",w=.65)
            if mood=="wow": o+=s.p(f"M{ex-7},{ey-17} Q{ex},{ey-23} {ex+7},{ey-17}",w=.65)
        m=y+my; X=x+lx*3
        if mood=="smile": o+=s.p(f"M{X-mw},{m-3} Q{X},{m+mw*.85} {X+mw},{m-3}",w=.85)
        elif mood in("laugh","talk"):
            k=1 if mood=="laugh" else .7; g=1 if mood=="laugh" else .6+.4*math.cos(8*math.pi*T)
            o+=s.p(f"M{X-mw*k},{m-4} Q{X},{m-1} {X+mw*k},{m-4} Q{X+mw*k*.8},{m+mw*1.1*k*g:.1f} {X},{m+mw*1.1*k*g:.1f} Q{X-mw*k*.8},{m+mw*1.1*k*g:.1f} {X-mw*k},{m-4}Z",MOUTH,.8)
        elif mood=="wow": o+=s.e(X,m+2,mw*.45,mw*.55,MOUTH,.8)
        elif mood in("sad","worry"): o+=s.p(f"M{X-mw*.75},{m+5} Q{X},{m-5} {X+mw*.75},{m+5}",w=.85)
        else: o+=s.p(f"M{X-mw*.7},{m} L{X+mw*.7},{m}",w=.85)
        return o

def place(x,y,k,body,flip=False,rot=0,live=None):
    """`live` is a phase: the body then breathes."""
    b=1 if live is None else 1+.012*wv(1,live)
    return f'<g transform="translate({x} {y:.2f}) rotate({rot:.2f}) scale({-k if flip else k} {k*b:.4f})">{body}</g>'

def biped(kind,x,y,k,arms=((-62,-45),(62,-45)),legs=None,mood="smile",look=(0,0),sit=False,flip=False,rot=0,tilt=0,hold="",grip=False):
    ph=_phase(x); y=_hop(y,k,mood,grip or sit); q=K(k); d=26 if sit else 0; bx=dict(moni=36,tutu=36,bholu=54)[kind]
    main=dict(moni=ORANGE,tutu=RUST,bholu=BEAR)[kind]; light=dict(moni=ORANGE2,tutu=RUST2,bholu=BEAR2)[kind]
    legs=legs or (((-48,-8),(48,-8)) if sit else ((-22,-6),(22,-6)))
    o=""
    if kind=="moni": o+=turn(q.tube(f"M20,{-28+d} C100,{-4+d} 128,{-80+d} 98,{-108+d} C74,{-126+d} 56,{-92+d} 80,{-84+d}",11,main),20,-28+d,7,1,ph)
    if kind=="tutu": o+=turn(q.p(f"M10,{-14+d} C70,{10+d} 118,{-40+d} 98,{-100+d} C92,{-128+d} 118,{-150+d} 138,{-132+d} C132,{-190+d} 62,{-188+d} 52,{-120+d} C46,{-80+d} 40,{-60+d} 10,{-50+d}Z",RUST),10,-30+d,5,1,ph)
    lw=24 if kind=="bholu" else 17
    for i,(lx,ly) in enumerate(legs):
        sx=(-1 if i==0 else 1)*(26 if kind=="bholu" else 18)
        o+=q.limb((sx,-26+d),(lx,ly),lw,main,4,False)+q.e(lx+(4 if i else -4),ly,lw*.85,lw*.52,main)
    o+=q.e(0,-62+d,bx,52,main)+q.blob(0,-54+d,bx*.62,36,light)
    h=""
    if kind=="moni":
        for sg in(-1,1): h+=q.e(sg*62,-158,23,25,main)+q.blob(sg*62,-158,12,14,light)
        h+=q.e(0,-156,58,54,main)
        h+=q.blob(-19,-164,24,26,light)+q.blob(19,-164,24,26,light)+q.blob(0,-136,38,26,light)
        h+=q.blob(-34,-142,8,5.5,BLUSH)+q.blob(34,-142,8,5.5,BLUSH)+q.dot(-5,-146,2.8)+q.dot(5,-146,2.8)+q.face(0,-166,20,mood,look,34,16)
        h+=q.p("M-10,-209 Q-4,-226 6,-222 M0,-210 Q8,-222 18,-216",w=.8)
    if kind=="tutu":
        for sg in(-1,1): h+=q.e(sg*36,-198,15,18,main)+q.blob(sg*36,-196,7,9,light)
        h+=q.e(0,-156,54,48,main)+q.blob(-15,-140,23,18,light)+q.blob(15,-140,23,18,light)+q.blob(-39,-146,7,5,BLUSH)+q.blob(39,-146,7,5,BLUSH)
        h+=q.blob(0,-147,7,5,INK)+q.face(0,-163,22,mood,look,27,12)
    if kind=="bholu":
        for sg in(-1,1): h+=q.e(sg*44,-200,20,20,main)+q.blob(sg*44,-199,10,10,light)
        h+=q.e(0,-158,64,56,main)+q.blob(-43,-150,8,6,BLUSH)+q.blob(43,-150,8,6,BLUSH)+q.blob(0,-138,32,24,light)+q.blob(0,-151,10,7,INK)+q.face(0,-170,25,mood,look,38,13)
    o+=f'<g transform="translate(0 {d}) rotate({tilt+1.8*wv(1,ph+.2):.2f} 0 -100)">{h}</g>'
    aw=22 if kind=="bholu" else 15
    for i,a in enumerate(arms):
        a=_hand(a,i,ph,grip)
        if a is None: continue
        sx=(-1 if i==0 else 1)*(bx-6)
        o+=q.limb((sx,-88+d),(a[0],a[1]),aw,main,8)+q.e(a[0],a[1],aw*.62,aw*.62,light if kind=="moni" else main,.9)
    return place(x,y,k,o+hold,flip,rot,None if grip else ph)

def crab(x,y,k,claws=((-92,-70),(92,-70)),mood="smile",look=(0,0),flip=False,rot=0,mother=False):
    ph=_phase(x); y=_hop(y,k,mood,False); q=K(k); o=""
    for sg in(-1,1):
        for i,(a,b) in enumerate(((40,84),(28,62),(14,38))): o+=q.p(f"M{sg*a},-26 Q{sg*(b+4)},{-26} {sg*b},-2",w=1.25)
        o+=q.p(f"M{sg*20},-88 L{sg*23},-112")
    for i,c in enumerate(claws):
        sg=-1 if i==0 else 1; cx,cy=_hand((c[0],c[1]-40),i,ph,False); cy+=40; snap=-30+7*wv(2,ph+i*.3)
        o+=q.limb((sg*46,-58),(cx,cy),11,CORAL,4,False)
        o+=f'<g transform="translate({cx} {cy}) scale({sg} 1) rotate({snap:.1f})">'+q.p("M-14,4 C-20,-20 0,-36 14,-34 L6,-14 L28,-22 C32,-2 14,18 -4,16 Z",CORAL)+'</g>'
    o+=q.e(0,-54,60,42,CORAL)+q.blob(0,-36,40,18,"#FFB3A0")
    if mother: o+=q.blob(-30,-46,9,6,"#E2503F")+q.blob(30,-46,9,6,"#E2503F")
    lx,ly=look
    for sg in(-1,1):
        if mood=="laugh": o+=q.e(sg*24,-122,16,16,W)+q.p(f"M{sg*24-7},-119 Q{sg*24},-130 {sg*24+7},-119",w=.8)
        elif _shut(): o+=q.e(sg*24,-122,16,16,"#FFB3A0")+q.p(f"M{sg*24-9},-120 Q{sg*24},-113 {sg*24+9},-120",w=.8)
        else: o+=q.e(sg*24,-122,16,16,W)+q.dot(sg*24+lx*6,-122+ly*6,6)
        if mood in("sad","worry"): o+=q.p(f"M{sg*14},-150 L{sg*32},-144",w=.7)
    q2=q.face(0,-74,0,mood if mood not in("laugh",) else "talk",(0,0),26,15,0)
    if mood in("sad","worry"): q2=q.p("M-12,-42 Q0,-54 12,-42",w=.85)
    if mood=="laugh": q2=q.p("M-15,-52 Q0,-49 15,-52 Q12,-32 0,-32 Q-12,-32 -15,-52Z",MOUTH,.8)
    if mood=="wow": q2=q.e(0,-46,7,8,MOUTH,.8)
    return place(x,y,k,o+q2,flip,rot,ph)

def turtle(x,y,k,fl=(105,-6),mood="smile",look=(1,0),flip=False,head=(140,-118),rot=0,fl2=None):
    ph=_phase(x); y=_hop(y,k,mood,False); q=K(k); hx,hy=head; hx=round(hx+3*wv(1,ph),2); hy=round(hy+4*wv(1,ph+.2),2); fl=(fl[0],round(fl[1]+(6*wv(2,ph) if fl[1]<-20 else 0),2)); o=""
    o+=q.tube(f"M-88,-28 Q-112,-18 -124,-4",24,LEAF)+q.p("M-108,-44 L-138,-40 L-112,-28",LEAF)
    o+=q.tube(f"M78,-50 Q{hx-30},{-48} {hx-6},{hy+22}",34,LEAF)
    if fl2: o+=q.limb((60,-34),fl2,25,LEAF,6,False)
    o+=q.p("M-112,-34 C-112,-150 100,-160 106,-34 Q0,-10 -112,-34Z",SHELL)+q.blob(-4,-80,38,40,"#E3A766")
    o+=q.p("M-34,-128 L-46,-80 L-104,-68 M-46,-80 L-30,-26 M28,-128 L40,-80 L98,-68 M40,-80 L28,-25 M-46,-80 L40,-80",w=.75)
    o+=q.e(hx,hy,46,42,LEAF)+q.blob(hx+2,hy+16,32,20,LEAF2)+q.blob(hx-24,hy+6,8,5.5,BLUSH)+q.blob(hx+37,hy+6,6,5,BLUSH)
    o+=q.face(hx+8,hy-8,17,mood,look,26,13)
    o+=q.limb((66,-34),fl,25,LEAF,8,False)
    return place(x,y,k,o,flip,rot,ph)

def dolphin(x,y,k,mood="smile",flip=False,rot=0,flipper=(8,100),look=(0,0)):
    ph=_phase(x); y+=9*wv(1,ph); rot+=2.2*wv(1,ph+.25); flipper=(flipper[0]+7*wv(2,ph),flipper[1]+4*wv(2,ph)); q=K(k)
    o=turn(q.p("M-190,-14 C-222,-30 -238,-62 -262,-66 C-262,-36 -250,-16 -234,0 C-252,14 -258,38 -250,58 C-226,46 -208,22 -186,10Z",BLUE),-186,0,9,2,ph)
    o+=q.p("M-44,-74 C-40,-112 -66,-134 -84,-140 C-84,-112 -92,-88 -106,-60Z",BLUE)
    o+=q.p("M214,14 C200,-4 176,-10 156,-14 C132,-78 40,-100 -44,-78 C-112,-60 -150,-28 -196,-16 L-190,12 C-130,24 -60,74 40,68 C104,64 144,48 168,34 C190,36 212,30 214,14Z",BLUE)
    o+=f'<path d="M-120,30 C-60,62 -10,68 40,62 C98,58 138,44 160,31 C120,30 90,24 60,26 C10,30 -50,24 -120,30Z" fill="{BLUE2}"/>'+q.blob(136,4,10,6,BLUSH)
    o+=q.p("M208,16 C186,18 150,18 128,6",w=.85) if mood!="talk" else q.p("M206,18 C186,14 160,12 132,8 C146,34 178,36 206,18Z",MOUTH,.8)
    ex,ey=112+look[0]*4,-20+look[1]*4
    o+=q.p("M103,-17 Q112,-29 121,-17",w=.8) if mood=="laugh" else (q.p("M104,-20 Q112,-13 120,-20",w=.8) if _shut() else q.dot(ex,ey,7.5)+q.blob(ex+2.4,ey-2.6,2.6,f=W))
    o+=q.p("M100,-38 Q111,-46 122,-40",w=.6)
    fx,fy=flipper
    o+=q.p(f"M22,34 C22,60 {fx-26},{fy-18} {fx-8},{fy} C{fx+26},{fy-6} 66,72 70,38","#3B82CC")
    return place(x,y,k,o,flip,rot)

def person(x,y,k,hair="short",top=W,skirt=None,arms=((-58,-62),(58,-62)),legs=None,mood="smile",look=(0,0),sit=False,flip=False,rot=0,tilt=0,style="kid",band=None,hold="",sleeve=True,bottom="#4C74B8",shoe="#8A5238",grip=False):
    """style: kid (frock when skirt is set, else shirt and trousers), kurta, sari"""
    ph=_phase(x); y=_hop(y,k,mood,grip or sit); q=K(k); d=0; o=""; sk=skirt or top
    legs=legs or ((-18,-6),(18,-6))
    if style=="sari":
        o+=q.p("M-34,-134 C-46,-90 -60,-30 -66,-4 Q0,10 66,-4 C60,-30 46,-90 34,-134 Q0,-148 -34,-134Z",top)
        o+=q.p("M36,-128 Q10,-84 -52,-66 M-22,-44 Q-14,-20 -18,2 M12,-56 Q26,-30 22,3",w=.6)
    else:
        for i,(lx,ly) in enumerate(legs):
            sx=(-1 if i==0 else 1)*16
            o+=q.limb((sx,-56),(lx,ly-3),15 if skirt else 20,SKIN if skirt else (W if style=="kurta" else bottom),3,False)+q.e(lx+(4 if i else -4),ly,15,8,shoe)
        if style=="kurta": o+=q.p("M-32,-132 L-46,-34 Q0,-26 46,-34 L32,-132 Q0,-146 -32,-132Z",top)+q.p("M0,-134 L0,-100",w=.7)
        elif skirt: o+=q.p("M-30,-132 L-32,-96 L-58,-40 Q0,-28 58,-40 L32,-96 L30,-132 Q0,-146 -30,-132Z",sk)+q.p("M-32,-96 Q0,-88 32,-96",w=.7)
        else: o+=q.p("M-32,-132 L-36,-62 Q0,-56 36,-62 L32,-132 Q0,-146 -32,-132Z",top)
    h=""
    cap="M-53,-184 C-60,-262 60,-262 53,-184 C46,-206 30,-216 8,-214 C-20,-212 -44,-206 -53,-184Z"
    if hair=="long": h+=q.p("M-52,-200 C-66,-150 -58,-124 -52,-116 L52,-116 C58,-124 66,-150 52,-200Z",HAIR)
    if hair=="bob": h+=q.p("M-54,-200 C-66,-166 -60,-150 -50,-146 L50,-146 C60,-150 66,-166 54,-200Z",HAIR)
    if hair=="plaits":
        for sg in(-1,1): h+=q.tube(f"M{sg*46},-168 Q{sg*72},-150 {sg*60},-112",17,HAIR)+q.e(sg*60,-114,8,7,band or W,.8)
    if hair=="plait": h+=q.tube("M40,-176 Q78,-150 62,-92",19,HAIR)+q.e(62,-94,10,8,band or W,.8)
    if hair=="tails":
        for sg in(-1,1): h+=q.e(sg*62,-214,22,26,HAIR,rot=sg*20)+q.e(sg*48,-212,7,9,band or W,.8)
    if hair=="veil": h+=q.p("M-60,-120 C-78,-190 -58,-262 0,-262 C58,-262 78,-190 60,-120 Q0,-100 -60,-120Z",top)
    h+=q.e(0,-184,50,48,SKIN)
    for sg in(-1,1):
        if hair in("short","curly","plait","tails","bun"): h+=q.e(sg*50,-180,8,10,SKIN,.8)
    if hair=="bun": h+=q.e(0,-246,20,16,HAIR)
    if hair=="curly":
        h+=q.p("M-54,-186 C-74,-196 -66,-222 -52,-222 C-54,-244 -30,-250 -20,-240 C-10,-258 16,-256 20,-242 C36,-252 56,-240 52,-222 C68,-220 72,-194 54,-186 C50,-204 34,-208 24,-204 C10,-212 -8,-212 -20,-204 C-34,-208 -48,-204 -54,-186Z",HAIR)
    elif hair=="veil":
        h+=q.p("M-48,-190 C-44,-232 44,-232 48,-190 C34,-210 12,-214 0,-222 C-12,-214 -34,-210 -48,-190Z",HAIR)
    elif hair=="short": h+=q.p("M-52,-182 C-60,-258 60,-262 53,-182 C48,-200 44,-206 38,-210 C16,-206 -14,-210 -28,-218 C-38,-210 -48,-200 -52,-182Z",HAIR)
    else: h+=q.p(cap,HAIR)
    if band and hair in("long","bob"): h+=q.tube("M-50,-206 C-34,-246 34,-246 50,-206",7,band)
    h+=q.blob(-32,-163,8,5.5,"#EE8A78")+q.blob(32,-163,8,5.5,"#EE8A78")+q.face(0,-178,19,mood,look,22,12)
    o+=f'<g transform="rotate({tilt+1.5*wv(1,ph+.2):.2f} 0 -130)">{h}</g>'
    o+=hold if isinstance(hold,str) else ""
    for i,a in enumerate(arms):
        a=_hand(a,i,ph,grip)
        if a is None: continue
        sg=-1 if i==0 else 1; s0=(sg*(30 if style!="sari" else 32),-120)
        slv=sk if skirt else top
        o+=q.limb(s0,a,13,SKIN,8,False)+q.e(a[0],a[1],8.5,8.5,SKIN,.9)
        mx,my=s0[0]+(a[0]-s0[0])*.42+sg*5,s0[1]+(a[1]-s0[1])*.42+5
        o+=q.tube(f"M{s0[0]},{s0[1]} L{mx:.1f},{my:.1f}",19,slv,s0)
    return place(x,y,k,o,flip,rot,None if grip else ph)

def robot(x,y,k,arms=((-66,-50),(66,-50)),mood="smile",look=(0,0),flip=False,rot=0,tilt=0):
    ph=_phase(x); y=_hop(y,k,mood,False); q=K(k); o=""
    for sg in(-1,1): o+=q.limb((sg*18,-40),(sg*20,-10),12,"#8D90B8",0,False)+q.p(f"M{sg*20-17},0 Q{sg*20-17},-16 {sg*20},-16 Q{sg*20+17},-16 {sg*20+17},0Z","#5C62A0")
    o+=q.r(-36,-98,72,66,"#6CCBE0",16)+q.e(0,-66,12,12,YELLOW,.8)
    h=f'<circle cx="0" cy="-212" r="{14+9*pulse(2):.1f}" fill="{YELLOW}" opacity=".4"/>'+q.p("M0,-184 L0,-204")+q.e(0,-212,9,9,YELLOW,.9)+q.r(-70,-158,12,28,"#8D90B8",5)+q.r(58,-158,12,28,"#8D90B8",5)
    h+=q.r(-58,-186,116,84,"#6CCBE0",26)+f'<rect x="-42" y="-172" width="84" height="56" rx="18" fill="#EFFBFE"/>'+q.face(0,-150,20,mood,look,18,12)
    o+=f'<g transform="rotate({tilt+2.5*wv(1,ph):.2f} 0 -100)">{h}</g>'
    for i,a in enumerate(arms):
        a=_hand(a,i,ph,False)
        if a is None: continue
        sg=-1 if i==0 else 1
        o+=q.limb((sg*36,-82),a,10,"#8D90B8",8,False)+q.e(a[0],a[1],10,10,YELLOW,.9)
    return place(x,y,k,o,flip,rot,ph)

Q=K(1)
def soft(d,f): return f'<path d="{d}" fill="{f}"/>'
def shell(x,y,k=1,rot=0,f="#F79BBE"):
    q=K(k); return place(x,y,k,q.p("M-9,24 L-14,12 C-46,6 -44,-30 0,-34 C44,-30 46,6 14,12 L9,24Z",f)+q.p("M0,8 L0,-22 M-7,8 L-22,-16 M7,8 L22,-16",w=.6),rot=rot)
def rock(x,y,r):
    """A ball of stone, the bottom of it sunk in the sand."""
    import math
    dx=r*.8; top=y-r*.6
    return Q.p(f"M{x-dx},{y} A{r},{r} 0 1 1 {x+dx},{y} Q{x},{y+r*.16} {x-dx},{y}Z","#9C98BC")+Q.p(f"M{x-r*.62},{top-r*.35} Q{x-r*.4},{top-r*.68} {x-r*.05},{top-r*.74}",w=.7)
def grass(x,y,h,n=4,gap=34):
    o=""
    for i in range(n):
        X=x+(i-(n-1)/2)*gap; H=h*(1,.78,.92,.7,.86)[i%5]; b=(16,-14,18,-16,12)[i%5]
        o+=lean(Q.p(f"M{X-12},{y} C{X-20+b},{y-H*.4} {X-14-b},{y-H*.7} {X+b},{y-H} C{X+16-b*.3},{y-H*.65} {X+14+b},{y-H*.35} {X+12},{y}Z",(GREEN,"#3FA35F","#6CC97A")[i%3]),X,y,4,1,i*.17)
    return o
def pot(x,y,k,flowers=1,flip=False,rot=0,painted=True):
    q=K(k); o=q.p("M-44,-104 C-118,-88 -100,0 -46,0 L46,0 C100,0 118,-88 44,-104Z","#D97B4F")+q.r(-54,-126,108,24,"#D97B4F",10)
    if painted:
        for fx in ([0] if flowers==1 else [-32,32]):
            r=11 if flowers==1 else 9
            import math
            for i in range(5):
                a=math.radians(72*i-90); o+=q.e(round(fx+math.cos(a)*r*1.35,1),round(-52+math.sin(a)*r*1.35,1),r*.9,r*.9,YELLOW,.7)
            o+=q.e(fx,-52,r*.6,r*.6,W,.7)
    return place(x,y,k,o,flip,rot)
def pieces(x,y,k):
    q=K(k); C="#D97B4F"
    return place(x,y,k,q.p("M-120,0 L-104,-58 L-70,-40 L-52,-66 L-30,0Z",C)+q.p("M-14,0 L-4,-46 L30,-30 L48,-52 L60,0Z",C)+q.e(24,-14,8,8,YELLOW,.7)+q.p("M76,0 L88,-34 L120,-22 L128,0Z",C))
def leaf(x,y,k,rot=0): return place(x,y,k,K(max(k,.9)).p("M0,0 C-28,-20 -28,-62 0,-86 C28,-62 28,-20 0,0Z M0,0 L0,-56",GREEN),rot=rot)
def leaves(x,y,k=1): return "".join(leaf(x+dx*k,y,k*s,r) for dx,s,r in((-90,1,-70),(90,1,70),(-50,1,-38),(54,1,40),(0,1.05,4),(-24,.8,-75),(30,.8,78)))
def tree(x,top,base,w=90,crown=True,r=230):
    o=""
    if crown: o+=soft(f"M{x-r},{top} a{r*.6},{r*.6} 0 0 1 {r*.5},-{r*.75} a{r*.65},{r*.65} 0 0 1 {r},0 a{r*.6},{r*.6} 0 0 1 {r*.5},{r*.75} Z","#6CC069")+soft(f"M{x-r*.7},{top-r*.25} a{r*.4},{r*.4} 0 0 1 {r*.5},-{r*.42} a{r*.4},{r*.4} 0 0 1 {r*.6},{r*.1} a{r*.6},{r*.6} 0 0 0 -{r*1.1},{r*.32}Z","#8BD27F")
    o+=soft(f"M{x-w/2},{base} C{x-w*.3},{(top+base)/2} {x-w*.35},{top+60} {x-w*.4},{top} L{x+w*.4},{top} C{x+w*.35},{top+60} {x+w*.3},{(top+base)/2} {x+w/2},{base}Z","#A8744A")
    o+=Q.p(f"M{x-w/2},{base} C{x-w*.3},{(top+base)/2} {x-w*.35},{top+60} {x-w*.4},{top} M{x+w*.4},{top} C{x+w*.35},{top+60} {x+w*.3},{(top+base)/2} {x+w/2},{base}")
    return o
def book(x,y,k,f=W,rot=0,open_=True):
    q=K(k)
    if open_: b=q.p("M0,0 C-20,-14 -56,-14 -76,-4 L-76,-62 C-56,-72 -20,-72 0,-58 C20,-72 56,-72 76,-62 L76,-4 C56,-14 20,-14 0,0Z",f)+q.p("M0,0 L0,-58 M-58,-46 Q-36,-52 -18,-44 M-58,-30 Q-36,-36 -18,-28 M58,-46 Q36,-52 18,-44 M58,-30 Q36,-36 18,-28",w=.6)
    else: b=q.r(-30,-44,60,44,f,5)+q.p("M-18,-44 L-18,0",w=.7)
    return place(x,y,k,b,rot=rot)
def candle(x,y,k):
    q=K(k); flame=q.p("M0,-86 C-22,-100 -8,-120 0,-138 C8,-120 22,-100 0,-86Z","#FFB02E",.8)+q.blob(0,-98,5,9,"#FFF1A8")
    flame=f'<g transform="translate(0 -86) scale({1+.05*wv(3):.3f} {1+.09*wv(2,.2):.3f}) translate(0 86)">{lean(flame,0,-86,5,3)}</g>'
    return place(x,y,k,q.r(-13,-78,26,78,"#FFF6E3",5)+q.p("M0,-78 L0,-88",w=.7)+flame+q.p("M-36,0 L36,0 L28,14 L-28,14Z","#D9A441"))
def rocket(x,y,k,rot=0,legs=None,accent="#FF6B5E"):
    q=K(k); o=""
    for (lx,ll) in legs or []: o+=q.p(f"M{lx*.5-9},-52 L{lx-9},{ll} L{lx+11},{ll} L{lx*.5+15},-44Z","#8E6BE0")
    o+=q.r(-32,-190,64,156 if legs else 190,W,5)+q.p("M-40,-188 Q0,-206 40,-188 L0,-270Z",accent)+q.r(-32,-84,64,16,"#FFD03F",2)+q.e(0,-136,16,16,"#8FD6F2",.9)
    return place(x,y,k,o,rot=rot)
def cloud(x,y,k,f="#FFFFFF"): return place(x,y,k,soft("M-80,0 a30,30 0 0 1 6,-58 a46,46 0 0 1 86,-14 a36,36 0 0 1 62,30 a24,24 0 0 1 4,42Z",f))
def clouds(*at): return "".join(drift(cloud(x,y,k),16,0,1,i*.3) for i,(x,y,k) in enumerate(at))
def sun(x,y,r=62):
    rays="".join(f'<path d="M0,{-r-14} L0,{-r-38}" stroke="#FFC02E" stroke-width="11" stroke-linecap="round" transform="rotate({i*30+30*T:.2f})"/>' for i in range(12))
    return place(x,y,1,rays+Q.e(0,0,r,r,YELLOW,.8))
def glow(x,y,r):
    g=1+.035*wv(2)
    return "".join(f'<circle cx="{x}" cy="{y}" r="{r*a*g:.1f}" fill="#FFE07A" opacity="{b}"/>' for a,b in((1,.28),(.72,.34),(.45,.5)))
def flower(x,y,k,f="#FF8FB8",ph=0):
    q=K(max(k,1)*1.6); b=q.p("M0,0 L0,-40",c="#3FA35F",w=1.4)+"".join(q.blob(round(math.cos(a)*10,1),round(-46+math.sin(a)*10,1),8.5,f=f) for a in(math.radians(72*i-90) for i in range(5)))+q.blob(0,-46,6,f="#FFF3C4")
    return lean(place(x,y,k,b),x,y,6,1,ph)
def tuft(x,y,k,ph=0): return lean(place(x,y,k,soft("M-22,0 C-24,-16 -30,-24 -34,-28 C-22,-26 -14,-16 -12,-8 C-10,-26 -4,-38 0,-44 C4,-36 8,-22 10,-8 C16,-20 24,-26 34,-28 C26,-20 22,-10 22,0Z","#4FA84E")),x,y,5,1,ph)
def meadow(w=1000,y=800,sunny=True):
    """Morning sky, hills and grass. Nothing in it is part of a story, so it fits any page."""
    o=f'<rect width="{w}" height="1000" fill="#B5E5FA"/>'+(sun(130,140) if sunny else "")+clouds((w*.42,190,1),(w*.83,130,1.15))
    o+=soft(f"M0,{y-120} Q{w*.22},{y-270} {w*.5},{y-110} T{w},{y-170} L{w},1000 L0,1000Z","#B4E39A")+soft(f"M0,{y-40} Q{w*.3},{y-130} {w*.62},{y-50} T{w},{y-90} L{w},1000 L0,1000Z","#97D67F")
    o+=soft(f"M0,{y} Q{w/2},{y-45} {w},{y} L{w},1000 L0,1000Z","#78C65E")
    for i,(fx,fy) in enumerate(((.05,.2),(.36,.13),(.6,.2),(.94,.15))): o+=tuft(w*fx,y+(1000-y)*fy,1,i*.21)
    for i,(fx,fy,f) in enumerate(((.03,.86,"#FF8FB8"),(.965,.8,"#FFFFFF"),(.5,.97,"#FF8FB8"))): o+=flower(w*fx,y+(1000-y)*fy,1.1,f,i*.3)
    return o
def coral(x,y,k,f,ph=0):
    b="".join(f'<path d="{d}" fill="none" stroke="{f}" stroke-width="24" stroke-linecap="round" stroke-linejoin="round"/>' for d in("M0,0 L0,-120","M0,-40 Q-52,-50 -50,-104","M0,-62 Q48,-70 46,-128"))
    return lean(place(x,y,k,b),x,y,2.5,1,ph)
def sea(w=1000,y=800,corals=True):
    """Under water. It has no rock and no sea grass: those can be clues in a story."""
    o=f'<rect width="{w}" height="1000" fill="#A9E6F8"/>'+soft(f"M0,250 Q{w*.25},210 {w*.5},250 T{w},250 L{w},1000 L0,1000Z","#86D6F2")+soft(f"M0,520 Q{w*.25},560 {w*.5},520 T{w},520 L{w},1000 L0,1000Z","#66C4EA")
    o+="".join(f'<path d="M{w*a},0 L{w*a+90},0 L{w*a+10},{y} L{w*a-190},{y}Z" fill="#fff" opacity=".16"/>' for a in(.3,.58,.9))
    if corals: o+=coral(70,y+40,1.15,"#FF9EB5")+coral(w-80,y+30,1.3,"#FFB05C",.4)+coral(w-190,y+30,.8,"#C08CE8",.7)
    o+=soft(f"M0,{y} Q{w*.3},{y-50} {w*.56},{y-10} T{w},{y-20} L{w},1000 L0,1000Z","#FFE2A0")+soft(f"M0,{y+110} Q{w*.4},{y+60} {w},{y+120} L{w},1000 L0,1000Z","#F8D286")
    for i,(fx,y0,r) in enumerate(((.07,520,14),(.12,430,9),(.91,560,13),(.86,420,8),(.5,300,8))):
        p=(T+i*.23)%1; o+=f'<circle cx="{w*fx+8*wv(1,i*.2):.1f}" cy="{y0-260*p:.1f}" r="{r}" fill="#fff" fill-opacity="{.45*math.sin(math.pi*p):.2f}" stroke="#fff" stroke-width="4" stroke-opacity="{math.sin(math.pi*p):.2f}"/>'
    return o
def beach(w=1000,y=420):
    """Sky, moving waves and sand, with no shells: a story may count them."""
    o=f'<rect width="{w}" height="1000" fill="#BDE9FB"/>'+(sun(w-150,130,56) if y>400 else sun(w-120,92,42))+clouds((w*.2,150,1),(w*.55,110,.8))+f'<rect y="{y-150}" width="{w}" height="260" fill="#4FB8E3"/>'
    for i,(yy,c) in enumerate(((y-95,"#7BD0EE"),(y-40,"#A6E3F5"))):
        d=f"M-200,{yy} "+"".join(f"q50,-22 100,0 t100,0 " for _ in range(w//200+2))+f"L{w+200},{y+80} L-200,{y+80}Z"; o+=drift(soft(d,c),34,5,1,i*.35)
    o+=drift(soft(f"M-60,{y+8} Q{w/2},{y-34} {w+60},{y+8} L{w+60},{y+90} L-60,{y+90}Z","#FFFFFF"),0,7)
    return o+soft(f"M0,{y+22} Q{w/2},{y-14} {w},{y+22} L{w},1000 L0,1000Z","#FFE2A0")+soft(f"M0,{y+400} Q{w*.4},{y+340} {w},{y+410} L{w},1000 L0,1000Z","#F8D286")
def room(w=1000,y=810,wall="#FFE9C7",floor="#D99A62",rail="#FFF7E8"): return f'<rect width="{w}" height="1000" fill="{wall}"/>'+f'<rect y="{y}" width="{w}" height="{1000-y}" fill="{floor}"/>'+f'<rect y="{y-26}" width="{w}" height="26" fill="{rail}"/>'+"".join(f'<path d="M0,{yy} L{w},{yy}" stroke="#000" stroke-opacity=".08" stroke-width="5"/>' for yy in(y+62,y+128))
def window(x,y,w=240,h=280): return Q.r(x,y,w,h,"#B5E5FA",10)+f'<clipPath id="w{x}{y}"><rect x="{x+6}" y="{y+6}" width="{w-12}" height="{h-12}" rx="6"/></clipPath><g clip-path="url(#w{x}{y})">'+drift(cloud(x+w*.5,y+h*.42,.9),16,0)+soft(f"M{x},{y+h*.78} Q{x+w*.5},{y+h*.6} {x+w},{y+h*.78} L{x+w},{y+h} L{x},{y+h}Z","#8FD27A")+"</g>"+Q.p(f"M{x+w/2},{y+8} L{x+w/2},{y+h-8} M{x+8},{y+h/2} L{x+w-8},{y+h/2}",c="#FFFFFF",w=1.6)+Q.r(x,y,w,h,"none",10)
def page(name,*body,w=1000,h=1000):
    """A name that starts with `cover` is a still: story covers sit side by side on the shelf."""
    if name.startswith("cover") and FRAME: return
    with open(f"{OUT}/{name}-{FRAME:02}.svg","w") as out: out.write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">{"".join(body)}</svg>')
