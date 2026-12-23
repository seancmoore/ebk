/* ============================================================
   EBK · THE FLOOR. A small WebGL2 renderer for playing surfaces: lacquered
   hardwood and rink ice, painted lettering, light rigs that reflect in the
   surface, a ball that morphs into a puck, a hoop with a simulated net, LED
   boards, chalk / ember / snow particles and the changeover (hardwood panels
   that lift off the ice under them). No library, no build step. Wood, ice and
   noise are baked on the GPU at start-up, so there are no surface textures to
   download; the ball skin is /img/hero/basketball-*.webp.

     EBKFloor.create(canvas, function (F) {})   F is null when WebGL2 is missing
     F.S                                  the scene state (see `S` below): set
                                          numbers on it, then F.draw()
     F.paint("hero"|"play"|"ice"|"clock"|"led", fn, w, h)
                                          fn(ctx, w, h) draws a paint layer; it is
                                          stencilled into the surface and lit with it
     F.burst(kind, x, y, z, n, power)     "chalk" | "ember" | "snow" | "dust" | "spark"
     F.ring(x, z, power)                  a shock ring through the lacquer
     F.step(dt)                           particles, rings, net
     F.netHit(vx, vy, vz)                 whip the net
     F.project([x,y,z])                   -> {x, y, w} in CSS px
     F.onFloor(el, x0, z0, x1, z1)        CSS matrix3d that lays a DOM element flat
                                          on the floor between two corners
   Units are metres-ish, y up, the court runs away from the viewer along -z.
   Who moves what is the caller's business (see /js/home-run.js).
   ============================================================ */
(function () {
  "use strict";
  if (window.EBKFloor && EBKFloor.create) return;

  /* ---------- tiny matrix kit (column major) ---------- */
  function mul(a, b) {
    var o = new Float32Array(16);
    for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  }
  function persp(fovy, asp, n, f) {
    var t = 1 / Math.tan(fovy / 2);
    return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]);
  }
  function norm(v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function look(e, t, roll) {
    var z = norm([e[0] - t[0], e[1] - t[1], e[2] - t[2]]);
    var up = [Math.sin(roll || 0), Math.cos(roll || 0), 0];
    if (Math.abs(z[1]) > 0.995) up = [0, 0, -1];
    var x = norm(cross(up, z)), y = cross(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]);
  }

  /* ---------- GLSL ---------- */
  var HEAD = "#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\n";
  var CORE = [
    "uniform float uT,uDim,uCold,uExpo,uCrowd,uLift,uHoist;uniform vec3 uCam,uCrowdC;uniform vec4 uBank;",
    "uniform vec4 uSpot[3];uniform vec3 uSpotC[3];uniform vec4 uBall;uniform vec3 uBallC;uniform vec4 uHeat;",
    "uniform sampler2D uNoise,uLed;uniform vec4 uFlame;uniform vec2 uHeatK;",
    "const vec4 BZ=vec4(4.,-4.,-12.,-20.);const float BH=10.;",
    "float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}",
    "vec3 tone(vec3 c){c*=uExpo;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(.4545));}",
    "float bar(float d,float h,float s){return smoothstep(-s,s,d+h)*smoothstep(-s,s,h-d);}",
    // stage fire either side of the goal lights whatever is near it; heat closes in from the edges and
    // leaves the middle of the floor, where the words are, alone
    "vec3 flameOn(vec2 p){if(uFlame.w<.002)return vec3(0.);vec2 a=vec2(abs(p.x)-uFlame.x,p.y-uFlame.y);float k=dot(a,a);float f=.82+.18*sin(uT*17.+sin(uT*7.3)*2.);return vec3(2.6,.86,.17)*uFlame.w*f*(exp(-k*.20)*.95+exp(-k*.022)*.34);}",
    "float hotAt(vec2 p){if(uHeat.w<.002)return 0.;float n=textureLod(uNoise,p*.045+vec2(uT*.006,0.),0.).r-.5;return smoothstep(uHeat.z,uHeat.z+2.6,length((p-uHeat.xy)*uHeatK)+n*3.2)*uHeat.w;}",
  ].join("\n");
  // the indoor rig: four banks of lamps across the hall and three follow spots
  var ARENA = [
    "\n#define KEY normalize(vec3(.25,1.,.38))",
    "#define BOUNCE mix(vec3(.30,.165,.075),vec3(.62,.74,.80),uCold)",
    // light falling on a horizontal point
    "vec3 lightAt(vec2 p){vec4 d=(BZ-p.y)/6.4;vec4 w=exp(-d*d);float b=dot(w,uBank)*mix(.10,1.,smoothstep(11.5,1.5,abs(p.x)));",
    " vec3 c=mix(vec3(1.,.86,.68),vec3(.80,.92,1.),uCold)*b*mix(.36,.78,uCold);",
    " for(int i=0;i<3;i++){float r=length((p-uSpot[i].xy)*vec2(1.,.86))/uSpot[i].z;",
    "  c+=uSpotC[i]*uSpot[i].w*(smoothstep(1.,.55,r)*.95+.40*exp(-r*r*1.3));}",
    " c*=uDim;c+=flameOn(p);c+=uCrowdC*uCrowd*.45;return c+mix(vec3(.030,.021,.016),vec3(.05,.07,.09),uCold);}",
    // what the panels do: 0 = still nailed down, 1 = gone
    "const vec2 CELL=vec2(1.2,2.4);",
    "float panelU(vec2 cell){vec2 c=(cell+.5)*CELL;float near=clamp((c.y+17.)/17.,0.,1.);",
    " float st=near*.58+h12(cell+7.3)*.11+abs(c.x)*.006;return clamp((uLift*1.02-st)/.27,0.,1.);}",
  ].join("\n");

  var COMMON = CORE + ARENA;

  // the crowd, as people: a head with hair, a neck, shoulders, arms that go up. q in metres, soft = blur
  var PEOPLE = [
    "vec3 fans(vec2 q,float soft){vec3 c=vec3(.0035,.0034,.0036);float w=max(fwidth(q.x)*.9,soft);float far=smoothstep(.16,.34,w);",
    " for(int i=0;i<3;i++){float r=floor(q.y/.62)-float(i);float gx=q.x/.60+h12(vec2(r,3.))*7.;float ce=floor(gx),h=h12(vec2(ce,r)),h2=h12(vec2(r+5.,ce)),h3=h12(vec2(ce+3.,r+11.));if(h2<.05)continue;",
    "  float ex=clamp(uCrowd*1.6-h3*.6,0.,1.);float up=ex*(.12+.17*abs(sin(uT*(5.+h*3.)+h*20.)));",
    "  vec2 p=vec2((fract(gx)-.5+(h2-.5)*.16)*.60+sin(uT*(.35+h*.5)+h2*30.)*.012,q.y-r*.62-up-(h-.5)*.07);",
    "  float ax=abs(p.x);vec2 hp=p-vec2((h3-.5)*.05,.80);",
    "  float sh=length(vec2(max(ax-.115,0.),max(p.y-.50,0.)))-.105;float body=max(sh,-p.y-.4);float bd=smoothstep(w,-w,body);",
    "  float nk=smoothstep(w,-w,max(ax-.045,abs(p.y-.64)-.07));float hd=smoothstep(w,-w,length(hp*vec2(1.12,.90))-.098);",
    // both arms in a V, or one fist, when the place goes up
    "  float two=step(.38,h2);vec2 a0=vec2(.175,.55),a1=vec2(.30+.05*h,1.06+.10*h3);vec2 pa=vec2(two>.5?ax:p.x*(h>.5?1.:-1.),p.y)-a0,ba=a1-a0;float ar=length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.))-.040;",
    "  ar=smoothstep(w,-w,ar)*smoothstep(.15,.5,ex)*step(h3,.8);",
    "  vec3 cl=h<.20?vec3(.052,.020,.014):h<.40?vec3(.016,.021,.034):h<.56?vec3(.060,.056,.050):h<.68?vec3(.012,.036,.026):h<.84?vec3(.013,.013,.015):vec3(.046,.032,.014);",
    "  vec3 sk=h3<.34?vec3(.120,.070,.046):h3<.66?vec3(.066,.035,.021):vec3(.028,.015,.010);vec3 hr=h2<.40?vec3(.008,.006,.005):h2<.70?vec3(.024,.013,.007):h2<.82?vec3(.060,.038,.018):cl*1.1;",
    "  float hair=smoothstep(-w,w,hp.y-.022+abs(hp.x)*(h2<.3?-.55:-.15))*.95;",
    "  c*=1.-.45*smoothstep(w+.10,-w,body);",                                                     // the row in front shades the one behind
    "  vec3 cc=cl*(.30+1.05*smoothstep(.10,.60,p.y));c=mix(c,cc,bd);c=mix(c,sk*.55,nk);c=mix(c,mix(sk*(.72+.4*smoothstep(-.09,.05,hp.y)),hr,hair),hd);",
    "  c=mix(c,mix(cl*.9,sk*1.1,smoothstep(.72,.80,p.y)),ar);",
    "  float ph=step(.93,h3)*(1.-ex);c+=vec3(.55,.70,.85)*ph*smoothstep(w+.01,-w,max(abs(p.x-.09)-.028,abs(p.y-.52)-.045))*.6;",   // a phone, lit
    " }return mix(c,vec3(.020,.0165,.0145),far);}",
  ].join("\n");

  // light rigs, LED boards, glass and the ball, as seen in the surface
  var REFLECT = [
    "vec3 mirror(vec3 P,vec3 R,float rough){",
    " vec3 c=vec3(0.);float ry=max(R.y,.015);",
    " float t=BH/ry;vec3 q=P+R*t;float s=.22+rough*min(t,40.)*.55;",
    " vec4 d=q.z-BZ;",
    " float seg=mix(bar(fract(q.x/3.6)*3.6-1.8,.42,s*.8+.12),.24,clamp(s*.9+.25,0.,1.))*bar(q.x,13.,1.5+s);",
    " float sz=s*5.5+1.1;vec4 b=exp(-d*d/(sz*sz)*2.2)*.42;",
    " c+=mix(vec3(1.,.90,.76),vec3(.84,.94,1.),uCold)*dot(b,uBank)*seg*12.*uDim;",
    " for(int i=0;i<3;i++){vec2 e=q.xz-uSpot[i].xy*.6;float r2=dot(e,e);c+=uSpotC[i]*uSpot[i].w*exp(-r2/(.5+s*2.5))*9.*uDim;}",
    " if(R.z<-.02){float tl=(P.z+21.)/-R.z;float y=P.y+R.y*tl;float sb=.05+rough*tl*.7;float x=P.x+R.x*tl;",
    "  float m=bar(y-.95,.62,sb);if(m>.002){vec3 l=textureLod(uLed,vec2(x/24.+uT*.012,(1.57-y)/1.24),2.+rough*40.).rgb;",
    "   c+=(l*l*1.9+vec3(.01,.03,.02))*m*(.5+.5*uDim)*mix(1.,.45,smoothstep(1.,6.,uHoist));}",
    "\n#ifndef NOHOOP\n",
    "  float tg=(P.z+13.75)/-R.z;if(tg>0.){float yg=P.y+R.y*tg-uHoist,xg=P.x+R.x*tg;float sg=.04+rough*tg*.7;",
    "   c+=vec3(.75,.85,.9)*bar(xg,1.55,sg)*(bar(yg-3.35,.95,sg)-.86*bar(yg-3.35,.88,sg)*bar(xg,1.48,sg))*.9*uDim;",
    "   c+=mix(vec3(1.,.55,.12)*.25,uCrowdC*2.,uCrowd)*bar(xg,.95,sg)*bar(yg-4.98,.42,sg);}",
    "\n#endif\n}",
    " vec3 e=uBall.xyz-P;float tb=dot(e,R);if(tb>0.){float dd=length(e-R*tb);float sb=uBall.w*(.10+rough*tb*5.);",
    "  float k=smoothstep(uBall.w+sb,uBall.w-sb,dd);float up=clamp(.35+.65*(1.-dd/uBall.w),0.,1.);",
    "  c=mix(c,uBallC*lightAt(uBall.xz)*(.25+.55*up)*5.,k*.92);}",
    " return c;}",
    "float ballShadow(vec2 p){float h=max(uBall.y-uBall.w,0.);float r=uBall.w*(.86+h*.30);",
    " vec2 a=uBall.xz+vec2(.10,.05)+vec2(.16,.10)*h;vec2 b=uBall.xz+vec2(-.32,-.12)*h;",
    " float so=.10+h*.34;float k=smoothstep(r+so,r-so*1.4,length((p-a)*vec2(1.,1.12)))*.70/(1.+h*.55);",
    " k+=smoothstep(r+so*1.6,r-so*1.6,length(p-b))*.26/(1.+h*.8);",
    " k+=smoothstep(uBall.w*.95,uBall.w*.08,length(p-uBall.xz))*.7*smoothstep(.22,0.,h);return clamp(1.-k,.0,1.);}",
  ].join("\n");

  var WOOD = [
    "uniform sampler2D uWood,uHero,uPlay;uniform vec4 uHeroR,uPlayR,uZone[2],uZS[2];uniform float uPlayA,uApron;uniform vec4 uRing[2];",
    "float ln(float d,float w){float a=fwidth(d)*.75+.002;return 1.-smoothstep(w-a,w+a,abs(d));}",
    "float rbox(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}",
    "void wood(vec2 p,vec2 dx,vec2 dy,out vec3 alb,out vec3 emi,out float gloss,out vec2 tilt){",
    " vec4 t=textureGrad(uWood,p*.25,dx*.25,dy*.25);alb=t.rgb*t.rgb;emi=vec3(0.);",
    " vec4 n1=textureGrad(uNoise,p*.043,dx*.043,dy*.043),n2=textureGrad(uNoise,p*.31+.37,dx*.31,dy*.31);",
    " alb*=vec3(1.,.90,.76)*(.72+.42*n1.r);",                                                   // big tonal drift so the tile never shows
    // the same board ids as the bake, for a tiny tilt per board
    " vec2 bp=fract(p*.25)*vec2(32.,3.);float col=floor(bp.x);float bo=floor(bp.y+h12(vec2(col,3.1))*3.);",
    " tilt=(vec2(h12(vec2(col,mod(bo,3.))),h12(vec2(mod(bo,3.),col+9.)))-.5)*vec2(.016,.010)+(n2.rg-.5)*vec2(.009,.012)+(n1.gr-.5)*vec2(.008,.014);",
    " gloss=1.;float cover=0.;",
    // scuffs: rubber marks and a dry-mopped sheen
    " float sc=smoothstep(.70,.80,textureGrad(uNoise,p*vec2(.10,.55)+vec2(.2,.6),dx*vec2(.10,.55),dy*vec2(.10,.55)).b)*smoothstep(.45,.7,n1.g);",
    " alb*=1.-.13*sc;gloss*=1.-.35*sc;",
    " vec4 wn=textureGrad(uNoise,p*vec2(3.1,.23),dx*vec2(3.1,.23),dy*vec2(3.1,.23));float wear=(1.-.72*smoothstep(.86,1.02,wn.g*.55+n2.b*.26+n1.b*.26))*(.93+.07*wn.r)*(1.-.40*t.a);",
    " vec3 ink=vec3(.0050,.0105,.0088),cream=vec3(.80,.74,.60);",
    // the painted lane, then the lines on top of it
    " float lane=max(abs(p.x)-1.75,abs(p.y+11.5)-3.1);float la=1.-smoothstep(-fwidth(lane),fwidth(lane),lane);",
    " float key=la*mix(1.,wear,.55)*uPlayA;alb=mix(alb,ink*1.2,key*.97);",
    // the painted run-off in front of the scorer's table: cream copy sits on it
    " float apd=p.y-uApron;float apr=smoothstep(-fwidth(apd),fwidth(apd),apd);alb=mix(alb,ink*1.35,apr*mix(wear,1.,.6)*.97);gloss*=1.-.74*apr;",
    " float L=0.;L=max(L,ln(length(p-vec2(0.,-.4))-4.35,.045));L=max(L,ln(p.y+.4,.045));L*=1.-apr;L=max(L,ln(apd,.05));",
    " L=max(L,ln(abs(p.x)-9.8,.06)*step(-14.65,p.y));L=max(L,ln(p.y+14.6,.05)*step(abs(p.x),9.8));",
    " L=max(L,ln(lane,.04)*step(-14.6,p.y));L=max(L,ln(length(p-vec2(0.,-8.4))-1.75,.04)*step(-8.4,p.y));",
    " vec2 a3=p-vec2(0.,-12.9);L=max(L,ln(a3.y>0.?length(a3)-8.6:abs(a3.x)-8.6,.05)*step(-14.6,p.y));",
    " alb=mix(alb,cream,L*wear*.92);",
    // the stencilled lettering (home only)
    "#ifdef HOME",
    " vec2 hu=(p-uHeroR.xy)/uHeroR.zw;if(hu.x>0.&&hu.x<1.&&hu.y>0.&&hu.y<1.){vec4 c=textureGrad(uHero,hu,dx/uHeroR.zw,dy/uHeroR.zw);",
    "  vec3 cc=c.rgb/max(c.a,.004);alb=mix(alb,cc*cc,c.a*mix(1.,wear,.80));gloss=mix(gloss,.62,c.a);}",
    "#endif",
    " if(uPlayA>.003){",
    "#ifdef HOME",
    "  for(int i=0;i<2;i++){vec4 z=uZone[i],s=uZS[i];vec2 q=p-z.xy;float d=rbox(q,z.zw,.05);",
    "   float e=fwidth(d)+.003;float in_=(1.-smoothstep(-e,e,d+(n2.g-.5)*.04))*uPlayA;",
    "   vec3 zc=mix(ink*1.5,vec3(.05,.115,.085),s.x*.8+s.w*.35);",
    "   float side=i==0?1.:-1.;float far=length(q-vec2(side*z.z,.0));float fill=smoothstep(far-.10,far+.10,s.y*(z.z*2.3))*step(.001,s.y);",
    "   zc=mix(zc,vec3(.047,.716,.309),fill);",
    "   alb=mix(alb,zc,in_*mix(1.,wear,.55));cover=max(cover,in_*.80);gloss=mix(gloss,1.2,in_);emi+=vec3(.02,.30,.14)*fill*in_*.55;",
    "   float br=ln(d+.075,.018)*in_;alb=mix(alb,mix(cream,ink,fill),br*wear*.9);}",
    "#endif",
    "  vec2 pu=(p-uPlayR.xy)/uPlayR.zw;if(pu.x>0.&&pu.x<1.&&pu.y>0.&&pu.y<1.){vec4 c=textureGrad(uPlay,pu,dx/uPlayR.zw,dy/uPlayR.zw);",
    "   vec3 cc=c.rgb/max(c.a,.004);cc*=cc;",
    "#ifdef HOME",
    "   for(int i=0;i<2;i++){vec4 z=uZone[i],s=uZS[i];vec2 q=p-z.xy;if(rbox(q,z.zw,.05)<0.){float side=i==0?1.:-1.;",
    "    float far=length(q-vec2(side*z.z,.0));cc=mix(cc,ink,smoothstep(far-.10,far+.10,s.y*(z.z*2.3))*step(.001,s.y));}}",
    "#endif",
    "   alb=mix(alb,cc,c.a*uPlayA*mix(1.,wear,.62));emi*=1.-c.a;cover=max(cover,max(smoothstep(.1,.6,c.a),smoothstep(.03,.30,textureLod(uPlay,pu,4.5).a)*.93)*uPlayA);gloss=mix(gloss,1.15,c.a*uPlayA);}",
    // two strips of red floor tape slapped across a wrong call
    "#ifdef HOME",
    "  for(int i=0;i<2;i++){vec4 z=uZone[i],s=uZS[i];if(s.z>.001){vec2 q=p-z.xy;",
    "   for(int k=0;k<2;k++){float sg=k==0?1.:-1.;vec2 ax=normalize(vec2(z.z*.92,z.w*1.05*sg));float len=length(vec2(z.z*.92,z.w*1.05))*1.08;",
    "    float g=clamp(s.z*2.-float(k),0.,1.);vec2 r=vec2(dot(q,ax),dot(q,vec2(-ax.y,ax.x)));",
    "    float torn=(textureLod(uNoise,vec2(r.y*2.3,float(k)*.3),0.).g-.5)*.16;",
    "    float inn=step(-len+torn,r.x)*step(r.x,-len+2.*len*g+torn)*(1.-smoothstep(.115,.13,abs(r.y)));",
    "    float cr=textureLod(uNoise,r*vec2(.25,1.6)+float(k)*.4,0.).r;",
    "    alb=mix(alb,vec3(.86,.060,.085)*(.62+.6*cr),inn);tilt+=inn*vec2(cr-.5,0.)*.10;gloss=mix(gloss,.55,inn);",
    "    float sh=step(-len,r.x)*step(r.x,-len+2.*len*g)*smoothstep(.19,.12,abs(r.y))*(1.-inn);alb*=1.-.45*sh;}}}",
    "#endif",
    " }",
    // heat comes up through the seams, from the edges of the floor inward; under the words it stays cold
    " float hm=hotAt(p);if(hm>.002){hm*=(1.-cover)*smoothstep(-20.8,-19.5,p.y);",
    "  float sm=max(t.a,textureLod(uWood,p*.25,2.6).a*2.2);float fl=.16+1.45*pow(textureLod(uNoise,p*.09+vec2(uT*.03,-uT*.055),0.).r,1.7);",
    "  alb*=mix(vec3(1.),vec3(.50,.27,.16),hm*.9);emi+=(vec3(2.7,.52,.045)*sm*fl*1.9+vec3(.26,.036,.003)*(.3+n2.r)*fl)*hm*hm;",
    "  gloss*=1.+hm*.2;}",
    " for(int i=0;i<2;i++){vec4 r=uRing[i];if(r.w>.003){vec2 q=p-r.xy;float l=length(q)+1e-4;float g=exp(-pow((l-r.z)*5.,2.))*r.w;",
    "  tilt+=q/l*g*.16;emi+=alb*g*1.1;}}",
    "}",
  ].join("\n");

  var ICE = [
    "uniform sampler2D uIceT,uIceP;uniform vec4 uIceR;uniform float uCarve;",
    "void ice(vec2 p,vec3 V,out vec3 alb,out vec3 emi,out float gloss,out vec2 tilt){",
    " vec2 q=p-V.xz/max(V.y,.2)*.085;",                                        // the paint sits under the ice, not on it
    " vec4 t=texture(uIceT,p*.16),f=texture(uIceT,p*.53+.31);vec4 n=texture(uNoise,p*.05);",
    " alb=mix(vec3(.54,.69,.77),vec3(.80,.885,.92),n.r*.75+f.r*.3);emi=vec3(0.);",
    " float R=0.,B=0.,inkA=0.;vec2 c=q-vec2(0.,-8.4);",
    " float a=fwidth(length(c))+.004;",
    "#ifdef RINK",                                   // the attacking end: goal line, crease, the two circles and their dots
    " float az=fwidth(q.y)+.004,ax=fwidth(q.x)+.004;vec2 g=q-vec2(0.,-13.4);float gl0=length(g*vec2(1.,1.05));",
    " float cr=(1.-smoothstep(2.55,2.55+a,gl0))*step(0.,g.y);alb=mix(alb,vec3(.20,.50,.74),cr*.62);R=max(R,(1.-smoothstep(.055,.055+a,abs(gl0-2.6)))*step(0.,g.y));",
    " R=max(R,1.-smoothstep(.06,.06+az,abs(g.y)));B=max(B,1.-smoothstep(.20,.20+az,abs(q.y-1.4)));",
    " vec2 f1=vec2(abs(q.x)-7.4,q.y+7.6);float fl=length(f1);R=max(R,1.-smoothstep(.06,.06+a,abs(fl-3.5)));R=max(R,1.-smoothstep(.33,.33+a,fl));",
    " vec2 fk=abs(f1);R=max(R,(1.-smoothstep(.045,.045+az,abs(fk.y-.42)))*step(.55,fk.x)*step(fk.x,1.65));R=max(R,(1.-smoothstep(.045,.045+ax,abs(fk.x-.55)))*step(.42,fk.y)*step(fk.y,1.15));",
    " R=max(R,(1.-smoothstep(.045,.045+az,abs(fk.y-.55)))*step(3.5,fk.x)*step(fk.x,4.1));",
    "#else",
    " R=max(R,1.-smoothstep(.07,.07+a,abs(length(c)-4.6)));",
    " R=max(R,1.-smoothstep(.07,.07+a,abs(length(c-vec2(-13.,0.))-4.6)));R=max(R,1.-smoothstep(.07,.07+a,abs(length(c-vec2(13.,0.))-4.6)));",
    " float az=fwidth(q.y)+.004;B=max(B,1.-smoothstep(.17,.17+az,abs(q.y+17.)));R=max(R,1.-smoothstep(.17,.17+az,abs(q.y-.2)));",
    // hash marks beside the circle
    " vec2 k=abs(c);R=max(R,(1.-smoothstep(.05,.05+az,abs(k.y-.65)))*step(4.62,k.x)*step(k.x,5.4));",
    "#endif",
    " alb=mix(alb,vec3(.62,.045,.055),R*.86);alb=mix(alb,vec3(.03,.13,.47),B*.86);",
    " vec2 u=(q-uIceR.xy)/uIceR.zw;if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){vec4 m=texture(uIceP,u);",
    "  float row=u.y<.5?0.:1.;float fr=clamp(uCarve*2.-row,0.,1.)*1.12-.06;float rag=(n.g-.5)*.03+(f.g-.5)*.05;",
    "  float on=smoothstep(fr+.012,fr-.012,u.x+rag);vec3 mc=m.rgb/max(m.a,.004);",
    "  inkA=m.a*on;alb=mix(alb,mc*mc,inkA*(.99-.06*f.r));",
    // a ridge of snow rides on the cutting edge
    "  float ed=exp(-pow((u.x+rag-fr)*42.,2.))*m.a*step(.001,fr)*step(fr,1.05);alb=mix(alb,vec3(.97),ed);emi+=vec3(.25,.3,.33)*ed;}",
    " alb=mix(alb,vec3(.95,.97,.985),clamp(t.g*.75+f.g*.35,0.,1.)*(.62-.30*inkA));",
    " tilt=(n.rg-.5)*.020+(t.g-.5*f.g)*.05;gloss=(1.-.75*clamp(t.g+f.g*.5,0.,1.))*(1.-.6*inkA);}",
  ].join("\n");

  var SH = {
    floorV: HEAD + "in vec3 aP;uniform mat4 uVP;out vec3 vP;void main(){vP=aP;gl_Position=uVP*vec4(aP,1.);}",
    floorF: HEAD + "#define HOME\n" + COMMON + REFLECT + WOOD + ICE + [
      "in vec3 vP;out vec4 o;",
      "void main(){vec2 p=vP.xz;vec3 V=uCam-vP;float dist=length(V);V/=dist;vec2 dx=dFdx(p),dy=dFdy(p);",
      " vec3 alb,emi;float gl;vec2 ti;float isIce=0.;float ao=1.;",
      // one call each: inlined twice, the D3D compiler took seconds on a cold cache
      " alb=vec3(0.);emi=vec3(0.);gl=1.;ti=vec2(0.);if(uLift<.999)wood(p,dx,dy,alb,emi,gl,ti);",
      "#ifdef DEEP",
      " if(uLift>=.0005){vec3 a2,e2;float g2;vec2 t2;ice(p,V,a2,e2,g2,t2);",
      "  if(uLift>=.999){alb=a2;emi=e2;gl=g2;ti=t2;isIce=1.;}",
      "  else{vec2 cell=floor(p/CELL);float u=panelU(cell);",
      "   if(u>0.){alb=a2;emi=e2;gl=g2;ti=t2;isIce=1.;}",
      // the shade a lifted sheet throws on the ice, and the lip of the ones still down
      "   float sh=0.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 c=cell+vec2(i,j);float v=panelU(c);if(v>0.&&v<.75){",
      "     vec2 q=abs(p-(c+.5)*CELL-vec2(.25,.1)*v*3.)-CELL*.5*(1.-v*.35);sh=max(sh,smoothstep(.10+v*1.2,-.10-v*.5,max(q.x,q.y))*(1.-v)*.72);}",
      "     else if(v<=0.&&isIce>.5){vec2 q=abs(p-(c+.5)*CELL)-CELL*.5;sh=max(sh,smoothstep(.34,.0,length(max(q,0.)))*.62);}}",
      "   ao=1.-sh*isIce;}}",
      "#endif",
      " vec3 N=normalize(vec3(ti.x,1.,ti.y));float nv=clamp(dot(N,V),0.,1.);vec3 R=reflect(-V,N);R.y=abs(R.y);",
      " float fr=pow(1.-nv,5.);",
      " vec3 lit=lightAt(p)*ballShadow(p);",
      // the hoop's own shadow on the lane
      " float hs=abs(length(p-vec2(.35,-12.55-uHoist*.2))-.62);lit*=1.-.38*smoothstep(.12,.0,hs)*smoothstep(1.2,.0,uHoist)*(1.-isIce);",
      " vec3 c=alb*lit*mix(1.05,.92,isIce)*ao;",
      " float F=mix(.030+.62*fr,.040+.70*fr,isIce)*gl;",
      " c+=mirror(vP,R,mix(.017,.030,isIce)*(1.5-.5*min(gl,1.)))*F*ao;",
      " c+=emi;",
      // the far apron falls into the dark; wet-looking falloff at the edges
      " float ap=smoothstep(-23.5,-15.5,p.y)*smoothstep(15.,8.6,abs(p.x));c*=mix(mix(.22,.50,isIce),1.,ap);",
      " vec2 sc=gl_FragCoord.xy;c+=(h12(sc+fract(uT)*61.)-.5)*.010;",
      " o=vec4(tone(max(c,0.)),1.);}",
    ].join("\n"),

    bgV: HEAD + "in vec2 aP;uniform mat4 uInv;out vec3 vD;void main(){gl_Position=vec4(aP,.99999,1.);vec4 a=uInv*vec4(aP,1.,1.);vec4 b=uInv*vec4(aP,-1.,1.);vD=a.xyz/a.w-b.xyz/b.w;}",
    // the bowl: crowd as out-of-focus points of light, tiers, light rigs with haze
    bgF: HEAD + COMMON + PEOPLE + [
      "in vec3 vD;out vec4 o;",
      "vec3 crowd(vec2 g,float sz,float seed){vec2 c=floor(g),f=fract(g)-.5;float h=h12(c+seed);vec2 j=vec2(h12(c+seed+1.7),h12(c+seed+4.1))-.5;",
      " float r=sz*(.45+.55*h12(c+seed+9.));float d=length(f-j*2.*(.48-r));float disc=smoothstep(r,r*.72,d)*(.55+.45*smoothstep(r*.4,r,d));",
      " float tw=.55+.45*sin(uT*(.4+h*1.6)+h*40.);vec3 col=mix(vec3(1.,.55,.26),vec3(.42,.62,.86),step(.62,h12(c+seed+2.)));col=mix(col,vec3(1.,.93,.84),step(.86,h12(c+seed+6.)));",
      " float fl=step(.985,h12(c+floor(uT*7.+h*9.)+seed))*uCrowd;",
      " return col*disc*smoothstep(.55,.75,h)*(.012+.085*tw*h*h*h)*(1.+uCrowd*2.4)+vec3(1.)*disc*fl*1.6;}",
      "void main(){vec3 d=normalize(vD);float t=(d.z<-.02)?(uCam.z+30.)/-d.z:200.;vec3 q=uCam+d*t;",
      " vec3 c=mix(vec3(.0065,.0052,.0048),vec3(.010,.015,.022),uCold);",
      " if(d.z<-.02){float y=q.y,x=q.x;float bowl=smoothstep(2.0,2.2,y)*smoothstep(13.,8.,y);",
      "  float tier=smoothstep(.0,.12,abs(y-7.1)-.34);",
      "  vec3 k=crowd(vec2(x*.9,y*1.15)*.62,.46,1.)*.40+crowd(vec2(x+.4,y*1.3+.3)*1.7,.22,21.)*1.1;",
      "  c+=(k+fans(vec2(x,y),.030)*((.30+.70*uDim)*smoothstep(.0,.14,uDim))*mix(vec3(1.),vec3(.8)+uCrowdC*5.,uCrowd)*smoothstep(10.5,3.0,y)*mix(1.,.45,smoothstep(1.,6.,uHoist))*mix(1.,.45,smoothstep(8.,24.,abs(x))))*bowl*tier;",
      "  c+=uCrowdC*uCrowd*bowl*.022*smoothstep(9.,2.,y);",
      "  c+=vec3(1.,.62,.32)*.012*exp(-pow((y-7.1)*2.2,2.))*uDim;",
      // rigs: rows of lamps hung high, with a soft halo
      "  for(int i=0;i<2;i++){float b=i==0?uBank.z:uBank.w;float ly=11.2+float(i)*2.2,lx=0.;vec2 e=vec2(x-lx,y-ly);float g=abs(e.x);",
      "   float cellx=fract(e.x/1.15)-.5;float lamp=smoothstep(.36,.20,length(vec2(cellx*1.15,e.y)))*step(g,24.);",
      "   c+=vec3(1.,.93,.82)*lamp*b*5.*uDim;c+=vec3(1.,.80,.56)*b*uDim*.26*exp(-abs(e.y)*.75)*smoothstep(30.,8.,g);}",
      " }",
      " c+=mix(vec3(1.,.74,.48),vec3(.7,.86,1.),uCold)*.012*dot(uBank,vec4(.25))*uDim*smoothstep(-.12,.30,d.y);",
      " c+=(h12(gl_FragCoord.xy+fract(uT)*61.)-.5)*.010;o=vec4(tone(max(c,0.)),1.);}",
    ].join("\n"),

    // everything solid. uKind 0 paint, 1 ball, 2 glass, 3 LED board, 4 net, 5 clock face
    meshV: HEAD + [
      "in vec3 aP,aN;in vec2 aUV;uniform mat4 uVP,uM;uniform float uMorph;uniform int uKind;out vec3 vP,vN,vL;out vec2 vUV;",
      "#ifdef GOALNET",
      "uniform vec4 uHit;uniform vec3 uHitV;",
      "#endif",
      "void main(){vec3 p=aP,n=aN;if(uKind==1){vec3 u=normalize(aP);float r=length(u.xz)/1.10,h=abs(u.y)/.40;vec3 k=u/max(r,h);",
      "  float cap=step(r,h);vec3 kn=mix(vec3(normalize(u.xz+1e-5),0.).xzy,vec3(0.,sign(u.y),0.),cap);p=mix(u,k,uMorph);n=normalize(mix(u,kn,uMorph));vL=p;",
      "#ifdef EGG",                                   // a football: longer than it is wide, and pointed
      "  p.xz=u.xz*.60*pow(max(1.-u.y*u.y,0.),.14);n=normalize(vec3(u.x,u.y*.62,u.z));",
      "#endif",
      " }else vL=aP;",
      "#ifdef GOALNET",                               // the length of the normal says how free that bit of netting is
      " if(uKind==6){float k=length(aN)-1.;vec3 e=aP-uHit.xyz;p+=uHitV*uHit.w*exp(-dot(e,e)*.55)*k;n=normalize(aN);}",
      "#endif",
      " vec4 w=uM*vec4(p,1.);vP=w.xyz;vN=normalize(mat3(uM)*n);vUV=aUV;gl_Position=uVP*w;}",
    ].join("\n"),
    meshF: HEAD + COMMON + [
      "in vec3 vP,vN,vL;in vec2 vUV;uniform int uKind;uniform vec4 uCol;uniform float uMorph,uHot,uAlpha;uniform sampler2D uTex,uBump;out vec4 o;",
      "void main(){vec3 N=normalize(vN),V=normalize(uCam-vP);if(dot(N,V)<0.&&uKind!=1)N=-N;",
      " vec3 L=lightAt(vP.xz);vec3 c;float a=1.;",
      " vec3 floorC=BOUNCE;",
      " float up=N.y*.5+.5;",
      " if(uKind==1){vec3 u=normalize(vL);vec2 uv=vUV;vec3 al=texture(uTex,uv).rgb;al*=al;",
      "  vec2 e=vec2(1./1024.,1./512.);float b0=texture(uBump,uv).r,b1=texture(uBump,uv+vec2(e.x*1.5,0.)).r,b2=texture(uBump,uv+vec2(0.,e.y*1.5)).r;",
      "  vec3 T=normalize(cross(vec3(0.,1.,.001),N)),B=cross(N,T);N=normalize(N+(T*(b0-b1)+B*(b0-b2))*.75*(1.-uMorph));",
      "#ifndef BALLTINT",                            // leather pebble, only where the camera is close enough to see it
      "  {vec3 g=u*34.;float px=length(fwidth(g));float k=smoothstep(.75,.22,px)*(1.-uMorph);if(k>.01){vec3 c0=floor(g),f0=fract(g);float bd=9.;vec3 bv=vec3(0.);",
      "   for(int i=0;i<27;i++){vec3 o3=vec3(i%3-1,(i/3)%3-1,i/9-1);vec3 h3=o3+.5+.34*(vec3(h12(c0.xy+o3.xy+c0.z*7.1+o3.z*7.1),h12(c0.yz+o3.yz+c0.x*5.3+o3.x*5.3+9.),h12(c0.zx+o3.zx+c0.y*3.7+o3.y*3.7+4.))*2.-1.)-f0;",
      "    float d3=dot(h3,h3);if(d3<bd){bd=d3;bv=h3;}}",
      "   float sm=smoothstep(.10,.30,al.r)*k;vec3 t3=bv-N*dot(bv,N);N=normalize(N-t3*sm*.62);al*=mix(1.,1.12-.42*smoothstep(.10,.50,bd),sm);}}",
      "#endif",
      "  vec3 pk=vec3(.012,.013,.015);float rr=length(vL.xz);float top=step(.36,abs(vL.y));",
      "  pk=mix(pk,vec3(.10),top*(smoothstep(.02,.0,abs(rr-.80))));pk+=vec3(.02)*step(.5,fract(atan(vL.x,vL.z)*24.))*(1.-top);",
      "#ifdef SEAMS",                                  // a baseball: two rows of red thread
      "  {float F=u.z-3.0*(u.x*u.x-u.y*u.y);vec3 g=vec3(-6.*u.x,6.*u.y,1.);g-=u*dot(g,u);float sd=F/length(g);float al1=atan(u.y,u.x)*11.+u.z*7.;",
      "   float s1=abs(fract(al1+abs(sd)*5.5)-.5);float th=smoothstep(.20,.12,s1)*smoothstep(.135,.12,abs(sd))*smoothstep(.02,.035,abs(sd));",
      "   al*=1.-.30*smoothstep(.030,.0,abs(sd));al=mix(al,vec3(.50,.022,.026),th);}",
      "#endif",
      "#ifdef BALLTINT",
      "  al=mix(al*BALLTINT,pk,smoothstep(.35,.7,uMorph));",
      "#else",
      "  al=mix(al*vec3(.86,.66,.55),pk,smoothstep(.35,.7,uMorph));",
      "#endif",
      "  vec3 K=KEY;float df=max(dot(N,K),0.);float wrap=max((dot(N,K)+.35)/1.35,0.);",
      "  c=al*L*(wrap*1.10+.10);",
      "  float near=clamp(1.4-(vP.y)*.55,0.,1.);c+=al*floorC*lightAt(vP.xz)*(1.-up)*.95*near;",
      "  vec3 H=normalize(K+V);float sp=pow(max(dot(N,H),0.),mix(26.,60.,uMorph));c+=L*sp*mix(.13,.045,uMorph);",
      "  vec3 R=reflect(-V,N);c+=L*smoothstep(.80,.96,R.y)*.10*(1.-.88*uMorph);",
      "  float rim=pow(1.-max(dot(N,V),0.),3.2);c+=(mix(vec3(1.,.78,.5),vec3(.8,.92,1.),uCold)*.20*uDim*dot(uBank,vec4(.25))+uCrowdC*uCrowd*.6)*rim*(.4+.6*up);",
      "  c=mix(c,c*vec3(1.1,.72,.45),uHot);c+=vec3(2.6,.40,.02)*uHot*(rim*.95+.035+.10*(1.-up));",
      " }else if(uKind==2){vec2 q=abs(vUV-.5)*2.;float ed=max(smoothstep(.945,.955,q.x),smoothstep(.915,.93,q.y));",
      "  vec2 s=abs(vec2(vUV.x-.5,(vUV.y-.70))*vec2(3.1,1.9));float bx=max(s.x-.50,s.y-.37);float sq=smoothstep(.045,.035,abs(bx));",
      "  float ln=max(ed,sq);float gl=smoothstep(.2,1.,fract((vUV.x+vUV.y*.55)*1.1+.18))*.05;",
      "  c=vec3(.92,.95,.93)*ln*(L*.55+.18)+vec3(.7,.86,.9)*(.045+gl)*(.3+.7*uDim)+uCrowdC*uCrowd*(.12+.5*ln);a=mix(.16,1.,ln);",
      " }else if(uKind==3){vec2 uv=vec2(vP.x/24.+uT*.012,vUV.y);vec3 l=texture(uLed,uv).rgb;l*=l;vec2 g=fract(vec2(vP.x*24.,vP.y*24.))-.5;",
      "  float px=fwidth(vP.x)*24.;float dt=mix(smoothstep(.48,.30,length(g))*1.6,.85,smoothstep(.28,.55,px));",
      "  c=(l*1.5*dt+vec3(.004,.010,.008))*((.55+.45*uDim)*smoothstep(.0,.14,uDim))*mix(1.,.34,smoothstep(1.,6.,uHoist))+uCrowdC*uCrowd*l*2.;",
      " }else if(uKind==5){vec3 l=texture(uTex,vUV).rgb;c=l*l*3.4;",
      "#ifdef PRINT",                                  // boards, wall pads and signs: a printed, lit surface
      " }else if(uKind==7){vec3 l=texture(uTex,vUV).rgb;l*=l;vec3 K=KEY;c=l*(L*(max(dot(N,K),0.)*.55+.42)+uCrowdC*uCrowd*.10);vec3 R=reflect(-V,N);c+=L*.05*smoothstep(.2,.9,R.y);",
      "#endif",
      "#ifdef GOALNET",
      " }else if(uKind==6){vec2 g=abs(fract(vUV)-.5);vec2 fw=fwidth(vUV);float wd=.055;vec2 k=smoothstep(wd+fw,wd*vec2(.3),.5-g);float far=smoothstep(.30,.75,max(fw.x,fw.y));float k1=mix(max(k.x,k.y),.17,far);",
      "  a=k1*uCol.a;c=uCol.rgb*(L*.85+.03)*(1.+uCrowdC*uCrowd*2.);",
      "#endif",
      " }else{vec3 K=KEY;float df=max(dot(N,K),0.)*.8+.22*up+.12;c=uCol.rgb*L*df+uCol.rgb*floorC*(1.-up)*.35*uDim;",
      "  vec3 H=normalize(K+V);c+=L*pow(max(dot(N,H),0.),40.)*.35*uCol.a;c+=uCol.rgb*uCrowdC*uCrowd*.5+vec3(2.6,.5,.05)*uHot*.25*uCol.r;}",
      " o=vec4(tone(max(c,0.)),1.)*a*uAlpha;}",
    ].join("\n"),

    // the changeover: one instance per 4x8 sheet
    panelV: HEAD + COMMON + [
      "in vec3 aP,aN;in vec2 aI;uniform mat4 uVP;out vec3 vP,vN,vF;out vec2 vQ;",
      "mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}",
      "void main(){float u=panelU(aI);vec2 c=(aI+.5)*CELL;vec3 l=aP*vec3(CELL.x*.5,.035,CELL.y*.5);vQ=c+l.xz;vF=aN;",
      " if(u<=0.||u>=1.){gl_Position=vec4(2.,2.,2.,1.);vP=vec3(0.);vN=aN;return;}",
      " float h=h12(aI+3.);float pr=smoothstep(0.,.34,u);float fl=max(u-.22,0.)/.78;float f2=fl*fl;",
      " float sd=c.x+(h-.5)*2.2>0.?1.:-1.;",
      " vec3 q=l;q.z+=CELL.y*.5;float ax=pr*.42+f2*(1.5+h);q.yz=rot(-ax)*q.yz;q.z-=CELL.y*.5;",
      " vec3 n=aN;n.yz=rot(-ax)*n.yz;float az=-sd*f2*(1.8+h*1.4);q.xy=rot(az)*q.xy;n.xy=rot(az)*n.xy;",
      " q.x+=c.x+sd*f2*(9.+h*7.);q.y+=.035+sin(min(fl,1.)*2.4)*(1.7+h*1.6)+f2*1.4;q.z+=c.y-f2*(2.+h*3.);",
      " vP=q;vN=n;gl_Position=uVP*vec4(q,1.);}",
    ].join("\n"),
    panelF: HEAD + "#define HOME\n" + COMMON + WOOD + [
      "in vec3 vP,vN,vF;in vec2 vQ;out vec4 o;",
      "void main(){vec3 N=normalize(vN),V=normalize(uCam-vP);vec3 alb,emi;float gl;vec2 ti;vec2 dx=dFdx(vQ),dy=dFdy(vQ);wood(vQ,dx,dy,alb,emi,gl,ti);",
      " vec4 n=texture(uNoise,vQ*vec2(.9,.12));",
      " if(vF.y<-.5){alb=vec3(.40,.265,.145)*(.65+.6*n.r);vec2 g=abs(fract(vQ/CELL)-.5);alb*=mix(1.,.35,max(step(.45,g.x),step(.475,g.y)));}",
      " else if(vF.y<.5)alb=vec3(.46,.31,.17)*(.55+.7*step(.5,fract(vP.y*30.)));",
      " if(dot(N,V)<0.)N=-N;vec3 K=KEY;float df=max(dot(N,K),0.)*.95+.14;",
      " vec3 L=lightAt(vP.xz);vec3 H=normalize(K+V);vec3 c=alb*L*df+L*pow(max(dot(N,H),0.),70.)*1.1*step(.5,vF.y);c+=vec3(.5,.62,.7)*alb*.22*(1.-N.y)*uDim;",
      " o=vec4(tone(max(c,0.)),1.);}",
    ].join("\n"),

    // camera-facing sprites, one draw, premultiplied: alpha 0 = additive
    partV: HEAD + "in vec2 aC;in vec4 aX;in vec4 aK;uniform mat4 uVP;uniform vec3 uRight,uUp;out vec2 vC;out vec4 vK;void main(){vC=aC;vK=aK;gl_Position=uVP*vec4(aX.xyz+(uRight*aC.x+uUp*aC.y)*aX.w,1.);}",
    partF: HEAD + "in vec2 vC;in vec4 vK;uniform float uDim;out vec4 o;void main(){float d=length(vC);float a=smoothstep(1.,.1,d);a*=a;o=vec4(vK.rgb*a,vK.a>0.?a*vK.a:0.);}",
    beamV: HEAD + "in vec4 aP;in vec4 aK;in float aS;uniform mat4 uVP;out vec4 vK;out vec2 vS;void main(){vK=aK;vS=vec2(aS,aP.w);gl_Position=uVP*vec4(aP.xyz,1.);}",
    beamF: HEAD + "in vec4 vK;in vec2 vS;out vec4 o;void main(){float e=1.-vS.x*vS.x;o=vec4(vK.rgb*e*e*vK.a*(.25+.75*vS.y*vS.y),0.);}",

    // stage flames: two sheets of fire either side of the goal
    flameV: HEAD + "in vec2 aP;in float aI;uniform mat4 uVP;uniform vec3 uRight;uniform vec4 uFlame;out vec2 vU;out float vI;void main(){vU=aP*.5+.5;vI=aI;vec3 b=vec3(aI*uFlame.x,-.05,uFlame.y);gl_Position=uVP*vec4(b+uRight*aP.x*uFlame.z*.34+vec3(0.,vU.y*uFlame.z,0.),1.);}",
    flameF: HEAD + [
      "in vec2 vU;in float vI;uniform sampler2D uNoise;uniform float uT;uniform vec4 uFlame;out vec4 o;",
      "void main(){vec2 u=vec2(vU.x-.5,vU.y);float a=clamp(uFlame.w,0.,1.);float t=uT*1.25+vI*3.7;",
      " float n=texture(uNoise,vec2(u.x*.42+vI*.21,u.y*.36-t*.62)).r,m=texture(uNoise,vec2(u.x*1.3-vI*.3,u.y*.85-t*1.05)).g;",
      " float h=u.y/max(.05,a);float x=u.x+(n-.5)*.42*h+sin(t*5.+h*4.)*.025*h;",
      " float w=.20*(1.-h*.72)*smoothstep(-.02,.10,h+.02)+.02;float d=1.-abs(x)/w;float f=d*1.25-(m*.95+n*.35)*(.30+h*1.15)+.30;",
      " f*=smoothstep(1.02,.62,h);f=clamp(f,0.,1.);vec3 c=mix(vec3(.95,.11,.008),vec3(2.1,.72,.07),smoothstep(.15,.55,f));c=mix(c,vec3(2.6,1.95,.95),smoothstep(.55,1.,f));",
      " float g=exp(-dot(vec2(u.x*3.4,(u.y-.22*a)*1.7),vec2(u.x*3.4,(u.y-.22*a)*1.7))*2.2);",
      " o=vec4((c*f*1.15+vec3(.55,.16,.025)*g*.45)*a,f*.35*a);}",
    ].join("\n"),

    quadV: HEAD + "in vec2 aP;out vec2 vU;void main(){vU=aP*.5+.5;gl_Position=vec4(aP,0.,1.);}",
    // tileable value noise: r fbm, g finer fbm, b streak-ish ridge, a white
    noiseF: HEAD + [
      "in vec2 vU;out vec4 o;float h(vec2 p,float s){vec3 q=fract(vec3(p.xyx+s)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}",
      "float v(vec2 p,float n,float s){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 a=mod(i,n),b=mod(i+1.,n);return mix(mix(h(a,s),h(vec2(b.x,a.y),s),f.x),mix(h(vec2(a.x,b.y),s),h(b,s),f.x),f.y);}",
      "float fb(vec2 u,float n,float s){float a=.5,r=0.;for(int i=0;i<5;i++){r+=a*v(u*n,n,s+float(i)*7.);n*=2.;a*=.5;}return r/.97;}",
      "void main(){float a=fb(vU,4.,1.),b=fb(vU,16.,31.);float r=1.-abs(fb(vU,8.,63.)*2.-1.);o=vec4(smoothstep(.2,.8,a),smoothstep(.2,.8,b),r*r,h(floor(vU*256.),5.));}",
    ].join("\n"),
    woodF: HEAD + [
      "in vec2 vU;out vec4 o;uniform sampler2D uNoise;float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}",
      "void main(){float x=vU.x*32.,col=floor(x),fx=fract(x);float y=vU.y*3.+h12(vec2(col,3.1))*3.;float bo=mod(floor(y),3.),fy=fract(y);",
      " float id=h12(vec2(col,bo)),id2=h12(vec2(bo+4.,col));vec2 g=vec2(fx*.10+id*7.,vU.y*1.0+id2*5.);",
      " float w=textureLod(uNoise,g*vec2(1.,1.),0.).r;float fine=textureLod(uNoise,vec2(fx*.55+id*3.,vU.y*2.+id),0.).g;",
      " float ring=sin((fx*(1.4+id*2.4)+w*3.6+id2*6.)*6.283)*.5+.5;ring=pow(ring,3.);",
      " vec3 a=mix(vec3(.905,.690,.430),vec3(.795,.545,.300),id);a=mix(a,vec3(.66,.42,.215),step(.86,id2)*.75);a=mix(a,vec3(.95,.775,.545),step(id2,.13)*.7);",
      " a*=1.-.13*ring-.12*(fine-.5);a*=.95+.10*w;",
      " float dx=min(fx,1.-fx)*.125,dy=min(fy,1.-fy)*1.333;float s=max(1.-smoothstep(.0012,.0050,dx),1.-smoothstep(.0012,.0050,dy));",
      " a*=1.-.62*s;a*=1.-.10*(1.-smoothstep(.0,.016,dx));o=vec4(a,s);}",
    ].join("\n"),
    // skate marks: long shallow arcs at three scales, plus cloudy snow
    iceF: HEAD + [
      "in vec2 vU;out vec4 o;uniform sampler2D uNoise;float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}",
      "void main(){float s=0.;for(int i=0;i<34;i++){float f=float(i);vec2 c=vec2(h12(vec2(f,1.)),h12(vec2(f,2.)));float r=.18+h12(vec2(f,3.))*1.5;float an=h12(vec2(f,4.))*6.283;",
      "  float span=.10+.32*h12(vec2(f,5.))/r;float wd=.00045+.0010*h12(vec2(f,6.));",
      "  for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++){vec2 q=vU+vec2(a,b)-c+vec2(cos(an),sin(an))*r;float l=length(q);float th=atan(q.y,q.x)-an;th=abs(mod(th+3.1416,6.2832)-3.1416);",
      "   float k=(1.-smoothstep(wd,wd+.0016,abs(l-r)))*smoothstep(span,span*.4,th);s=max(s,k*(.35+.65*h12(vec2(f,7.))));}}",
      " vec4 n=texture(uNoise,vU*2.),m=texture(uNoise,vU);o=vec4(m.r*.6+n.g*.4,s*(.55+.45*n.g),n.b,1.);}",
    ].join("\n"),
  };

  // done(api) is called when the shaders are ready; they compile off the main thread where the
  // browser can (KHR_parallel_shader_compile), so the page never freezes on a first visit.
  // With a surface definition (see /js/ebk-surfaces.js) only that surface's own programs are built.
  function create(canvas, done, def) {
    var gl = null;
    try { gl = canvas.getContext("webgl2", { alpha: false, antialias: true, powerPreference: "high-performance", preserveDrawingBuffer: false }); } catch (e) {}
    if (!gl) { done(null); return; }
    var par = gl.getExtension("KHR_parallel_shader_compile"), all = [];

    var bad = false;
    function prog(vs, fs) {
      var p = gl.createProgram();
      [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (d) {
        var s = gl.createShader(d[0]); gl.bindAttribLocation(p, 0, "aP"); gl.shaderSource(s, d[1]); gl.compileShader(s); gl.attachShader(p, s);
      });
      gl.linkProgram(p); all.push(p); return p;
    }
    function ready(p) {
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        bad = true;
        if (!gl.isContextLost() && window.console) console.warn("EBKFloor: " + (gl.getProgramInfoLog(p) || "") + (gl.getAttachedShaders(p) || []).map(function (s) { return (gl.getShaderInfoLog(s) || "").slice(0, 600); }).join(" "));
      }
      var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
      for (var i = 0; i < n; i++) { var a = gl.getActiveUniform(p, i); u[a.name.replace(/\[0\]$/, "")] = gl.getUniformLocation(p, a.name); }
      return { p: p, u: u, a: function (name) { return gl.getAttribLocation(p, name); } };
    }
    var P = def ? {
      floor: prog(SH.floorV, def.floorF), bg: prog(SH.bgV, def.bgF), mesh: prog(def.meshV || SH.meshV, def.meshF || SH.meshF),
      part: prog(SH.partV, SH.partF), noise: prog(SH.quadV, SH.noiseF), wood: prog(SH.quadV, def.bake === "wood" ? SH.woodF : def.bake === "ice" ? SH.iceF : def.bake),
    } : {
      floor: prog(SH.floorV, SH.floorF), bg: prog(SH.bgV, SH.bgF), mesh: prog(SH.meshV, SH.meshF),
      panel: prog(SH.panelV, SH.panelF), part: prog(SH.partV, SH.partF), beam: prog(SH.beamV, SH.beamF),
      noise: prog(SH.quadV, SH.noiseF), wood: prog(SH.quadV, SH.woodF), ice: prog(SH.quadV, SH.iceF),
    };
    // the court alone compiles fast and is all the tip-off needs; the version with the ice under it
    // follows in the background and is in place long before anyone has scrolled to the changeover
    if (def && def.beams) P.beam = prog(SH.beamV, SH.beamF);
    var deep = null, deepP = null, warm = false;
    // fire is only compiled when a streak is on its way to needing it
    var fire = null, fireP = null, vFire = null;
    function fireReady() {
      if (fire) return true;
      if (!fireP) { fireP = prog(SH.flameV, SH.flameF); return false; }
      if (par && !gl.getProgramParameter(fireP, par.COMPLETION_STATUS_KHR)) return false;
      fire = ready(fireP); return true;
    }
    function deepReady() {
      if (deep) return true;
      if (!deepP) deepP = prog(SH.floorV, SH.floorF.replace("#version 300 es\n", "#version 300 es\n#define DEEP\n"));
      if (par && !gl.getProgramParameter(deepP, par.COMPLETION_STATUS_KHR)) return false;
      deep = ready(deepP); return true;
    }
    (function wait() {
      if (par && !gl.isContextLost() && !all.every(function (p) { return gl.getProgramParameter(p, par.COMPLETION_STATUS_KHR); })) { setTimeout(wait, 24); return; }
      for (var k in P) P[k] = ready(P[k]);
      done(bad ? null : build());
    })();

    function build() {

    /* ---------- textures ---------- */
    var aniso = gl.getExtension("EXT_texture_filter_anisotropic");
    var small = Math.min(screen.width, screen.height) < 700;
    function tex(w, h, data, repeat) {
      var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data || null);
      var wr = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(small || repeat === 2 ? 2 : 8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      gl.generateMipmap(gl.TEXTURE_2D);
      return t;
    }
    var quad = buf([-1, -1, 1, -1, -1, 1, 1, 1]);
    function buf(arr, dyn) {
      var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, arr instanceof Float32Array ? arr : new Float32Array(arr), dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
      return b;
    }
    function vao(attrs) {              // [program, name, buffer, size, stride, offset, divisor]
      var v = gl.createVertexArray(); gl.bindVertexArray(v);
      attrs.forEach(function (a) {
        var l = a[0].a(a[1]); if (l < 0) return;
        gl.bindBuffer(gl.ARRAY_BUFFER, a[2]); gl.enableVertexAttribArray(l);
        gl.vertexAttribPointer(l, a[3], gl.FLOAT, false, (a[4] || 0) * 4, (a[5] || 0) * 4);
        if (a[6]) gl.vertexAttribDivisor(l, a[6]);
      });
      gl.bindVertexArray(null);
      return v;
    }
    function bake(pr, size, src) {
      var t = tex(size, size, null, src ? true : 2), fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.viewport(0, 0, size, size); gl.useProgram(pr.p); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      if (src) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src); gl.uniform1i(pr.u.uNoise, 0); }
      var v = vao([[pr, "aP", quad, 2]]); gl.bindVertexArray(v); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindVertexArray(null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteVertexArray(v);
      gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D);
      return t;
    }
    var T = { noise: bake(P.noise, 256) };
    T.wood = bake(P.wood, def && def.bakeSize ? def.bakeSize : small ? 1024 : 2048, T.noise);
    T.ice = def ? T.wood : bake(P.ice, 1024, T.noise);
    ["hero", "play", "icep", "clock", "led", "map", "bump", "sign"].forEach(function (k) { T[k] = tex(1, 1, new Uint8Array(k === "map" ? ({ soccer: [232, 232, 230, 255], baseball: [236, 231, 220, 255], football: [118, 58, 30, 255] }[def && def.ball] || [196, 88, 30, 255]) : k === "bump" ? [200, 200, 200, 255] : [0, 0, 0, 0]), k === "led" || k === "map" || k === "bump" || k === "sign"); });

    var layers = {};
    function paint(name, fn, w, h) {
      var key = name === "ice" ? "icep" : name, L = layers[key];
      if (!L) { L = layers[key] = document.createElement("canvas"); }
      if (w && (L.width !== w || L.height !== h)) { L.width = w; L.height = h; }
      var c = L.getContext("2d");
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, L.width, L.height);
      c.save(); fn(c, L.width, L.height); c.restore();
      gl.bindTexture(gl.TEXTURE_2D, T[key]);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, L);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    }
    function image(key, url, cb) {
      var im = new Image(); im.decoding = "async";
      im.onload = function () { (im.decode ? im.decode() : Promise.resolve()).then(up, up); };      // decoded off the main thread, then handed to the GPU
      function up() {
        if (gl.isContextLost()) return;
        gl.bindTexture(gl.TEXTURE_2D, T[key]); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); if (cb) cb();
      }
      im.src = url;
    }

    /* ---------- geometry ---------- */
    function sphere(nu, nv) {
      var o = [];
      function pt(i, j) { var a = i / nu * Math.PI * 2, b = j / nv * Math.PI, s = Math.sin(b), x = -Math.cos(a) * s, y = Math.cos(b), z = Math.sin(a) * s; o.push(x, y, z, x, y, z, i / nu, 1 - j / nv); }
      for (var j = 0; j < nv; j++) for (var i = 0; i < nu; i++) { pt(i, j); pt(i, j + 1); pt(i + 1, j); pt(i + 1, j); pt(i, j + 1); pt(i + 1, j + 1); }
      return o;
    }
    function boxG(x0, y0, z0, x1, y1, z1) {
      var o = [], F = [[0, 1, 2], [0, -1, 2], [1, 1, 0], [1, -1, 0], [2, 1, 1], [2, -1, 1]], lo = [x0, y0, z0], hi = [x1, y1, z1];
      F.forEach(function (f) {
        var ax = f[0], s = f[1], u = (ax + 1) % 3, v = (ax + 2) % 3, n = [0, 0, 0]; n[ax] = s;
        [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]].forEach(function (c) {
          var p = [0, 0, 0]; p[ax] = s > 0 ? hi[ax] : lo[ax]; p[u] = c[0] ? hi[u] : lo[u]; p[v] = c[1] ? hi[v] : lo[v];
          o.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1]);
        });
      });
      return o;
    }
    function planeZ(x0, y0, x1, y1, z) { return [[x0, y0, 0, 1], [x1, y0, 1, 1], [x0, y1, 0, 0], [x0, y1, 0, 0], [x1, y0, 1, 1], [x1, y1, 1, 0]].reduce(function (o, p) { return o.concat([p[0], p[1], z, 0, 0, 1, p[2], p[3]]); }, []); }
    function torus(R, r, y, z, nu, nv) {
      var o = [];
      function pt(i, j) { var a = i / nu * 6.28318, b = j / nv * 6.28318, cx = Math.cos(a), sx = Math.sin(a), c = Math.cos(b), s = Math.sin(b); o.push(cx * (R + r * c), y + r * s, z + sx * (R + r * c), cx * c, s, sx * c, 0, 0); }
      for (var i = 0; i < nu; i++) for (var j = 0; j < nv; j++) { pt(i, j); pt(i + 1, j); pt(i, j + 1); pt(i, j + 1); pt(i + 1, j); pt(i + 1, j + 1); }
      return o;
    }
    var RIM = { x: 0, y: 2.62, z: -12.9, r: 0.60, R: 0.60 };
    var BOARD_Z = -13.75;
    function mesh(arr, col, kind) { var b = buf(arr); return { v: vao([[P.mesh, "aP", b, 3, 8, 0], [P.mesh, "aN", b, 3, 8, 3], [P.mesh, "aUV", b, 2, 8, 6]]), n: arr.length / 8, col: col, kind: kind || 0 }; }
    // a round bar through a list of points, and a turned solid (a bat, a post pad) along +y
    function tube(pts, r, n) {
      var o = []; n = n || 8;
      for (var i = 0; i < pts.length - 1; i++) {
        var A = pts[i], B = pts[i + 1], d = norm([B[0] - A[0], B[1] - A[1], B[2] - A[2]]), u = norm(cross(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], d)), v = cross(d, u);
        for (var j = 0; j < n; j++) [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]].forEach(function (c) {
          var a = (j + c[1]) / n * 6.28318, ca = Math.cos(a), sa = Math.sin(a), nn = [u[0] * ca + v[0] * sa, u[1] * ca + v[1] * sa, u[2] * ca + v[2] * sa], P = c[0] ? B : A;
          o.push(P[0] + nn[0] * r, P[1] + nn[1] * r, P[2] + nn[2] * r, nn[0], nn[1], nn[2], (j + c[1]) / n, c[0]);
        });
      }
      return o;
    }
    function lathe(prof, n) {                  // [[radius, y], ...]
      var o = [];
      for (var i = 0; i < prof.length - 1; i++) for (var j = 0; j < n; j++) {
        var dy = prof[i + 1][1] - prof[i][1], dr = prof[i + 1][0] - prof[i][0], l = Math.hypot(dy, dr) || 1, ny = -dr / l, nr = dy / l;
        [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]].forEach(function (c) { var q = prof[i + c[0]], a = (j + c[1]) / n * 6.28318; o.push(Math.cos(a) * q[0], q[1], Math.sin(a) * q[0], Math.cos(a) * nr, ny, Math.sin(a) * nr, (j + c[1]) / n, q[1]); });
      }
      return o;
    }
    // a sheet of netting between four corners (a b / d c), n x m cells; free(u, v) 0..1 says how far it may give
    function sheet(a, b, c, d, n, m, cells, free) {
      var o = [], nrm = norm(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - a[0], d[1] - a[1], d[2] - a[2]]));
      function P(u, v) { var q = [0, 1, 2].map(function (k) { return (a[k] * (1 - u) + b[k] * u) * (1 - v) + (d[k] * (1 - u) + c[k] * u) * v; }), f = 1 + (free ? free(u, v) : 0); o.push(q[0], q[1], q[2], nrm[0] * f, nrm[1] * f, nrm[2] * f, u * cells[0], v * cells[1]); }
      for (var j = 0; j < m; j++) for (var i = 0; i < n; i++) [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]].forEach(function (k) { P((i + k[0]) / n, (j + k[1]) / m); });
      return o;
    }
    var HOOP = !def || def.hoop;
    var M = {
      ball: mesh(sphere(small ? 40 : 56, small ? 26 : 36), [1, 1, 1, 1], 1),
    };
    if (HOOP) Object.assign(M, {
      rim: mesh(torus(RIM.r, 0.034, RIM.y, RIM.z, 44, 8).concat(boxG(-0.10, RIM.y - 0.05, BOARD_Z, 0.10, RIM.y + 0.03, RIM.z - RIM.r + 0.02)), [0.80, 0.115, 0.018, 1], 0),
      rack: mesh([].concat(
        boxG(-1.60, 2.36, BOARD_Z - 0.10, 1.60, 2.42, BOARD_Z), boxG(-1.60, 4.28, BOARD_Z - 0.10, 1.60, 4.34, BOARD_Z),
        boxG(-1.62, 2.36, BOARD_Z - 0.10, -1.56, 4.34, BOARD_Z), boxG(1.56, 2.36, BOARD_Z - 0.10, 1.62, 4.34, BOARD_Z),
        boxG(-1.05, 2.9, BOARD_Z - 0.30, -0.93, 14, BOARD_Z - 0.18), boxG(0.93, 2.9, BOARD_Z - 0.30, 1.05, 14, BOARD_Z - 0.18), boxG(-1.05, 3.6, BOARD_Z - 0.28, 1.05, 3.68, BOARD_Z - 0.16)), [0.045, 0.05, 0.05, 0.6], 0),
      pad: mesh(boxG(-1.62, 2.24, BOARD_Z - 0.14, 1.62, 2.40, BOARD_Z + 0.03), [0.010, 0.030, 0.022, 0.4], 0),
      box: mesh(boxG(-1.02, 4.48, BOARD_Z - 0.30, 1.02, 5.44, BOARD_Z - 0.02), [0.012, 0.013, 0.014, 0.8], 0),
      face: mesh(planeZ(-0.96, 4.53, 0.96, 5.39, BOARD_Z), [1, 1, 1, 1], 5),
      glass: mesh(planeZ(-1.55, 2.40, 1.55, 4.30, BOARD_Z + 0.01), [1, 1, 1, 1], 2),
      led: mesh(planeZ(-40, 0.33, 40, 1.57, -21), [1, 1, 1, 1], 3),
      sill: mesh(boxG(-40, 0, -21.3, 40, 0.33, -20.98).concat(boxG(-40, 1.57, -21.3, 40, 1.70, -20.98)), [0.016, 0.016, 0.016, 0.3], 0),
    });
    var props = def && def.props ? def.props({ box: boxG, tube: tube, lathe: lathe, sheet: sheet, torus: torus, planeZ: planeZ, small: small }).map(function (d) { d.m = mesh(d.arr, d.col, d.kind); d.arr = null; return d; }) : [];
    var ground = def && def.ground, floorN = ground ? ground.length / 3 : 0;
    var floorB = buf(ground || [-60, 0, -40, 60, 0, -40, -60, 0, 24, 60, 0, 24]);
    var vFloor = vao([[P.floor, "aP", floorB, 3]]), vBg = vao([[P.bg, "aP", quad, 2]]);
    // panels
    var cells = []; for (var cz = -9; cz <= 1; cz++) for (var cx = -8; cx < 8; cx++) cells.push(cx, cz);
    var pbox = buf(boxG(-1, -1, -1, 1, 1, 1)), cellB = buf(cells);
    var vPanel = P.panel && vao([[P.panel, "aP", pbox, 3, 8, 0], [P.panel, "aN", pbox, 3, 8, 3], [P.panel, "aI", cellB, 2, 0, 0, 1]]);

    /* ---------- the net: 14 strands, verlet ---------- */
    var NC = 14, NR = 7, NODES = NC * NR, np = new Float32Array(NODES * 3), nq = new Float32Array(NODES * 3), nr = new Float32Array(NODES * 3), links = [], netLive = 0;
    (function () {
      for (var j = 0; j < NR; j++) for (var i = 0; i < NC; i++) {
        var f = j / (NR - 1), a = (i + (j % 2) * 0.5) / NC * 6.28318, r = RIM.r * (1 - 0.44 * Math.pow(f, 0.7)) + (j === NR - 1 ? 0.03 : 0), k = (j * NC + i) * 3;
        nr[k] = RIM.x + Math.cos(a) * r; nr[k + 1] = RIM.y - 0.03 - f * 1.02; nr[k + 2] = RIM.z + Math.sin(a) * r;
        if (j) { var o = j % 2 ? [i, (i + 1) % NC] : [(i + NC - 1) % NC, i]; o.forEach(function (u) { links.push((j - 1) * NC + u, j * NC + i); }); }
      }
      np.set(nr); nq.set(nr);
    })();
    var lens = []; for (var li = 0; li < links.length; li += 2) { var A = links[li] * 3, B = links[li + 1] * 3; lens.push(Math.hypot(nr[A] - nr[B], nr[A + 1] - nr[B + 1], nr[A + 2] - nr[B + 2])); }
    var netA = new Float32Array(links.length / 2 * 6 * 8), netB = buf(netA, true);
    var vNet = vao([[P.mesh, "aP", netB, 3, 8, 0], [P.mesh, "aN", netB, 3, 8, 3], [P.mesh, "aUV", netB, 2, 8, 6]]);
    function netHit(vx, vy, vz) {
      netLive = 2.4;
      for (var j = 1; j < NR; j++) for (var i = 0; i < NC; i++) { var k = (j * NC + i) * 3, f = j / (NR - 1); nq[k] -= vx * f * 0.016; nq[k + 1] -= vy * f * 0.016; nq[k + 2] -= vz * f * 0.016; }
    }
    function netStep(dt) {
      if (netLive <= 0) return;
      netLive -= dt;
      var n = 2, h = Math.min(dt, 0.033) / n, damp = Math.pow(0.12, h), b = S.ball, br = S.ballR + 0.03;
      while (n--) {
        for (var k = NC * 3; k < NODES * 3; k += 3) {
          for (var c = 0; c < 3; c++) {
            var v = (np[k + c] - nq[k + c]) * damp; nq[k + c] = np[k + c];
            np[k + c] += v + (nr[k + c] - np[k + c]) * 62 * h * h + (c === 1 ? -7 * h * h : 0);
          }
          var dx = np[k] - b[0], dy = np[k + 1] - b[1], dz = np[k + 2] - b[2], d = Math.hypot(dx, dy, dz);
          if (d < br && d > 0.001) { var p = (br - d) / d; np[k] += dx * p; np[k + 1] += dy * p * 0.4 - (br - d) * 0.35; np[k + 2] += dz * p; }
        }
        for (var it = 0; it < 2; it++) for (var l = 0; l < links.length; l += 2) {
          var i0 = links[l] * 3, i1 = links[l + 1] * 3, ex = np[i1] - np[i0], ey = np[i1 + 1] - np[i0 + 1], ez = np[i1 + 2] - np[i0 + 2], le = Math.hypot(ex, ey, ez) || 1e-4, q = (le - lens[l / 2]) / le * 0.5, pin = links[l] < NC;
          if (!pin) { np[i0] += ex * q; np[i0 + 1] += ey * q; np[i0 + 2] += ez * q; }
          var q1 = pin ? q * 2 : q; np[i1] -= ex * q1; np[i1 + 1] -= ey * q1; np[i1 + 2] -= ez * q1;
        }
      }
      if (netLive <= 0) { np.set(nr); nq.set(nr); }
    }
    function netBuild() {
      var o = 0, e = S.eye, w = 0.0125;
      for (var l = 0; l < links.length; l += 2) {
        var a = links[l] * 3, b = links[l + 1] * 3, dx = np[b] - np[a], dy = np[b + 1] - np[a + 1], dz = np[b + 2] - np[a + 2];
        var v = [e[0] - np[a], e[1] - np[a + 1], e[2] - np[a + 2]], s = norm(cross([dx, dy, dz], v)), n = norm(v);
        [[a, 1], [b, 1], [a, -1], [a, -1], [b, 1], [b, -1]].forEach(function (q) {
          netA[o++] = np[q[0]] + s[0] * w * q[1]; netA[o++] = np[q[0] + 1] + s[1] * w * q[1]; netA[o++] = np[q[0] + 2] + s[2] * w * q[1];
          netA[o++] = n[0] * 0.5; netA[o++] = n[1] * 0.5 + 0.6; netA[o++] = n[2] * 0.5; netA[o++] = 0; netA[o++] = 0;
        });
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, netB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, netA);
    }

    /* ---------- particles ---------- */
    var MAXP = small ? 220 : 420, pX = new Float32Array(MAXP * 8), pv = [], corner = buf([-1, -1, 1, -1, -1, 1, 1, 1]), partB = buf(new Float32Array(MAXP * 8), true);
    var vPart = vao([[P.part, "aC", corner, 2], [P.part, "aX", partB, 4, 8, 0, 1], [P.part, "aK", partB, 4, 8, 4, 1]]);
    var KIND = {
      chalk: { c: [0.93, 0.90, 0.84], a: 0.34, g: -1.5, drag: 3.2, s: [0.05, 0.24], grow: 2.6, life: [0.7, 1.9], up: 1.9, sp: 2.5 },
      dust: { c: [0.85, 0.70, 0.50], a: 0.14, g: 0.05, drag: 2.6, s: [0.05, 0.14], grow: 2.6, life: [0.5, 1.2], up: 0.5, sp: 1.5 },
      ember: { c: [2.2, 0.62, 0.10], a: 0, g: 1.1, drag: 0.7, s: [0.012, 0.034], grow: 0.35, life: [0.9, 2.4], up: 1.4, sp: 0.9 },
      spark: { c: [2.4, 1.9, 1.2], a: 0, g: -7, drag: 0.6, s: [0.012, 0.028], grow: 0.3, life: [0.25, 0.7], up: 2.2, sp: 3.2 },
      snow: { c: [0.92, 0.97, 1.0], a: 0.55, g: -5.2, drag: 1.4, s: [0.018, 0.060], grow: 1.5, life: [0.45, 1.1], up: 2.3, sp: 2.6 },
      grass: { c: [0.085, 0.20, 0.045], a: 0.95, g: -7.5, drag: 1.5, s: [0.012, 0.032], grow: 0.9, life: [0.45, 1.1], up: 2.6, sp: 2.0 },
      clay: { c: [0.62, 0.34, 0.19], a: 0.55, g: -2.6, drag: 2.7, s: [0.03, 0.15], grow: 2.4, life: [0.5, 1.4], up: 1.9, sp: 2.0 },
      water: { c: [0.55, 0.66, 0.75], a: 0.45, g: -7, drag: 1.0, s: [0.010, 0.024], grow: 0.8, life: [0.3, 0.7], up: 2.2, sp: 2.0 },
      mote: { c: [0.42, 0.33, 0.22], a: 0, g: 0, drag: 0.2, s: [0.006, 0.016], grow: 1, life: [5, 11], up: 0.03, sp: 0.10 },
    };
    function rnd(a, b) { return a + Math.random() * (b - a); }
    function burst(kind, x, y, z, n, power, dir) {
      var K = KIND[kind]; if (!K) return;
      power = power == null ? 1 : power;
      for (var i = 0; i < n; i++) {
        if (pv.length >= MAXP) pv.shift();
        var a = Math.random() * 6.283, q = Math.sqrt(Math.random()) * K.sp * power;
        pv.push({ k: K, m: kind, x: x + rnd(-0.06, 0.06), y: y + rnd(0, 0.06), z: z + rnd(-0.06, 0.06),
          vx: Math.cos(a) * q + (dir ? dir[0] : 0), vy: rnd(0.15, 1) * K.up * power + (dir ? dir[1] : 0), vz: Math.sin(a) * q + (dir ? dir[2] : 0),
          s: rnd(K.s[0], K.s[1]), t: 0, l: rnd(K.life[0], K.life[1]), w: Math.random() * 6 });
      }
    }
    function partStep(dt) {
      for (var i = pv.length - 1; i >= 0; i--) {
        var p = pv[i], K = p.k; p.t += dt;
        if (p.t >= p.l) { pv.splice(i, 1); continue; }
        var d = Math.exp(-K.drag * dt); p.vx *= d; p.vz *= d; p.vy = p.vy * d + K.g * dt;
        if (p.m === "ember" || p.m === "mote") { p.vx += Math.sin(p.w + p.t * 3) * 0.5 * dt; p.vz += Math.cos(p.w + p.t * 2.3) * 0.3 * dt; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.y < 0.01) { p.y = 0.01; p.vy = Math.abs(p.vy) * 0.22; p.vx *= 0.7; p.vz *= 0.7; }
      }
    }
    function partFill() {
      for (var i = 0; i < pv.length; i++) {
        var p = pv[i], K = p.k, f = p.t / p.l, fade = p.m === "mote" ? Math.sin(f * 3.14159) : Math.min(1, f * 12) * (1 - f) * (1 - f * 0.3), o = i * 8;
        pX[o] = p.x; pX[o + 1] = p.y; pX[o + 2] = p.z; pX[o + 3] = p.s * (1 + (K.grow - 1) * f);
        var a = K.a ? fade * K.a : fade, lit = K.a ? S.dim * 0.85 + 0.15 : (p.m === "mote" ? S.dim * (0.3 + 0.7 * S.bank[0]) : 1);
        pX[o + 4] = K.c[0] * a * lit; pX[o + 5] = K.c[1] * a * lit; pX[o + 6] = K.c[2] * a * lit; pX[o + 7] = K.a ? a : 0;
      }
    }
    var beamA = new Float32Array(3 * 6 * 9), beamB = buf(beamA, true);
    var vBeam = P.beam && vao([[P.beam, "aP", beamB, 4, 9, 0], [P.beam, "aK", beamB, 4, 9, 4], [P.beam, "aS", beamB, 1, 9, 8]]);

    /* ---------- state ---------- */
    var S = {
      t: 0, eye: [0, 2.5, 6], at: [0, 0, 0], fov: 0.7, roll: 0,
      bank: [1, 1, 1, 1], dim: 1, expo: 1.0, cold: 0, crowd: 0, crowdC: [0.10, 0.9, 0.45],
      spot: [[0, 0, 3, 0], [0, 0, 3, 0], [0, 0, 3, 0]], spotC: [[1, 0.92, 0.78], [1, 0.90, 0.74], [1, 0.95, 0.86]], lamp: [[-9, 11, 3], [9, 11, -2], [0, 12, 7]],
      ball: [0, 0.34, 0], ballR: 0.34, squash: 0, morph: 0, hot: 0, rot: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]), ballOn: true,
      heroR: [-3.3, -3.4, 6.6, 6], playR: [-4.6, -12.9, 9.2, 6], iceR: [-6, -12, 12, 6], playA: 0,
      zone: [[-2.6, -8, 1, 0.4], [2.6, -8, 1, 0.4]], zs: [[0, 0, 0, 0], [0, 0, 0, 0]],
      heat: [0, -9, 0, 0], heatK: [1, 1], flame: [2.9, -14.2, 3.4, 0], hit: [0, 0, 0, 0], hitV: [0, 0, 0], bodyR: 0, rings: [[0, 0, 0, 0], [0, 0, 0, 0]], apron: 2.6, lift: 0, hoist: 0, carve: 0, scale: 1,
    };
    var ringAt = 0;
    function ring(x, z, power) { S.rings[ringAt] = [x, z, 0.15, power]; ringAt ^= 1; }
    function spin(wx, wy, wz, dt) {        // rotate the ball about a world axis
      var a = Math.hypot(wx, wy, wz) * dt; if (a < 1e-5) return;
      var l = Math.hypot(wx, wy, wz), x = wx / l, y = wy / l, z = wz / l, c = Math.cos(a), s = Math.sin(a), k = 1 - c;
      var r = [c + x * x * k, y * x * k + z * s, z * x * k - y * s, x * y * k - z * s, c + y * y * k, z * y * k + x * s, x * z * k + y * s, y * z * k - x * s, c + z * z * k], m = S.rot, o = new Float32Array(9);
      for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) o[i * 3 + j] = r[j] * m[i * 3] + r[3 + j] * m[i * 3 + 1] + r[6 + j] * m[i * 3 + 2];
      S.rot = o;
    }
    function step(dt) {
      partStep(dt); netStep(dt);
      S.rings.forEach(function (r) { if (r[3] > 0.003) { r[2] += dt * 5.2; r[3] *= Math.exp(-dt * 3.6); } });
    }

    /* ---------- frame ---------- */
    var W = 0, H = 0, vp = new Float32Array(16), I4 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    function inv(m) {
      var a = m, o = new Float32Array(16), b = [], i;
      b[0] = a[0] * a[5] - a[1] * a[4]; b[1] = a[0] * a[6] - a[2] * a[4]; b[2] = a[0] * a[7] - a[3] * a[4]; b[3] = a[1] * a[6] - a[2] * a[5]; b[4] = a[1] * a[7] - a[3] * a[5]; b[5] = a[2] * a[7] - a[3] * a[6];
      b[6] = a[8] * a[13] - a[9] * a[12]; b[7] = a[8] * a[14] - a[10] * a[12]; b[8] = a[8] * a[15] - a[11] * a[12]; b[9] = a[9] * a[14] - a[10] * a[13]; b[10] = a[9] * a[15] - a[11] * a[13]; b[11] = a[10] * a[15] - a[11] * a[14];
      var d = b[0] * b[11] - b[1] * b[10] + b[2] * b[9] + b[3] * b[8] - b[4] * b[7] + b[5] * b[6]; d = 1 / d;
      o[0] = (a[5] * b[11] - a[6] * b[10] + a[7] * b[9]) * d; o[1] = (a[2] * b[10] - a[1] * b[11] - a[3] * b[9]) * d; o[2] = (a[13] * b[5] - a[14] * b[4] + a[15] * b[3]) * d; o[3] = (a[10] * b[4] - a[9] * b[5] - a[11] * b[3]) * d;
      o[4] = (a[6] * b[8] - a[4] * b[11] - a[7] * b[7]) * d; o[5] = (a[0] * b[11] - a[2] * b[8] + a[3] * b[7]) * d; o[6] = (a[14] * b[2] - a[12] * b[5] - a[15] * b[1]) * d; o[7] = (a[8] * b[5] - a[10] * b[2] + a[11] * b[1]) * d;
      o[8] = (a[4] * b[10] - a[5] * b[8] + a[7] * b[6]) * d; o[9] = (a[1] * b[8] - a[0] * b[10] - a[3] * b[6]) * d; o[10] = (a[12] * b[4] - a[13] * b[2] + a[15] * b[0]) * d; o[11] = (a[9] * b[2] - a[8] * b[4] - a[11] * b[0]) * d;
      o[12] = (a[5] * b[7] - a[4] * b[9] - a[6] * b[6]) * d; o[13] = (a[0] * b[9] - a[1] * b[7] + a[2] * b[6]) * d; o[14] = (a[13] * b[1] - a[12] * b[3] - a[14] * b[0]) * d; o[15] = (a[8] * b[3] - a[9] * b[1] + a[10] * b[0]) * d;
      return o;
    }
    function resize() {
      W = canvas.clientWidth || window.innerWidth; H = canvas.clientHeight || window.innerHeight;
      var d = Math.min(window.devicePixelRatio || 1, small ? 1.7 : 1.5) * S.scale, w = Math.max(2, Math.round(W * d)), h = Math.max(2, Math.round(H * d));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      camera();
    }
    var V = null;
    function camera() { V = look(S.eye, S.at, S.roll); vp = mul(persp(S.fov, W / Math.max(1, H), 0.12, 160), V); if (S.shift) for (var i = 0; i < 4; i++) { vp[i * 4] += S.shift[0] * vp[i * 4 + 3]; vp[i * 4 + 1] += S.shift[1] * vp[i * 4 + 3]; } }
    function shared(p) {
      var u = p.u;
      gl.useProgram(p.p);
      if (u.uVP) gl.uniformMatrix4fv(u.uVP, false, vp);
      if (u.uT) gl.uniform1f(u.uT, S.t);
      if (u.uDim) gl.uniform1f(u.uDim, S.dim);
      if (u.uCold) gl.uniform1f(u.uCold, S.cold);
      if (u.uExpo) gl.uniform1f(u.uExpo, S.expo);
      if (u.uCrowd) gl.uniform1f(u.uCrowd, S.crowd);
      if (u.uCrowdC) gl.uniform3fv(u.uCrowdC, S.crowdC);
      if (u.uLift) gl.uniform1f(u.uLift, S.lift);
      if (u.uHoist) gl.uniform1f(u.uHoist, S.hoist);
      if (u.uCam) gl.uniform3fv(u.uCam, S.eye);
      if (u.uBank) gl.uniform4fv(u.uBank, S.bank);
      if (u.uSpot) gl.uniform4fv(u.uSpot, [].concat(S.spot[0], S.spot[1], S.spot[2]));
      if (u.uSpotC) gl.uniform3fv(u.uSpotC, [].concat(S.spotC[0], S.spotC[1], S.spotC[2]));
      if (u.uBall) gl.uniform4f(u.uBall, S.ballOn ? S.ball[0] : 900, S.ballOn ? S.ball[1] : -50, S.ball[2], S.bodyR || S.ballR * (1 - 0.45 * S.morph));
      if (u.uBallC) gl.uniform3f(u.uBallC, 0.42 * (1 - S.morph) + 0.01, 0.12 * (1 - S.morph) + 0.01, 0.022 + 0.0 * S.morph);
      if (u.uHeat) gl.uniform4fv(u.uHeat, S.heat);
      if (u.uHeatK) gl.uniform2fv(u.uHeatK, S.heatK);
      if (u.uFlame) gl.uniform4fv(u.uFlame, S.flame);
      if (u.uHeroR) gl.uniform4fv(u.uHeroR, S.heroR);
      if (u.uPlayR) gl.uniform4fv(u.uPlayR, S.playR);
      if (u.uPlayA) gl.uniform1f(u.uPlayA, S.playA);
      if (u.uApron) gl.uniform1f(u.uApron, S.apron);
      if (u.uZone) { gl.uniform4fv(u.uZone, S.zone[0].concat(S.zone[1])); gl.uniform4fv(u.uZS, S.zs[0].concat(S.zs[1])); }
      if (u.uRing) gl.uniform4fv(u.uRing, S.rings[0].concat(S.rings[1]));
      if (S.extra) for (var x in S.extra) if (u[x]) gl.uniform1f(u[x], S.extra[x]);
      var unit = 0;
      [["uNoise", T.noise], ["uLed", T.led], ["uWood", T.wood], ["uHero", T.hero], ["uPlay", T.play], ["uIceT", T.ice], ["uIceP", T.icep]].forEach(function (d) {
        if (!u[d[0]]) return;
        gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, d[1]); gl.uniform1i(u[d[0]], unit++);
      });
      return unit;
    }
    function drawMesh(m, model, opt) {
      var u = P.mesh.u; opt = opt || {};
      gl.uniformMatrix4fv(u.uM, false, model || I4); gl.uniform1i(u.uKind, m.kind); gl.uniform4fv(u.uCol, m.col);
      gl.uniform1f(u.uAlpha, opt.alpha == null ? 1 : opt.alpha); gl.uniform1f(u.uHot, opt.hot || 0);
      gl.bindVertexArray(m.v); gl.drawArrays(gl.TRIANGLES, 0, opt.n || m.n);
    }
    var netM = { v: vNet, n: links.length / 2 * 6, col: [0.92, 0.90, 0.84, 0], kind: 0 };
    function draw() {
      if (gl.isContextLost()) return;
      if (!deep && S.lift > 0) S.lift = 0;
      if (!W) resize(); else camera();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (deep && !warm) {                       // first use of a program can stall: spend it on one pixel now, not mid-scroll
        warm = true; var was = S.lift; S.lift = 0.5; gl.viewport(0, 0, 1, 1); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
        shared(P.panel); gl.bindVertexArray(vPanel); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, 1);
        shared(deep); gl.bindVertexArray(vFloor); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); S.lift = was;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
      // solids first, so the expensive floor pixels they cover are never shaded
      var un = shared(P.mesh), u = P.mesh.u;
      if (u.uHit) { gl.uniform4fv(u.uHit, S.hit); gl.uniform3fv(u.uHitV, S.hitV); }
      gl.uniform1f(u.uMorph, S.morph);
      gl.activeTexture(gl.TEXTURE0 + un); gl.uniform1i(u.uTex, un); gl.uniform1i(u.uBump, un + 1);
      gl.bindTexture(gl.TEXTURE_2D, T.map); gl.activeTexture(gl.TEXTURE0 + un + 1); gl.bindTexture(gl.TEXTURE_2D, T.bump); gl.activeTexture(gl.TEXTURE0 + un);
      if (S.ballOn) {
        var k = S.ballR, sq = S.squash, sy = k * (1 - sq), sx = k * (1 + sq * 0.55), r = S.rot;
        drawMesh(M.ball, new Float32Array([r[0] * sx, r[1] * sy, r[2] * sx, 0, r[3] * sx, r[4] * sy, r[5] * sx, 0, r[6] * sx, r[7] * sy, r[8] * sx, 0, S.ball[0], S.ball[1] - k * sq, S.ball[2], 1]), { hot: S.hot });
      }
      var up = I4; if (S.hoist > 0) { up = new Float32Array(I4); up[13] = S.hoist; }
      function tx(name) { gl.activeTexture(gl.TEXTURE0 + un); gl.bindTexture(gl.TEXTURE_2D, T[name]); }
      props.forEach(function (d) { if (d.blend || (d.show && !d.show(S))) return; if (d.tex) tx(d.tex); drawMesh(d.m, d.model && d.model(S), { hot: d.hot ? S.hot * d.hot : 0 }); });
      if (HOOP && S.hoist < 9) {
        drawMesh(M.rack, up); drawMesh(M.pad, up); drawMesh(M.box, up); drawMesh(M.rim, up, { hot: S.hot * 0.6 });
        gl.bindTexture(gl.TEXTURE_2D, T.clock); drawMesh(M.face, up);
        netBuild(); drawMesh(netM, up);
      }
      if (HOOP) { drawMesh(M.led); drawMesh(M.sill); }
      if (S.lift > 0.0005 && S.lift < 0.999) {
        shared(P.panel); gl.bindVertexArray(vPanel); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, cells.length / 2);
      }
      var FL = S.lift > 0 ? deep : P.floor; shared(FL);
      if (FL.u.uIceR) { gl.uniform4fv(FL.u.uIceR, S.iceR); gl.uniform1f(FL.u.uCarve, S.carve); }
      gl.bindVertexArray(vFloor); gl.drawArrays(floorN ? gl.TRIANGLES : gl.TRIANGLE_STRIP, 0, floorN || 4);
      shared(P.bg); gl.uniformMatrix4fv(P.bg.u.uInv, false, inv(vp)); gl.depthFunc(gl.LEQUAL); gl.depthMask(false);
      gl.bindVertexArray(vBg); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (HOOP && S.hoist < 9) { shared(P.mesh); drawMesh(M.glass, up); }
      if (props.length) { shared(P.mesh); props.forEach(function (d) { if (!d.blend) return; if (d.tex) tx(d.tex); drawMesh(d.m, null, { alpha: d.alpha }); }); }
      if (S.flame[3] > 0.004 && fireReady()) {
        if (!vFire) { var fb = []; [-1, 1].forEach(function (i) { [[-1, -1], [1, -1], [-1, 1], [-1, 1], [1, -1], [1, 1]].forEach(function (c) { fb.push(c[0], c[1], i); }); }); fb = buf(fb); vFire = vao([[fire, "aP", fb, 2, 3, 0], [fire, "aI", fb, 1, 3, 2]]); }
        shared(fire); gl.uniform3f(fire.u.uRight, V[0], V[4], V[8]); gl.bindVertexArray(vFire); gl.drawArrays(gl.TRIANGLES, 0, 12);
      }
      // follow spots: the shaft of light, not only the pool
      var bo = 0;
      for (var i = 0; i < 3 && P.beam; i++) {
        var sp = S.spot[i], lp = S.lamp[i], c = S.spotC[i], pw = sp[3] * S.dim * 0.085; if (pw < 0.0005) continue;
        var ax = [sp[0] - lp[0], -lp[1], sp[1] - lp[2]], sd = norm(cross(ax, [S.eye[0] - sp[0], S.eye[1], S.eye[2] - sp[1]]));
        var vv = [[lp, -0.18, 0], [lp, 0.18, 0], [[sp[0], 0.02, sp[1]], -sp[2] * 0.86, 1], [[sp[0], 0.02, sp[1]], -sp[2] * 0.86, 1], [lp, 0.18, 0], [[sp[0], 0.02, sp[1]], sp[2] * 0.86, 1]];
        vv.forEach(function (q) { beamA.set([q[0][0] + sd[0] * q[1], q[0][1] + sd[1] * q[1], q[0][2] + sd[2] * q[1], 1 - q[2], c[0], c[1], c[2], pw, q[1] > 0 ? 1 : -1], bo); bo += 9; });
      }
      if (bo) { gl.bindBuffer(gl.ARRAY_BUFFER, beamB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, beamA); gl.disable(gl.DEPTH_TEST); shared(P.beam); gl.bindVertexArray(vBeam); gl.drawArrays(gl.TRIANGLES, 0, bo / 9); gl.enable(gl.DEPTH_TEST); }
      if (pv.length) {
        partFill(); gl.bindBuffer(gl.ARRAY_BUFFER, partB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, pX.subarray(0, pv.length * 8));
        shared(P.part); gl.uniform3f(P.part.u.uRight, V[0], V[4], V[8]); gl.uniform3f(P.part.u.uUp, V[1], V[5], V[9]);
        gl.bindVertexArray(vPart); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, pv.length);
      }
      gl.bindVertexArray(null); gl.depthMask(true); gl.depthFunc(gl.LESS);
    }

    function project(p) {
      var x = vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12], y = vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13], w = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15];
      return { x: (x / w * 0.5 + 0.5) * W, y: (0.5 - y / w * 0.5) * H, w: w };
    }
    // screen point -> floor point (null above the horizon)
    function pick(sx, sy) {
      var m = inv(vp), x = sx / W * 2 - 1, y = 1 - sy / H * 2;
      function un(z) { var w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, (m[2] * x + m[6] * y + m[10] * z + m[14]) / w]; }
      var a = un(-1), b = un(1), d = b[1] - a[1]; if (d >= -1e-4) return null;
      var t = -a[1] / d; return [a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t];
    }
    function onFloor(el, x0, z0, x1, z1) {
      var w = el.offsetWidth || 1, h = el.offsetHeight || 1, sx = (x1 - x0) / w, sz = (z1 - z0) / h;
      function row(r) { return [vp[r] * sx, vp[8 + r] * sz, vp[r] * x0 + vp[8 + r] * z0 + vp[12 + r]]; }
      var X = row(0), Y = row(1), Q = row(3), m = [];
      for (var i = 0; i < 3; i++) m.push((X[i] * 0.5 + Q[i] * 0.5) * W, (Q[i] * 0.5 - Y[i] * 0.5) * H, Q[i]);
      var k = 1 / m[8]; m = m.map(function (v) { return +(v * k).toPrecision(7); });
      el.style.transform = "matrix3d(" + [m[0], m[1], 0, m[2], m[3], m[4], 0, m[5], 0, 0, 1, 0, m[6], m[7], 0, m[8]].join(",") + ")";
    }

    if (!def) (function more() { if (gl.isContextLost()) return; if (!deepReady()) setTimeout(more, 60); else if (api && api.onload) api.onload(); })();
    var skin = def ? def.ball : "basketball";
    if (skin) ["map", "bump"].forEach(function (k) { image(k, "/img/hero/" + skin + "-" + k + (skin === "basketball" && k === "map" ? "-2k" : "") + ".webp", function () { api.onload && api.onload(); }); });
    // a hot streak on any surface. n = 0..5; returns the targets, the caller eases S towards them.
    //   1 the goal glows  2 the edges of the floor  3 embers  4 house lights down, a warm spot  5 fire
    function heat(n) {
      n = Math.max(0, Math.min(5, n | 0)); if (n >= 3) fireReady();
      return { edge: [11, 11, 8.6, 7.6, 6.9, 6.3][n], glow: [0, 0, 0.42, 0.55, 0.72, 0.85][n], goal: [0, 0.3, 0.45, 0.6, 0.8, 1][n], house: [1, 1, 1, 0.94, 0.74, 0.46][n], warm: [0, 0, 0, 0.12, 0.55, 0.80][n], ember: [0, 0, 0, 7, 16, 30][n], flame: [0, 0, 0, 0, 0, 1][n], ball: [0, 0, 0, 0, 0.35, 1][n] };
    }
    var api = { S: S, gl: gl, RIM: RIM, deep: deepReady, heat: heat, small: small, paint: paint, burst: burst, ring: ring, spin: spin, step: step, netHit: netHit, draw: draw, resize: resize, camera: camera, project: project, pick: pick, onFloor: onFloor,
      image: image, destroy: function () { pv.length = 0; var x = gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); }, particles: function () { return pv.length; }, clear: function () { pv.length = 0; }, size: function () { return [W, H]; } };
    return api;
    }
  }

  var X = window.EBKFloor = window.EBKFloor || {};       // ebk-surfaces.js adds mount() and the other five surfaces
  X.create = create; X.chunks = { SH: SH, HEAD: HEAD, CORE: CORE, ARENA: ARENA, COMMON: COMMON, REFLECT: REFLECT, WOOD: WOOD, ICE: ICE, PEOPLE: PEOPLE };
})();
