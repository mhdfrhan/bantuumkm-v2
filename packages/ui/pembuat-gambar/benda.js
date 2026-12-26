// Isi: nama: [putar kiri-kanan, tinggi kamera, bentuk]. Aturan dan nomor warnanya di docs/DESIGN.md bagian gambar 3D.
/* Alat kasir. Bentuknya dipakai sendiri dan digabung jadi satu set, jadi ditulis sekali di sini. */
const PASANG=`vec2 S(vec2 u,float s){return vec2(u.x*s,u.y);}`;
const HP=`vec2 hp(vec3 p){vec3 q=p;q.yz=q.yz*R(.16);vec2 u=vec2(box(q,vec3(.47,.88,.075),.07),6.);vec2 a=q.xy;float c=0.;if(box2(a-vec2(-.12,.62),vec2(.19,.035),.03)<0.)c=1.;float i=clamp(floor((a.y+.36)/.27),0.,2.);vec2 b=a-vec2(0,-.225+i*.27);if(box2(b,vec2(.32,.105),.05)<0.)c=box2(b-vec2(-.20,0),vec2(.065,.065),.03)<0.?1.:box2(b-vec2(.06,0),vec2(.13,.022),.02)<0.?0.:14.;if(box2(a-vec2(0,-.60),vec2(.32,.10),.09)<0.)c=2.;
return U(u,vec2(box(q-vec3(0,0,.07),vec3(.40,.79,.02),.015),c));}`;
const TABLET=`vec2 tablet(vec3 p){vec2 u=vec2(cylY(p-vec3(0,-.86,-.05),.48,.055,.04),0.);u=U(u,vec2(cap(p,vec3(0,-.84,-.12),vec3(0,-.05,-.16),.085),11.));
vec3 q=p-vec3(0,.16,0);q.yz=q.yz*R(.24);u=U(u,vec2(box(q,vec3(.98,.68,.075),.07),6.));vec2 a=q.xy;float c=0.;if(box2(a-vec2(-.62,.44),vec2(.17,.032),.03)<0.)c=1.;vec2 n=clamp(floor((a+vec2(.82,.50))/vec2(.39,.42)),vec2(0),vec2(2,1));vec2 b=a-(vec2(-.625,-.29)+n*vec2(.39,.42));if(box2(b,vec2(.165,.18),.06)<0.)c=box2(b-vec2(0,-.11),vec2(.09,.018),.015)<0.?0.:(n.x==1.&&n.y==1.)?2.:14.;
if(box2(a-vec2(.61,0),vec2(.21,.49),.06)<0.){c=14.;float k=clamp(floor((a.y+.10)/.14),0.,3.);if(box2(a-vec2(.56,-.03+k*.14),vec2(.11,.017),.015)<0.)c=1.;if(box2(a-vec2(.61,-.36),vec2(.165,.075),.06)<0.)c=2.;}
return U(u,vec2(box(q-vec3(0,0,.07),vec3(.88,.57,.02),.015),c));}`;
const PRINTER=`vec2 printer(vec3 p){vec2 u=vec2(box(p-vec3(0,-.42,0),vec3(.66,.44,.62),.13),1.);u=U(u,vec2(box(p-vec3(0,.04,-.12),vec3(.56,.06,.42),.05),3.));u=U(u,vec2(box(p-vec3(0,.02,.40),vec3(.48,.04,.08),.03),6.));
u=U(u,vec2(length(p-vec3(.42,-.28,.61))-.05,2.));vec3 k=p-vec3(0,.42,.40);k.z+=.22*k.y*k.y;float c=0.;float g=fract(k.y/.155);if(k.y<.36&&k.y>-.34&&g<.36&&abs(k.x)<(mod(floor(k.y/.155),2.)<.5?.30:.21))c=6.;if(k.y>.22&&k.y<.34)c=abs(k.x)<.20?2.:0.;
return U(u,vec2(box(k,vec3(.41,.46,.014),.01)*.8,c));}`;
const LACI=`vec2 laci(vec3 p){vec2 u=vec2(box(p,vec3(1.,.30,.74),.07),1.);u=U(u,vec2(box(p-vec3(0,-.02,.74),vec3(.92,.21,.04),.035),3.));u=U(u,vec2(cylZ(p-vec3(0,-.02,.79),.075,.03,.02),8.));return U(u,vec2(box(p-vec3(-.55,-.02,.785),vec3(.20,.03,.02),.015),6.));}`;
const SCANNER=`vec2 scanner(vec3 p){vec3 q=p-vec3(0,.42,.05);q.yz=q.yz*R(.12);vec2 u=vec2(box(q,vec3(.40,.28,.62),.20),1.);u=U(u,vec2(box(q-vec3(0,-.01,.60),vec3(.31,.18,.05),.045),10.));u=U(u,vec2(box(q-vec3(0,.27,-.10),vec3(.13,.03,.20),.025),2.));
u=U(u,vec2(cap(p,vec3(0,.22,-.12),vec3(0,-.72,-.34),.20),3.));return U(u,vec2(box(p-vec3(0,.02,.12),vec3(.07,.13,.05),.04),4.));}`;
const TIMBANGAN=`vec2 timbang(vec3 p){vec2 u=vec2(box(p-vec3(0,-.62,0),vec3(.90,.24,.68),.12),3.);u=U(u,vec2(cylY(p-vec3(0,-.34,-.02),.22,.10,.03),11.));u=U(u,vec2(box(p-vec3(0,-.22,-.02),vec3(.92,.05,.66),.045),11.));
vec2 a=p.xy-vec2(0,-.62);float c=6.;if(abs(a.y)<.075&&abs(a.x)<.30&&fract(a.x/.15)>.28)c=2.;u=U(u,vec2(box(p-vec3(0,-.62,.68),vec3(.46,.13,.03),.025),c));
u=U(u,vec2(ell(p-vec3(-.38,.12,.05),vec3(.32,.30,.32)),4.));u=U(u,vec2(ell(p-vec3(.32,.13,.12),vec3(.33,.31,.33)),2.));u=U(u,vec2(ell(p-vec3(-.02,.52,-.02),vec3(.31,.29,.31)),2.));return U(u,vec2(cap(p,vec3(-.02,.78,-.02),vec3(.04,.90,-.02),.03),5.));}`;
const PAPANQR=`vec2 papan(vec3 p){vec2 u=vec2(box(p-vec3(0,-.88,.02),vec3(.62,.08,.34),.06),1.);vec3 q=p-vec3(0,.08,0);q.yz=q.yz*R(.14);u=U(u,vec2(box(q,vec3(.70,.90,.07),.10),2.));vec2 a=q.xy-vec2(0,-.14);float c=0.;
if(max(abs(a.x),abs(a.y))<.45){vec2 g=floor((a+.45)/.10);vec2 s=vec2(g.x<4.5?g.x:8.-g.x,g.y<4.5?g.y:8.-g.y);bool sudut=s.x<2.5&&s.y<2.5&&!(g.x>4.5&&g.y<4.5);if(sudut)c=(s.x==1.&&s.y==1.)?6.:((s.x==1.||s.y==1.)&&s.x<2.&&s.y<2.?6.:(s.x>1.5||s.y>1.5)?0.:6.);else c=fract(sin(dot(g,vec2(12.9,78.2)))*43758.5)<.5?6.:0.;}
u=U(u,vec2(box(q-vec3(0,-.14,.07),vec3(.54,.54,.02),.015),c));return U(u,vec2(box(q-vec3(0,.62,.07),vec3(.34,.07,.02),.015),0.));}`;
const BENDA={
kopi:[-.5,.60,`vec2 map(vec3 p){p.y+=.02;float r=.62+p.y*.10;float d=length(p.xz)-r;float luar=max(d,abs(p.y-.05)-.62);
float b=cylY(p-vec3(0,.05,0),.66,.62,.12);float dl=cylY(p-vec3(0,.25,0),.54,.60,.06);float c=smax(b,-dl,.06);
vec3 h=p-vec3(.72,.05,0);h.y*=.9;c=smin(c,max(torZ(h,.30,.095),-(length(p.xz)-.60)),.08);vec2 u=vec2(c,3.);
float k=cylY(p-vec3(0,.47,0),.57,.06,.02);vec2 q=p.xz*R(.5);q=(q+vec2(0,.06))*3.1;q.x=abs(q.x);float ht=length(q-vec2(.36,-.25))-.52;ht=min(ht,max(dot(q-vec2(0,.95),normalize(vec2(1.,.92))),-q.y-.1));u=U(u,vec2(k,ht<0.?13.:5.));
float s=cylY(p-vec3(0,-.70,0),1.08,.07,.06);s=smin(s,torY(p-vec3(0,-.64,0),1.02,.06),.05);u=U(u,vec2(s,1.));
u=U(u,vec2(box(p-vec3(-.02,.05,.0)-vec3(0,-.42,0),vec3(0.),0.)+9.,3.));
float pita=max(cylY(p-vec3(0,.0,0),.672,.13,.02),-(length(p.xz)-.60));u=U(u,vec2(pita,10.));return u;}`],
cuci:[-.52,.30,`vec2 map(vec3 p){vec2 u=vec2(box(p,vec3(.78,.95,.68),.13),3.);
u=U(u,vec2(box(p-vec3(0,.70,.05),vec3(.785,.20,.655),.10),1.));vec3 q=p-vec3(0,-.13,.68);
u=U(u,vec2(torZ(q,.50,.085),1.));float g=ell(q,vec3(.47,.47,.17));u=U(u,vec2(g,q.y<-.08+.05*sin(q.x*11.)?0.:7.));
u=U(u,vec2(cylZ(p-vec3(.52,.70,.72),.11,.07,.03),10.));u=U(u,vec2(cylZ(p-vec3(.24,.70,.71),.06,.05,.02),8.));u=U(u,vec2(box(p-vec3(-.40,.70,.70),vec3(.24,.09,.03),.03),3.));
vec3 f=p;f.x=abs(f.x);f.z=abs(f.z);u=U(u,vec2(cylY(f-vec3(.55,-1.0,.45),.10,.08,.03),6.));return u;}`],
toko:[-.55,.28,`vec2 map(vec3 p){p.y+=.05;vec2 u=vec2(box(p-vec3(0,-.12,0),vec3(.92,.80,.62),.07),3.);u=U(u,vec2(box(p-vec3(0,-.93,.08),vec3(1.10,.09,.86),.05),1.));
u=U(u,vec2(box(p-vec3(-.42,-.36,.62),vec3(.27,.52,.04),.04),1.));u=U(u,vec2(length(p-vec3(-.26,-.38,.70))-.045,8.));
u=U(u,vec2(box(p-vec3(.38,-.26,.62),vec3(.40,.32,.05),.05),11.));u=U(u,vec2(box(p-vec3(.38,-.26,.65),vec3(.33,.25,.04),.03),7.));
u=U(u,vec2(box(p-vec3(.38,-.64,.72),vec3(.42,.07,.12),.04),12.));
u=U(u,vec2(length(p-vec3(.15,-.51,.72))-.10,4.));u=U(u,vec2(length(p-vec3(.38,-.51,.74))-.10,10.));u=U(u,vec2(length(p-vec3(.61,-.51,.72))-.10,2.));
float w=.29;float i=clamp(floor(p.x/w+.5+.5)-.5,-3.5,3.5);
float D=1e3,C=3.;for(float o=-1.;o<=1.;o++){float j=clamp(i+o,-3.5,3.5);vec3 q=p-vec3(j*w,.42,.62);vec3 a=q;a.yz=a.yz*R(-.62);float e=box(a-vec3(0,.10,.0),vec3(w*.5,.05,.48),.045);
vec3 z=q-vec3(0,-.20,.43);e=smin(e,max(cylZ(z,w*.5,.05,.04),z.y-.04),.05);if(e<D){D=e;C=mod(j+3.5,2.)<.5?10.:3.;}}u=U(u,vec2(D,C));
u=U(u,vec2(box(p-vec3(0,.80,.05),vec3(.96,.13,.60),.06),1.));
u=U(u,vec2(box(p-vec3(0,1.02,.35),vec3(.50,.19,.07),.06),8.));u=U(u,vec2(box(p-vec3(0,1.02,.42),vec3(.32,.05,.02),.02),1.));return u;}`],
beras:[-.45,.42,`vec2 map(vec3 p){p.y+=.12;vec3 q=p;float k=1.+.16*sin((p.y+.9)*1.7);float a=atan(p.z,p.x);float lip=.018*sin(a*14.)*smoothstep(-.1,.6,p.y);
float b=box(vec3(p.x/k,p.y,p.z/k),vec3(.66,.80,.50),.34)-lip;float r=length(vec2(length(vec2(p.x,p.z*1.22))-.60,(p.y-.70)*.95))-.12;b=smin(b,r,.12);
vec2 u=vec2(b*.8,13.);float n=.012*sin(p.x*38.)*sin(p.z*38.+p.x*9.);u=U(u,vec2((ell(p-vec3(0,.74,0),vec3(.56,.30,.46))-n)*.7,0.));
float f=ext(length(p.xy-vec2(0,-.12))-.33,p.z-.56,.09,.04);u=U(u,vec2(f,1.));
vec2 l=p.xy-vec2(0,-.12);for(int i=0;i<3;i++){vec2 m=l*R(float(i-1)*.75);m.y-=.10;u=U(u,vec2(ext(length(m*vec2(1.9,1.))-.13,p.z-.62,.07,.03)*.6,2.));}
return u;}`],
baju:[-.35,.18,`vec2 map(vec3 p){p.y+=.02;vec2 q=vec2(abs(p.x),p.y);float t=box2(q-vec2(0,-.18),vec2(.56,.78),.14);vec2 s=(q-vec2(.74,.30))*R(.72);float l=box2(s,vec2(.42,.27),.08);float d=smin(t,l,.10);d=smax(d,-(length((q-vec2(0,.70))*vec2(1.,1.15))-.26),.05);
float g=.02*sin(p.y*5.+p.x*4.);float z=ext(d,p.z+g,.20,.17);float C=1.;if(p.y<-.12&&p.y>-.36&&q.x<.60)C=3.;vec2 u=vec2(z*.9,C);
float k=abs(length((q-vec2(0,.70))*vec2(1.,1.15))-.29)-.045;k=max(k,p.y-.62);u=U(u,vec2(ext(k,p.z,.215,.04)*.85,2.));
vec2 e=s-vec2(.36,0);u=U(u,vec2(ext(box2(e,vec2(.055,.25),.03),p.z+g,.225,.05)*.9,2.));return u;}`],
gunting:[-.35,.25,`vec2 map(vec3 p){p.xy=p.xy*R(.32);p.y-=.05;vec2 u=vec2(9.,0.);for(float s=-1.;s<2.;s+=2.){vec3 q=p;q.x*=s;q.xy=q.xy*R(.30);q.z-=s*.075;
float w=mix(.17,.035,clamp((q.y-.0)/1.15,0.,1.));float b=max(abs(q.x-.03)-w,abs(q.y-.45)-.72);b=max(b,-q.x-.10+.0);u=U(u,vec2(ext(b,q.z,.055,.035)*.85,11.));
float h=ext(abs(length((q.xy-vec2(-.16,-.74))*vec2(1.12,.86))-.27)-.095,q.z,.12,.09);h=smin(h,cap(q,vec3(0,-.20,0),vec3(-.03,-.42,0),.115),.10);u=U(u,vec2(h*.8,s>0.?10.:4.));}
u=U(u,vec2(cylZ(p-vec3(.0,.02,0),.10,.19,.04),8.));return u;}`],
servis:[-.35,.25,`vec2 map(vec3 p){vec3 q=p;q.xy=q.xy*R(-.65);float d=box2(q.xy,vec2(.15,.72),.05);d=smin(d,length(q.xy-vec2(0,.82))-.37,.12);d=smin(d,length(q.xy-vec2(0,-.84))-.29,.12);
vec2 m=(q.xy-vec2(0,.98))*R(.3);d=smax(d,-box2(m-vec2(0,.14),vec2(.155,.36),.04),.04);vec2 n=q.xy-vec2(0,-.84);n=abs(n);float hx=max(n.x*.866+n.y*.5,n.y)-.155;d=smax(d,-hx,.03);vec2 u=vec2(ext(d,q.z,.14,.07)*.9,8.);
u=U(u,vec2(ext(box2(q.xy,vec2(.055,.46),.05),q.z,.165,.03),4.));
vec3 b=p-vec3(-.70,-.42,.20);b.xy=b.xy*R(.3);vec2 h=abs(b.xy);float g=max(h.x*.866+h.y*.5,h.y)-.30;g=smax(g,-(length(b.xy)-.155),.03);u=U(u,vec2(ext(g,b.z,.16,.06),1.));
vec3 c=p-vec3(.72,.52,.12);c.xy=c.xy*R(-.2);h=abs(c.xy);g=max(h.x*.866+h.y*.5,h.y)-.22;g=smax(g,-(length(c.xy)-.11),.03);u=U(u,vec2(ext(g,c.z,.13,.05),10.));return u;}`],
kamera:[-.5,.28,`vec2 map(vec3 p){p.y+=.05;vec2 u=vec2(box(p,vec3(1.02,.64,.38),.16),1.);u=U(u,vec2(box(p-vec3(0,-.06,0),vec3(1.035,.30,.395),.13),3.));u=U(u,vec2(smin(9.,box(p-vec3(.05,.66,0),vec3(.36,.20,.28),.10),.05),1.));
u=U(u,vec2(box(p-vec3(.05,.70,.27),vec3(.22,.09,.04),.03),13.));vec3 l=p-vec3(.05,-.04,.38);
u=U(u,vec2(cylZ(l,.52,.16,.05),6.));u=U(u,vec2(cylZ(l-vec3(0,0,.16),.46,.16,.05),11.));float t=cylZ(l-vec3(0,0,.26),.41,.14,.04);t=smax(t,-cylZ(l-vec3(0,0,.42),.32,.14,.02),.02);u=U(u,vec2(t,6.));u=U(u,vec2(ell(l-vec3(0,0,.24),vec3(.33,.33,.11)),7.));u=U(u,vec2(length(l-vec3(-.10,.11,.325))-.055,3.));
u=U(u,vec2(cylY(p-vec3(-.68,.68,.05),.15,.09,.04),10.));u=U(u,vec2(cylY(p-vec3(.72,.67,.0),.17,.07,.03),8.));u=U(u,vec2(cylZ(p-vec3(-.78,.42,.38),.065,.04,.02),2.));return u;}`],
truk:[-.62,.26,`vec2 map(vec3 p){p.y-=.02;vec2 u=vec2(box(p-vec3(-.32,.20,0),vec3(.78,.62,.52),.09),3.);u=U(u,vec2(box(p-vec3(-.32,.16,.0),vec3(.785,.13,.527),.09),2.));
float c=box(p-vec3(.80,-.03,0),vec3(.36,.42,.50),.14);vec3 k=p-vec3(1.15,.42,0);k.xy=k.xy*R(-.42);c=smax(c,-box(k-vec3(.12,.0,0),vec3(.17,.5,1.),.02),.08);u=U(u,vec2(c,10.));
u=U(u,vec2(box(p-vec3(.80,.12,0),vec3(.19,.15,.515),.05),7.));vec3 w=p-vec3(1.045,.13,0);w.xy=w.xy*R(-.42);u=U(u,vec2(box(w,vec3(.03,.17,.38),.03),7.));
u=U(u,vec2(box(p-vec3(.05,-.46,0),vec3(1.14,.10,.48),.06),1.));u=U(u,vec2(box(p-vec3(1.17,-.42,0),vec3(.06,.10,.50),.05),3.));vec3 l=p;l.z=abs(l.z);u=U(u,vec2(length(l-vec3(1.15,-.20,.34))-.085,8.));
for(float i=0.;i<2.;i++){vec3 q=l-vec3(mix(-.62,.74,i),-.56,.44);u=U(u,vec2(cylZ(q,.29,.13,.07),6.));u=U(u,vec2(cylZ(q-vec3(0,0,.08),.14,.08,.03),3.));}return u;}`],
roti:[-.6,.30,`float pr(vec2 q){float a=box2(q-vec2(0,-.28),vec2(.60,.46),.14);float b=length((q-vec2(-.30,.26))*vec2(.95,1.15))-.44;float c=length((q-vec2(.30,.26))*vec2(.95,1.15))-.44;return smin(a,smin(b,c,.12),.10);}
vec2 iris(vec3 p,float h){float d=pr(p.xy);vec2 u=vec2(ext(d,p.z,h,.07)*.85,9.);float e=ext(d+.085,p.z,h+.014,.02)*.85;return U(u,vec2(e,13.));}
vec2 map(vec3 p){p.y+=.02;p.z+=.22;vec2 u=iris(p-vec3(0,0,-.30),.52);vec3 a=p-vec3(.03,-.02,.46);a.yz=a.yz*R(.10);u=U(u,iris(a,.10));vec3 b=p-vec3(.10,-.07,.80);b.yz=b.yz*R(.24);u=U(u,iris(b,.10));
u=U(u,vec2(box(p-vec3(0,-.86,.10),vec3(.98,.075,1.08),.06),1.));return u;}`],
laptop:[-.5,.36,`vec2 map(vec3 p){p.y+=.35;vec2 u=vec2(box(p-vec3(0,-.30,.12),vec3(1.05,.065,.68),.055),11.);u=U(u,vec2(box(p-vec3(0,-.232,.0),vec3(.90,.012,.32),.01),6.));u=U(u,vec2(box(p-vec3(0,-.232,.55),vec3(.28,.012,.15),.01),3.));
vec3 q=p-vec3(0,-.26,-.55);q.yz=q.yz*R(.24);q.y-=.70;u=U(u,vec2(box(q,vec3(1.05,.70,.055),.05),11.));vec2 s=q.xy;float C=3.;if(length(s-vec2(-.42,.08))<.32)C=10.;if(box2(s-vec2(.36,.18),vec2(.32,.20),.05)<0.)C=2.;if(box2(s-vec2(.36,-.20),vec2(.32,.05),.05)<0.)C=1.;if(box2(s-vec2(.25,-.36),vec2(.21,.05),.05)<0.)C=1.;if(length(s-vec2(-.42,.08))<.32&&s.x<-.42)C=8.;
u=U(u,vec2(box(q-vec3(0,0,.05),vec3(.96,.61,.02),.015),C));
vec3 a=vec3(.95,-.20,.70),b=vec3(1.18,1.05,.30);vec3 dir=normalize(b-a);float t=dot(p-a,dir),L=length(b-a);float r=length(p-a-dir*t);float body=max(r-.095,abs(t-(L*.5+.12))-(L*.5-.12));u=U(u,vec2(body-.01,t>L-.20?10.:t>L-.29?11.:8.));float cn=max((r-.40*t)*.9,max(-t,t-.26));u=U(u,vec2(cn-.008,t<.08?6.:13.));return u;}`],
dus:[-.6,.42,`vec2 map(vec3 p){p.y+=.03;float b=box(p,vec3(.92,.70,.70),.05);vec2 u=vec2(b,12.);u=U(u,vec2(box(p,vec3(.17,.712,.712),.045),13.));u=U(u,vec2(box(p-vec3(0,.70,0),vec3(.90,.006,.006),.004),5.));
vec3 q=p-vec3(.52,-.26,.70);u=U(u,vec2(box(q,vec3(.27,.27,.018),.015),3.));u=U(u,vec2(box(q-vec3(0,.10,.02),vec3(.18,.035,.01),.01),1.));u=U(u,vec2(box(q-vec3(-.05,-.02,.02),vec3(.13,.03,.01),.01),1.));u=U(u,vec2(box(q-vec3(0,-.15,.02),vec3(.18,.05,.01),.01),2.));return u;}`],
mi:[-.35,.25,`vec2 bk(vec3 p){float e=smoothstep(.62,.80,abs(p.y));float z=.23*sqrt(max(1.-pow(abs(p.y)/.86,3.),.0))*(1.-.35*pow(abs(p.x)/.66,4.))+.03;float g=e*.016*sin(p.x*46.);
float d=ext(box2(p.xy,vec2(.64,.84),.05),p.z-g,z,.03);float C=4.;if(abs(p.y)>.68)C=8.;vec2 u=vec2(d*.55,C);if(length(p.xy-vec2(0,-.10))<.36&&p.z>0.)u.y=3.;vec2 q=p.xy-vec2(0,-.10);if(p.z>0.&&length(q)<.29){float w=abs(fract((q.y+.022*sin(q.x*26.))*8.)-.5);if(w<.24)u.y=8.;}if(p.z>0.&&box2(p.xy-vec2(0,.46),vec2(.40,.09),.05)<0.)u.y=1.;return u;}
vec2 map(vec3 p){p.xy=p.xy*R(.12);return bk(p/1.16)*vec2(1.16,1.);}`],
pak:[-.45,.40,`vec2 bk(vec3 p){float e=smoothstep(.62,.80,abs(p.y));float z=.17*sqrt(max(1.-pow(abs(p.y)/.86,3.),.0))+.02;float d=ext(box2(p.xy,vec2(.64,.84),.05),p.z,z,.03);float C=4.;if(abs(p.y)>.68)C=8.;vec2 u=vec2(d*.6,C);if(p.z>0.){vec2 q=p.xy-vec2(0,-.10);if(length(q)<.36)u.y=3.;if(length(q)<.29){float w=abs(fract((q.y+.022*sin(q.x*26.))*8.)-.5);if(w<.24)u.y=8.;}if(box2(p.xy-vec2(0,.46),vec2(.40,.09),.05)<0.)u.y=1.;}return u;}
vec2 map(vec3 p){vec2 u=vec2(9.,0.);for(float i=0.;i<5.;i++)u=U(u,bk((p-vec3(0,0,(i-2.)*.36))/1.));u=U(u,vec2(box(vec3(p.x,p.y-.10+.12,p.z),vec3(.69,.13,.98),.06),1.));return u;}`],
label:[-.4,.2,`vec2 map(vec3 p){p.xy=p.xy*R(-.35);p.y+=.12;vec2 q=vec2(abs(p.x),p.y);float d=max(box2(q-vec2(0,-.02),vec2(.62,.92),.08),dot(q-vec2(.62,.42),normalize(vec2(1.,.95))));vec2 h=p.xy-vec2(0,.60);d=smax(d,-(length(h)-.115),.02);vec2 u=vec2(ext(d-.05,p.z,.13,.08)*.9,10.);u=U(u,vec2(ext(abs(length(h)-.15)-.045,p.z,.155,.03),3.));
u=U(u,vec2(ext(box2(p.xy-vec2(0,.02),vec2(.34,.07),.07),p.z-.11,.05,.02),3.));u=U(u,vec2(ext(box2(p.xy-vec2(0,-.25),vec2(.34,.07),.07),p.z-.11,.05,.02),3.));u=U(u,vec2(ext(box2(p.xy-vec2(-.12,-.52),vec2(.22,.07),.07),p.z-.11,.05,.02),8.));
vec3 t=p-vec3(.0,.98,0);t.xz=t.xz*R(.9);t.y*=.72;u=U(u,vec2(torZ(t,.29,.035)*.8,1.));return u;}`],
koin:[-.4,.42,`vec2 kn(vec3 p,float r){float a=atan(p.z,p.x);vec2 u=vec2(cylY(p,r+.008*cos(a*36.),.085,.03)*.9,8.);float t=cylY(p-vec3(0,.06,0),r*.72,.04,.015);u=U(u,vec2(t,4.));return u;}
vec2 map(vec3 p){p.y+=.62;vec2 u=vec2(9.,0.);for(float i=0.;i<6.;i++)u=U(u,kn(p-vec3(-.36+.03*sin(i*2.3),i*.175-.1,-.12+.03*cos(i*3.1)),.52));for(float i=0.;i<3.;i++)u=U(u,kn(p-vec3(.55+.03*cos(i*2.),i*.175-.1,.38),.46));
vec3 q=p-vec3(.62,.86,.05);q.xy=q.xy*R(.25);q.yz=q.yz*R(-1.25);u=U(u,kn(q,.40));return u;}`],
hp:[-.42,.22,`${HP}vec2 map(vec3 p){return hp(p);}`],
tablet:[-.42,.24,`${TABLET}vec2 map(vec3 p){return tablet(p);}`],
printer:[-.5,.36,`${PRINTER}vec2 map(vec3 p){return printer(p);}`],
laci:[-.45,.40,`${LACI}vec2 map(vec3 p){return laci(p);}`],
scanner:[-.95,.24,`${SCANNER}vec2 map(vec3 p){return scanner(p-vec3(0,.08,0));}`],
timbangan:[-.45,.34,`${TIMBANGAN}vec2 map(vec3 p){return timbang(p+vec3(0,.0,0));}`],
papanqr:[-.42,.20,`${PAPANQR}vec2 map(vec3 p){return papan(p);}`],
kertas:[-.5,.40,`vec2 rol(vec3 p){vec2 q=vec2(length(p.xy),p.z);float b=max(cylZ(p,.44,.34,.03),.15-q.x);vec2 u=vec2(b,0.);return U(u,vec2(max(cylZ(p,.17,.345,.01),.12-q.x),12.));}
vec2 map(vec3 p){vec2 u=rol(p-vec3(-.47,-.42,0));u=U(u,rol(p-vec3(.47,-.42,.02)));return U(u,rol(p-vec3(0,.38,0)));}`],
setringkas:[-.42,.28,`${PASANG}${HP}${PRINTER}vec2 map(vec3 p){vec2 u=S(hp((p-vec3(-.55,.06,.12))/.92),.92);return U(u,S(printer((p-vec3(.52,-.14,-.10))/.78),.78));}`],
settoko:[-.42,.28,`${PASANG}${TABLET}${PRINTER}${LACI}vec2 map(vec3 p){vec2 u=S(laci((p-vec3(-.10,-.70,0))/.95),.95);u=U(u,S(tablet((p-vec3(-.28,.17,.02))/.62),.62));u=U(u,S(printer((p-vec3(.60,-.02,-.02))/.46),.46));return u;}`],
settimbang:[-.42,.30,`${PASANG}${TABLET}${TIMBANGAN}vec2 map(vec3 p){vec2 u=S(tablet((p-vec3(-.45,.22,-.35))/.74),.74);return U(u,S(timbang((p-vec3(.42,-.28,.40))/.66),.66));}`],
setkafe:[-.42,.28,`${PASANG}${TABLET}${PRINTER}${PAPANQR}vec2 map(vec3 p){vec2 u=S(tablet((p-vec3(-.38,.24,-.25))/.76),.76);u=U(u,S(printer((p-vec3(.66,-.07,-.28))/.46),.46));return U(u,S(papan((p-vec3(.42,-.42,.55))/.44),.44));}`],
setbengkel:[-.42,.28,`${PASANG}${SCANNER}${PRINTER}${TABLET}vec2 map(vec3 p){vec2 u=S(tablet((p-vec3(-.40,.24,-.25))/.76),.76);u=U(u,S(printer((p-vec3(.66,-.07,-.28))/.46),.46));vec3 q=p-vec3(.40,-.42,.55);q.xz=q.xz*R(-.9);return U(u,S(scanner(q/.46),.46));}`],
setgudang:[-.42,.28,`${PASANG}${HP}${SCANNER}${PRINTER}vec2 map(vec3 p){vec2 u=S(hp((p-vec3(-.62,.08,.10))/.86),.86);u=U(u,S(printer((p-vec3(.42,-.02,-.30))/.72),.72));vec3 q=p-vec3(.36,-.42,.62);q.xz=q.xz*R(-.9);return U(u,S(scanner(q/.50),.50));}`],
dudukan:[-.5,.28,`vec2 map(vec3 p){vec2 u=vec2(cylY(p-vec3(0,-.84,-.05),.60,.07,.05),0.);u=U(u,vec2(cap(p,vec3(0,-.80,-.12),vec3(0,.02,-.20),.10),11.));vec3 q=p-vec3(0,.20,0);q.yz=q.yz*R(.24);u=U(u,vec2(box(q,vec3(.62,.46,.05),.05),1.));vec3 a=q;a.x=abs(a.x);u=U(u,vec2(box(a-vec3(.38,-.46,.09),vec3(.14,.06,.13),.045),2.));u=U(u,vec2(box(q-vec3(0,.46,.08),vec3(.17,.05,.12),.04),2.));return U(u,vec2(box(q-vec3(0,0,.05),vec3(.44,.28,.02),.015),3.));}`],
layar:[-.42,.22,`vec2 map(vec3 p){vec2 u=vec2(box(p-vec3(0,-.80,0),vec3(.46,.05,.30),.045),11.);u=U(u,vec2(box(p-vec3(0,-.60,-.05),vec3(.10,.22,.05),.04),11.));vec3 q=p-vec3(0,.16,0);u=U(u,vec2(box(q,vec3(1.02,.64,.08),.07),6.));vec2 a=q.xy;float c=0.;if(box2(a-vec2(-.62,.40),vec2(.21,.035),.03)<0.)c=1.;float n=clamp(floor((a.x+.885)/.59),0.,2.);vec2 b=a-vec2(-.59+n*.59,-.10);if(box2(b,vec2(.26,.36),.06)<0.){c=n<.5?2.:14.;float k=clamp(floor((b.y+.12)/.13),0.,2.);if(box2(b-vec2(-.04,-.055+k*.13),vec2(.15,.02),.018)<0.)c=n<.5?0.:1.;}return U(u,vec2(box(q-vec3(0,0,.075),vec3(.92,.54,.02),.015),c));}`],
daya:[-.5,.30,`vec2 map(vec3 p){vec2 u=vec2(box(p,vec3(.62,.86,.42),.14),1.);u=U(u,vec2(box(p-vec3(0,0,.40),vec3(.46,.68,.05),.045),3.));vec2 a=p.xy-vec2(0,.12);float k=min(box2((a-vec2(.05,.17))*R(.45),vec2(.085,.22),.02),box2((a-vec2(-.05,-.17))*R(.45),vec2(.085,.22),.02));u=U(u,vec2(ext(k,p.z-.46,.05,.03),8.));float i=clamp(floor(p.x/.17+.5),-1.,1.);u=U(u,vec2(box(p-vec3(i*.17,-.50,.45),vec3(.06,.06,.03),.025),2.));return U(u,vec2(cap(p,vec3(-.24,.92,0),vec3(.24,.92,0),.07),6.));}`],
};
