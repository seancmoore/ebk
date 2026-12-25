/* ============================================================
   EBK · SURFACES. Put any page on a real floor:

     var floor = EBKFloor.mount(host, { surface: "nfl" });
     floor.play("right");      floor.play("wrong");      floor.heat(3);

   host      an element with a size. It gets the classes  floor floor--<surface>
             (css/surface.css paints the still picture straight away) and a
             canvas is laid behind its children. The canvas ignores the pointer
             and is hidden from screen readers.
   options   surface   nba | nhl | nfl | cfb | mlb | soccer   (epl, pl = soccer)
             camera    "play" (default) | "wide" | "top"
             heat      0..5
             quality   "auto" (default) | "high" | "low" | "still"
             board     words or a number on the stadium board
             text      lines to paint on the floor, see text()
             shift     [x, y] slides the picture, in half-screens (0.4 = right)
             ball      false hides the ball
             ribbon    words for the ribbon boards (default: a light pattern, no words)
             There is no lettering in any surface; words you paint use the page's
             own --font-display.

   floor.play("right"|"wrong")  the surface answers physically (swish, goal,
                                kick good, home run / rim out, save, doink,
                                strikeout). Never blocks: call it again any time.
   floor.heat(n)                0 cold .. 3 embers .. 5 stage fire and a hot ball
   floor.text(lines, opts)      paint up to four lines into the surface; [] wipes
   floor.board("27.4", tone)    the stadium board; tone "right" | "wrong" | none
   floor.camera(name, ms)       ease to another camera
   floor.ball                   { show(), hide(), to(x, z), hop(power), home(x, z) = its own waiting place }
   S.extra.uHush = 1            (football, baseball, soccer) lines, stripes, chalk and plate fade where the lettering or its shade lies; 2 (baseball) takes the whole plate and both boxes away; S.noBat hides the resting bat
   text opts, both optional     cut: [wide, tall] metres off the near edge (keeps the ball off the lettering); comma: true draws 1,743 with a long comma
   floor.light(k)               house lights, 1 = normal, 0.3 = dark
   floor.lay(el, [x0,z0,x1,z1]) lay a DOM element flat on the floor and keep it there
   floor.on("land"|"hit"|"ready", fn)
   floor.ready / floor.live     settled (picture up) / really WebGL
   floor.destroy()              stops, frees the GPU, puts the host back

   It is always safe to call: with no WebGL2 the host keeps its still picture and
   every method is a no-op; with motion off (EBKMotion.on false) each call draws
   one finished picture and nothing moves. It stops off screen and in hidden tabs.
   Only the surface you ask for is compiled. Sounds are the page's job (EBKFX).
   ============================================================ */
(function () {
  "use strict";
  var X = window.EBKFloor = window.EBKFloor || {};
  if (X.mount) return;
  var me = document.currentScript, base = me && me.src ? me.src.replace(/ebk-surfaces\.js.*$/, "") : "/js/";

  var INK = "#0c1613", CREAM = "#f3ead6", GREEN = "#3ddc97", RED = "#ff929b", AMBER = "#ffb648";
  // painted words use the page's own type: --font-display and --font-display-weight on <html>, nothing is fixed here
  function fonts() { var s = getComputedStyle(document.documentElement); return { d: s.getPropertyValue("--font-display").trim() || "Impact, sans-serif", w: s.getPropertyValue("--font-display-weight").trim() || "900" }; }
  // ebk-motion.js loads async and can come after the ground. Until its loop is here this one draws, then hands over
  function frames(fn, el) {
    if (EBKMotion.loop) return EBKMotion.loop(fn, el);
    var h = null, dead = false, t0 = performance.now(), last = 0;
    (function step(t) {
      if (dead) return; if (EBKMotion.loop) { h = EBKMotion.loop(fn, el); return; }
      if (t && t - t0 > 400 && !document.hidden) { fn(last ? Math.min(0.1, (t - last) / 1000) : 0.016, t / 1000); last = t; }
      requestAnimationFrame(step);
    })(0);
    return { stop: function () { dead = true; if (h) h.stop(); } };
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function ss(a, b, v) { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }
  function mix3(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  /* ================= GLSL ================= */
  // one tile of ground: r blade height, g blade tint, b dirt height, a pebbles
  var BAKE = "#version 300 es\nprecision highp float;\nprecision highp int;\n" + [
    "in vec2 vU;out vec4 o;uniform sampler2D uNoise;float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}",
    "void main(){float best=.04,tint=.4;for(int l=0;l<7;l++){float n=24.+float(l)*4.;vec2 g=vU*n,c=floor(g);",
    " for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 k=c+vec2(i,j),m=mod(k,n);float a=h12(m+float(l)*17.3),b=h12(m.yx+float(l)*31.7+5.),e=h12(m+float(l)*7.1+60.);",
    "  vec2 q=g-(k+vec2(b,e));float an=a*6.283;vec2 d=vec2(cos(an),sin(an));float L=.62+.36*e;float t=dot(q,d)/L;if(t<0.||t>1.)continue;",
    "  float s=dot(q,vec2(-d.y,d.x))+(b-.5)*.55*t*t;float w=.105*(1.-t*.82);float in_=smoothstep(w,w*.45,abs(s));",
    "  float H=(.20+.80*pow(t,.8))*(.50+.075*float(l))*in_*(1.-.22*smoothstep(.25,.0,abs(s)/w)*(1.-t));if(H>best){best=H;tint=.25+.75*b;}}}",
    " float n1=texture(uNoise,vU*2.).g,n2=texture(uNoise,vU*7.).g,pb=0.;",
    " for(int l=0;l<2;l++){float n=34.+float(l)*46.;vec2 g=vU*n,c=floor(g);for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 k=c+vec2(i,j),m=mod(k,n);float e=h12(m+float(l)*9.+3.);if(e<.62)continue;",
    "  vec2 q=g-k-vec2(h12(m+1.),h12(m+2.));float r=.16+.30*(e-.62)*2.;pb=max(pb,sqrt(max(0.,1.-dot(q,q)/(r*r)))*(.5+.5*h12(m+8.)));}}",
    " o=vec4(best,tint,clamp(n1*.45+n2*.35+pb*.45,0.,1.),pb);}",
  ].join("\n");

  // shared by the four outdoor grounds. Each def supplies sunAt, skyAt, shadows and ground()
  var OUT = [
    "\nuniform sampler2D uWood,uHero,uPlay;uniform vec4 uHeroR,uPlayR,uRing[2];uniform float uPlayA;",
    "float ln(float d,float w){float a=fwidth(d)*.75+.006;return 1.-smoothstep(w-a,w+a,abs(d));}",
    "float seg(vec2 p,vec2 a,vec2 b,float r,float s0,float s1){vec2 d=b-a;float t=clamp(dot(p-a,d)/dot(d,d),0.,1.);float s=mix(s0,s1,t);return smoothstep(r+s,max(r-s,-s*.4),length(p-a-d*t))*r/(r+s*.75);}",
    "float sphSh(vec3 P,vec3 k){vec3 e=uBall.xyz-P;",
    "#ifdef EGG",
    " e.y*=.64;k=normalize(k*vec3(1.,.64,1.));",
    "#endif",
    " float tb=dot(e,k);float dd=length(e-k*tb);float s=.02+max(tb,0.)*.045;return smoothstep(uBall.w+s,uBall.w-s,dd)*step(-.1,tb)*uBall.w/(uBall.w+s*.8);}",
    "float contact(vec2 p){float d=length(p-uBall.xz)/uBall.w;return 1.-.72*exp(-d*d*1.5)*smoothstep(uBall.w*3.,uBall.w*.9,uBall.y);}",
    // grass you look into: the eye ray walks down between the blades close up, and flattens out far away
    "vec3 turf(vec2 p,vec3 V,float dist,vec2 dx,vec2 dy,vec3 lo,vec3 hi,out float h,out vec2 q){",
    " vec2 st=-V.xz/max(V.y,.20)*GH;vec4 s=textureGrad(uWood,p*TG,dx*TG,dy*TG);q=p;float near=smoothstep(17.,7.,dist);",
    " if(near>.01){for(int i=1;i<7;i++){float d=float(i)/7.;vec2 k=p+st*d*near;vec4 t=textureGrad(uWood,k*TG,dx*TG,dy*TG);s=t;q=k;if(t.r>1.-d)break;}}",
    " h=s.r;vec4 c1=textureGrad(uNoise,p*.085,dx*.085,dy*.085),c2=textureGrad(uNoise,p*.47+.3,dx*.47,dy*.47);",
    " float gr=textureGrad(uNoise,q*vec2(5.1,1.9),dx*vec2(5.1,1.9),dy*vec2(5.1,1.9)).g;",
    " vec3 c=mix(lo,hi,clamp(s.g*.62+(c2.g-.5)*.55+(gr-.5)*.7+.12,0.,1.));c*=mix(vec3(1.12,1.0,.72),vec3(.86,1.,1.06),c1.r);",
    " return c*(.22+1.35*h)*(.80+.40*c1.g)*(.72+.56*gr);}",
    // paint on grass: the tips carry it, the gaps between blades stay green
    "float onGrass(float a,float h,float n){return a*smoothstep(.10,.42,h+a*.16+(n-.5)*.25);}",
    // heat outdoors: the ground scorches a little and sparse coals glow in it (never a coloured wash)
    "vec3 coals(vec2 p,vec2 dx,vec2 dy,float hm,inout vec3 a){float fl=.15+1.6*pow(textureLod(uNoise,p*.11+vec2(uT*.03,-uT*.06),0.).r,1.8);vec4 n=textureGrad(uNoise,p*.95,dx*.95,dy*.95),m=textureGrad(uNoise,p*2.6+.3,dx*2.6,dy*2.6);float s=smoothstep(.60,.80,n.g*.55+m.g*.45);a*=mix(vec3(1.),vec3(.40,.33,.29),hm*.8);return (vec3(4.2,.82,.07)*s*s+vec3(.05,.010,.001))*fl*hm;}",
    "vec4 layer(sampler2D t,vec4 R,vec2 p,vec2 dx,vec2 dy){vec2 u=(p-R.xy)/R.zw;if(u.x<=0.||u.x>=1.||u.y<=0.||u.y>=1.)return vec4(0.);vec4 c=textureGrad(t,u,dx/R.zw,dy/R.zw);vec3 k=c.rgb/max(c.a,.004);return vec4(k*k,c.a);}",
    "vec3 lampOn(vec2 p){float r=length((p-uSpot[2].xy)*vec2(1.,.8))/uSpot[2].z;return uSpotC[2]*uSpot[2].w*exp(-r*r*1.4);}",
    "",
  ].join("\n");
  var OUTMAIN = [
    "in vec3 vP;out vec4 o;",
    "void main(){vec2 p=vP.xz;vec3 V=uCam-vP;float dist=length(V);V/=dist;vec2 dx=dFdx(p),dy=dFdy(p);",
    " vec3 emi=vec3(0.);float h=1.,wet=0.;vec3 alb=ground(p,V,dist,dx,dy,h,wet,emi);",
    " float sh=shadows(vP);vec3 lit=sunAt(p)*(1.-sh)+skyAt(p);lit*=contact(p);",
    " for(int i=0;i<2;i++){vec4 r=uRing[i];if(r.w>.003){float l=length(p-r.xy);float g=exp(-pow((l-r.z)*4.,2.))*r.w;lit*=1.+g*.55;}}",
    " vec3 c=alb*lit+emi+sheen(vP,V,h,wet);",
    " c=mix(c,HAZE,HAZEK*smoothstep(8.,60.,dist));c+=(h12(gl_FragCoord.xy+fract(uT)*61.)-.5)*.010;o=vec4(tone(max(c,0.)),1.);}",
  ].join("\n");
  // what the sky and the stands are drawn on: an ellipse round the field, met by the floor at y = 0
  function BG(a, b, zc, body) {
    return [
      "\nin vec3 vD;out vec4 o;",
      "const vec3 BW=vec3(" + a + "," + b + "," + zc + ");",
      "float cell(float x,float w,float g){float f=fract(x/w)*w;return smoothstep(0.,g,f)*smoothstep(w,w-g,f);}",
      "vec3 lampBank(vec2 q,vec2 n,float s){vec2 g=q/s;vec2 e=abs(g)-n*.5;vec3 c=vec3(0.);if(max(e.x,e.y)<0.){vec2 f=fract(g+.5*mod(n,2.))-.5;c=vec3(1.,.97,.92)*smoothstep(.42,.22,length(f))*7.;}",
      " float d=length(max(abs(q)-n*s*.42,0.));return c+vec3(.80,.90,1.)*(.55*exp(-d*1.1)+.10*exp(-d*.24));}",
      body,
      "void main(){vec3 d=normalize(vD);vec2 oo=(uCam.xz-vec2(0.,BW.z))/BW.xy,k=d.xz/BW.xy;float A=dot(k,k),B=dot(oo,k),C=dot(oo,oo)-1.;float t=(-B+sqrt(max(B*B-A*C,0.)))/max(A,1e-6);vec3 P=uCam+d*min(t,400.);",
      " float s=atan(P.x/BW.x,-(P.z-BW.z)/BW.y)*BW.x;vec3 c=scene(vec2(s,P.y),d);",
      " c+=(h12(gl_FragCoord.xy+fract(uT)*61.)-.5)*.010;o=vec4(tone(max(c,0.)),1.);}",
    ].join("\n");
  }
  function ellipse(a, b, zc) { var o = [], n = 72; for (var i = 0; i < n; i++) { var p = i / n * 6.28318, q = (i + 1) / n * 6.28318; o.push(0, 0, zc, Math.cos(p) * a, 0, zc + Math.sin(p) * b, Math.cos(q) * a, 0, zc + Math.sin(q) * b); } return o; }
  // the rink: a rounded end, straight sides that run past the camera
  function rinkPath() { var o = [], hw = 13, zb = -17.6, r = 6.6, i; o.push([-hw, 16], [-hw, zb + r]); for (i = 1; i < 10; i++) { var a = i / 10 * 1.5708; o.push([-hw + r - Math.cos(a) * r, zb + r - Math.sin(a) * r]); } o.push([-hw + r, zb], [hw - r, zb]); for (i = 9; i > 0; i--) { var b = i / 10 * 1.5708; o.push([hw - r + Math.cos(b) * r, zb + r - Math.sin(b) * r]); } o.push([hw, zb + r], [hw, 16]); return o; }
  function strip(path, y0, y1, out, u) { // a wall along the path, facing in; uv.x in metres / u
    var o = [], l = 0;
    for (var i = 0; i < path.length - 1; i++) {
      var A = path[i], B = path[i + 1], dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz), nx = -dz / L, nz = dx / L, ax = A[0] - nx * out, az = A[1] - nz * out, bx = B[0] - nx * out, bz = B[1] - nz * out;
      [[ax, az, l, 0], [bx, bz, l + L, 0], [ax, az, l, 1], [ax, az, l, 1], [bx, bz, l + L, 0], [bx, bz, l + L, 1]].forEach(function (p) { o.push(p[0], p[3] ? y1 : y0, p[1], nx, 0, nz, p[2] / u, p[3] ? 0 : 1); });
      l += L;
    }
    return o;
  }

  /* ---------- the six surfaces ---------- */
  var C = null;                                         // EBKFloor.chunks, set when the engine is in
  function outdoor(d) {
    var defs = "\n#define GH " + (d.gh || ".075") + "\n#define TG " + (d.tg || ".52") + "\n";
    d.floorF = C.HEAD + (d.defs || "") + defs + C.CORE + "\n" + d.light + OUT + d.groundF + "\n" + OUTMAIN;
    d.bgF = C.HEAD + C.CORE + "\n" + d.light + C.PEOPLE + d.sky;
    d.meshV = C.SH.meshV.replace(C.HEAD, C.HEAD + (d.defs || "")); d.meshF = C.HEAD + (d.defs || "") + C.CORE + "\n" + d.light + C.SH.meshF.slice((C.HEAD + C.COMMON).length);
    d.bake = BAKE; d.bakeSize = 1024; return d;
  }
  // yard numbers, drawn as stencil shapes (no typeface): 10 and 20 for each side, in one 2048 x 1024 atlas
  var DIGIT = { 0: [[0, 0, 60, 14], [0, 86, 60, 14], [0, 0, 17, 100], [43, 0, 17, 100]], 1: [[22, 0, 17, 100], [8, 0, 20, 14], [6, 86, 49, 14]], 2: [[0, 0, 60, 14], [43, 0, 17, 56], [0, 43, 60, 14], [0, 43, 17, 57], [0, 86, 60, 14]] };
  function gridiron(F, S, color) {
    S.heroR = [0, 0, 1, 1];
    F.paint("hero", function (c) {
      c.fillStyle = color;
      ["10", "20"].forEach(function (n, k) { [1, -1].forEach(function (side, j) {
        c.save(); c.translate(170 + (k * 2 + j) * 250, 868); c.rotate(side * -Math.PI / 2); c.scale(1.72, 1.72);        // read from the near sideline, like the real thing
        [[n[0], -76], [n[1], 16]].forEach(function (d) { DIGIT[d[0]].forEach(function (q) { c.fillRect(d[1] + q[0], q[1] - 50, q[2], q[3]); }); });
        c.restore(); });
      });
    }, 2048, 1024);
  }
  // GLSL for the same atlas and the white lines. HX = where the hash marks sit
  var GRID = [
    "float grid(vec2 p,vec2 dx,vec2 dy){float k=(p.y+14.2)/4.;float e=abs(fract(k+.5)-.5)*4.;float side=step(abs(p.x),11.5);",
    " float L=ln(e,.055)*side*step(-14.4,p.y);float y1=abs(fract((p.y+14.2)/.8+.5)-.5)*.8;float hs=step(-14.,p.y);",
    " L=max(L,ln(y1,.035)*hs*max(bar(abs(p.x)-HX,.30,.02),bar(abs(p.x)-11.1,.32,.02)));",
    " L=max(L,ln(p.y+14.2,.10)*side);L=max(L,ln(abs(p.x)-11.62,.13)*step(-22.3,p.y));L=max(L,ln(p.y+22.2,.13)*step(abs(p.x),11.75));",
    // 10 and 20, straddling their lines
    " float row=p.y<-6.2?0.:1.;vec2 c=vec2(abs(p.x)-6.3,p.y-(row<.5?-10.2:-2.2));if(abs(c.x)<.95&&abs(c.y)<1.62){float s=p.x<0.?1.:0.;vec2 a=vec2(170.+(row*2.+s)*250.+c.x*(p.x<0.?-1.:1.)*94.,868.+c.y*94.)/vec2(2048.,1024.);",
    "  L=max(L,textureGrad(uHero,a,dx*94./vec2(2048.,1024.),dy*94./vec2(2048.,1024.)).a);}",
    " return L;}",
"",
  ].join("\n");
  var GCREAM = "vec3(.80,.77,.67)";

  var DEFS = {
    /* ---- NBA: the hardwood from the home page, without the home page's lettering ---- */
    nba: function () {
      var c = C;
      return {
        id: "nba", hoop: true, beams: true, bake: "wood", ball: "basketball", ballR: 0.34, spot: [0, -8.15], bounce: 0.66, home: "roll",
        floorF: c.HEAD + c.COMMON + c.REFLECT + c.WOOD + [
          "in vec3 vP;out vec4 o;",
          "void main(){vec2 p=vP.xz;vec3 V=uCam-vP;float dist=length(V);V/=dist;vec2 dx=dFdx(p),dy=dFdy(p);vec3 alb,emi;float gl;vec2 ti;wood(p,dx,dy,alb,emi,gl,ti);",
          " vec3 N=normalize(vec3(ti.x,1.,ti.y));float nv=clamp(dot(N,V),0.,1.);vec3 R=reflect(-V,N);R.y=abs(R.y);float fr=pow(1.-nv,5.);vec3 lit=lightAt(p)*ballShadow(p);",
          " float hs=abs(length(p-vec2(.35,-12.55))-.62);lit*=1.-.38*smoothstep(.12,.0,hs);vec3 c=alb*lit*1.05+mirror(vP,R,.017*(1.5-.5*min(gl,1.)))*(.030+.62*fr)*gl+emi;",
          " c*=mix(.22,1.,smoothstep(-23.5,-15.5,p.y)*smoothstep(15.,8.6,abs(p.x)));c+=(h12(gl_FragCoord.xy+fract(uT)*61.)-.5)*.010;o=vec4(tone(max(c,0.)),1.);}"].join("\n"),
        bgF: c.SH.bgF, meshF: c.SH.meshF,
        cams: { play: [[[0, 4.6, -1.35], [0, 1.62, -11.2], 0.80], [[0, 6.7, -1.7], [0, 0.95, -10.5], 0.86]], wide: [[[-3.4, 1.7, -2.6], [0.5, 1.55, -11.6], 0.80], [[-1.4, 2.1, -1.0], [0.2, 2.05, -11.6], 0.90]], top: [[[0, 12.5, -5.6], [0, 0, -7.9], 0.80], [[0, 13.5, -5.8], [0, 0, -8.0], 0.86]] },
        text: [[-4.4, -11.9, 8.8, 2.9], [-1.65, -12.1, 3.3, 3.3]], ink: CREAM, flame: [[3.4, -13.6, 4.2], [1.92, -13.4, 3.6]], goal: [0, 2.62, -12.9], heatC: [0, -9.6], heatK: [[0.86, 0.9], [2.3, 0.62]],
        setup: function (F, S) { S.apron = 99; S.playA = 1; S.bank = [0.62, 0.70, 0.95, 0.85]; S.crowdC = [0.10, 0.95, 0.46]; },
        idle: function (b, t, dt, m) { b.u = (b.u || 0) + dt * 1.75; var f = b.u % 1; if (Math.floor(b.u) !== Math.floor(b.u - dt * 1.75)) m.thud(b.p[0], b.p[2], 3); b.p[1] = m.r + 4 * f * (1 - f) * 0.62; m.F.spin(0, 0.6, 0, dt); },
        right: function (b, m) { m.fly([{ to: [0, 2.72, -12.9], apex: 4.5, T: 0.64, spin: [13, 0, 0], cb: function () { m.F.netHit(0, -11, 0); m.burst("chalk", 0, 2.3, -12.9, 44, 1.2); m.hit(); b.v = [0, -5.2, 0]; b.catchY = 1.5; m.loose(1.0); } }]); },
        wrong: function (b, m) { var s = Math.random() < 0.5 ? -1 : 1; m.fly([{ to: [s * 0.44, 2.98, -13.02], apex: 4.4, T: 0.62, spin: [13, 0, 0], cb: function () { m.F.netHit(s * 2.4, 2.2, 1.2); m.hit(); b.v = [s * 3.0, 3.5, 3.5]; m.loose(1.35); } }]); },
        still: { right: [0, 2.05, -12.9], wrong: [1.25, 3.0, -12.0] },
      };
    },

    /* ---- NHL: the attacking end of a rink ---- */
    nhl: function () {
      var c = C, path = rinkPath(), fan = [];
      for (var i = 0; i < path.length - 1; i++) fan.push(0, 0, 0, path[i][0], 0, path[i][1], path[i + 1][0], 0, path[i + 1][1]);
      fan.push(0, 0, 0, 13, 0, 16, -13, 0, 16);
      var D = "\n#define RINK\n#define PRINT\n#define GOALNET\n#define BALLTINT vec3(1.)\n";
      return {
        id: "nhl", bake: "ice", bakeSize: 1024, ball: null, ballR: 0.27, half: 0.108, morph: 1, spot: [0, -7.6], bounce: 0.30, home: "slide", ground: fan,
        floorF: c.HEAD + D + c.COMMON + [
          "\nvec3 mirror(vec3 P,vec3 R,float rough){vec3 c=vec3(0.);float ry=max(R.y,.015);float t=BH/ry;vec3 q=P+R*t;float s=.22+rough*min(t,40.)*.55;vec4 d=q.z-BZ;",
          " float seg=mix(bar(fract(q.x/3.6)*3.6-1.8,.42,s*.8+.12),.24,clamp(s*.9+.25,0.,1.))*bar(q.x,13.,1.5+s);float sz=s*5.5+1.1;vec4 b=exp(-d*d/(sz*sz)*2.2)*.42;",
          " c+=vec3(.86,.95,1.)*dot(b,uBank)*seg*11.*uDim;vec2 e2=q.xz-uSpot[2].xy*.6;c+=uSpotC[2]*uSpot[2].w*exp(-dot(e2,e2)/(.5+s*2.5))*7.*uDim;",
          // the boards, their gold kick plate, and the red pipes, standing in the ice
          " if(R.z<-.02){float tl=(P.z+17.6)/-R.z;float y=P.y+R.y*tl,x=P.x+R.x*tl;float sb=.03+rough*tl*.6;if(abs(x)<9.){c+=(vec3(.70,.74,.76)*bar(y-.72,.50,sb)+vec3(.62,.42,.05)*bar(y-.11,.11,sb))*lightAt(vec2(x,-17.))*.8;}",
          "  float tg=(P.z+13.4)/-R.z;if(tg>0.){float yg=P.y+R.y*tg,xg=abs(P.x+R.x*tg);float sg=.02+rough*tg*.5;float pp=max(bar(xg-1.75,.07,sg)*step(yg,2.25),bar(yg-2.2,.07,sg)*step(xg,1.8));c=mix(c,vec3(.62,.03,.04)*lightAt(vec2(0.,-13.)),clamp(pp,0.,1.));}}",
          " vec3 e=uBall.xyz-P;float tb=dot(e,R);if(tb>0.){float dd=length((e-R*tb)*vec3(1.,1.9,1.));c*=1.-.9*smoothstep(uBall.w*1.6,uBall.w*1.1,dd);}return c;}",
          "float ln(float d,float w){float a=fwidth(d)*.75+.002;return 1.-smoothstep(w-a,w+a,abs(d));}",
          c.ICE,
          "uniform sampler2D uPlay;uniform vec4 uPlayR,uRing[2];uniform float uPlayA;in vec3 vP;out vec4 o;",
          "void main(){vec2 p=vP.xz;vec3 V=uCam-vP;float dist=length(V);V/=dist;vec2 dx=dFdx(p),dy=dFdy(p);vec3 alb,emi;float gl;vec2 ti;ice(p,V,alb,emi,gl,ti);",
          " float cover=0.;vec2 q=p-V.xz/max(V.y,.2)*.085;vec2 u=(q-uPlayR.xy)/uPlayR.zw;if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){vec4 m=textureGrad(uPlay,u,dx/uPlayR.zw,dy/uPlayR.zw);vec3 k=m.rgb/max(m.a,.004);cover=m.a*uPlayA;alb=mix(alb,k*k,cover*.97);gl=mix(gl,gl*.45,cover);}",
          " vec3 N=normalize(vec3(ti.x,1.,ti.y));float nv=clamp(dot(N,V),0.,1.);vec3 R=reflect(-V,N);R.y=abs(R.y);float fr=pow(1.-nv,5.);",
          " vec2 a=uBall.xz+vec2(.05,.03)+vec2(.16,.10)*max(uBall.y-.1,0.);float hb=max(uBall.y-.11,0.);float sh=1.-smoothstep(uBall.w*2.35+.05+hb*.35,uBall.w*2.0-.05-hb*.2,length(p-a))*.72/(1.+hb*.6);",
          // the net throws a soft shade behind the goal line
          " float ns=smoothstep(.35,-.25,max(abs(p.x)-1.75,abs(p.y+14.1)-.75));vec3 c=alb*lightAt(p)*sh*(1.-.34*ns)*.86;c+=mirror(vP,R,.030*(1.5-.5*min(gl,1.)))*(.055+.80*fr)*gl;c+=emi;",
          // heat on ice: the skate cuts glow like wires and the surface goes dark and wet
          " float hm=hotAt(p)*(1.-cover);if(hm>.002){vec4 t=texture(uIceT,p*.16),f=texture(uIceT,p*.53+.31);float cut=clamp(t.g*1.5+f.g,0.,1.);float fl=.25+1.3*pow(textureLod(uNoise,p*.09+vec2(uT*.03,-uT*.05),0.).r,1.6);c*=mix(vec3(1.),vec3(.62,.36,.24),hm*.85);c+=vec3(3.2,.80,.10)*cut*fl*hm;}",
          " for(int i=0;i<2;i++){vec4 r=uRing[i];if(r.w>.003){float l=length(p-r.xy);c*=1.+exp(-pow((l-r.z)*5.,2.))*r.w*.6;}}",
          " c*=mix(.55,1.,smoothstep(16.,7.,abs(p.x)));c+=(h12(gl_FragCoord.xy+fract(uT)*61.)-.5)*.010;o=vec4(tone(max(c,0.)),1.);}"].join("\n"),
        bgF: c.HEAD + c.COMMON + c.PEOPLE + BG("25.", "22.", "-2.5", [
          "vec3 scene(vec2 q,vec3 d){vec3 c=vec3(.006,.009,.013);float y=q.y;",
          " float lo=smoothstep(.2,.7,y)*smoothstep(7.6,7.4,y),hi=smoothstep(9.0,9.2,y)*smoothstep(17.,13.,y);",
          " vec3 f=fans(vec2(q.x,y<8.?y:y+1.7),.028)*vec3(.92,1.02,1.12)*cell(q.x+3.5,11.,.35);",
          " c+=f*(lo*mix(2.3,.95,smoothstep(1.,7.4,y))+hi*.42)*(.35+.65*uDim)*mix(vec3(1.),vec3(.9)+uCrowdC*2.6,uCrowd);",
          // the ribbon board between the tiers
          " float rb=bar(y-8.25,.42,.05);vec3 l=textureLod(uLed,vec2(q.x/20.+uT*.012,(8.67-y)/.84),0.).rgb;c+=(l*l*1.25+vec3(.004,.010,.014))*rb*(.4+.6*uDim)*(1.+uCrowd*1.5);",
          " c+=uCrowdC*uCrowd*.03*(lo+hi);for(int i=0;i<3;i++){float ly=17.+float(i)*2.4;vec2 e=vec2(q.x,y-ly);float cx=(fract(e.x/2.1)-.5)*2.1;c+=vec3(.93,.97,1.)*smoothstep(.40,.24,length(vec2(cx*.8,e.y*1.6)))*4.*uBank.z*uDim;}",
          " c+=vec3(.62,.80,1.)*.020*uDim*smoothstep(-.1,.4,d.y);return c;}"].join("\n")),
        meshV: c.SH.meshV.replace(c.HEAD, c.HEAD + D), meshF: c.SH.meshF.replace(c.HEAD, c.HEAD + D),
        props: function (k) {
          var P = path, red = [0.56, 0.018, 0.026, 1], st = [], w = 1.75, h = 2.2, z = -13.4, dz = 1.5, half = P.slice(1, -1);
          half.forEach(function (p, i) { if (i % 2) st = st.concat(k.box(p[0] - 0.035, 1.32, p[1] - 0.035 - 0.05, p[0] + 0.035, 3.0, p[1] + 0.035 - 0.05)); });
          [-3.2, 0, 3.2].forEach(function (x) { st = st.concat(k.box(x - 0.035, 1.32, -17.72, x + 0.035, 3.0, -17.65)); });
          var free = function (u, v) { return Math.sin(u * 3.14159) * Math.sin(Math.min(1, v * 1.15 + 0.08) * 3.14159) * 0.9; };
          return [
            { arr: strip(P, 0, 1.32, 0, 24), col: [1, 1, 1, 1], kind: 7, tex: "sign" },
            { arr: strip(P, 1.32, 1.42, -0.02, 24), col: [0.03, 0.10, 0.26, 0.5], kind: 0 },
            { arr: st, col: [0.55, 0.58, 0.60, 0.6], kind: 0 },
            { arr: [].concat(k.tube([[-w, 0, z], [-w, h, z], [w, h, z], [w, 0, z]], 0.07, 10), k.tube([[-w, 0.05, z], [-w * 0.80, 0.05, z - dz], [w * 0.80, 0.05, z - dz], [w, 0.05, z]], 0.05, 6), k.tube([[-w, h, z], [-w * 0.84, h - 0.06, z - 0.62], [w * 0.84, h - 0.06, z - 0.62], [w, h, z]], 0.035, 6)), col: red, kind: 0, hot: 0.5, model: shake },
            // goal lamp behind the glass: green here, because red means wrong on this site
            { arr: k.box(-0.30, 3.05, -18.0, 0.30, 3.18, -17.7).concat(k.tube([[0, 3.18, -17.85], [0, 3.52, -17.85]], 0.17, 12)), col: [0.02, 0.05, 0.035, 0.6], kind: 0 },
            { arr: strip(half, 1.42, 3.0, 0.04, 24), col: [0.50, 0.62, 0.68, 1], kind: 0, blend: true, alpha: 0.055 },
            { arr: k.sheet([-w * 0.84, h - 0.06, z - 0.62], [w * 0.84, h - 0.06, z - 0.62], [w * 0.80, 0.05, z - dz], [-w * 0.80, 0.05, z - dz], 18, 14, [19, 15], free), col: [0.80, 0.84, 0.86, 0.85], kind: 6, blend: true },
            { arr: k.sheet([-w, h, z], [w, h, z], [w * 0.84, h - 0.06, z - 0.62], [-w * 0.84, h - 0.06, z - 0.62], 6, 3, [20, 4]), col: [0.80, 0.84, 0.86, 0.8], kind: 6, blend: true },
            { arr: k.sheet([-w, h, z], [-w * 0.84, h - 0.06, z - 0.62], [-w * 0.80, 0.05, z - dz], [-w, 0.05, z], 4, 6, [6, 14]).concat(k.sheet([w, h, z], [w * 0.84, h - 0.06, z - 0.62], [w * 0.80, 0.05, z - dz], [w, 0.05, z], 4, 6, [6, 14])), col: [0.80, 0.84, 0.86, 0.7], kind: 6, blend: true },
          ];
        },
        cams: { play: [[[0, 4.3, -0.9], [0, 1.25, -11.2], 0.78], [[0, 6.6, -1.2], [0, 0.55, -10.6], 0.84]], wide: [[[-4.6, 1.35, -5.2], [0.6, 1.25, -13.0], 0.82], [[-1.1, 1.75, -2.6], [0.05, 1.75, -13.2], 0.88]], top: [[[0, 12.5, -5.6], [0, 0, -7.9], 0.80], [[0, 13.5, -5.8], [0, 0, -8.0], 0.86]] },
        text: [[-4.2, -11.0, 8.4, 2.7], [-1.65, -11.0, 3.3, 3.0]], ink: "#0c2238", flame: [[2.7, -13.9, 3.6], [1.95, -13.3, 3.2]], goal: [0, 1.4, -13.4], heatC: [0, -9.2], heatK: [[0.9, 0.95], [2.3, 0.62]], breath: true,
        setup: function (F, S) {
          S.cold = 1; S.expo = 0.95; S.playA = 1; S.bank = [0.85, 0.95, 1.05, 1.0]; S.crowdC = [0.07, 0.46, 0.25];
          F.paint("sign", function (c, w, h) {
            c.fillStyle = "#e9eef0"; c.fillRect(0, 0, w, h); c.fillStyle = "#d8a51e"; c.fillRect(0, h * 0.85, w, h * 0.15); c.fillStyle = "rgba(12,34,56,.25)"; for (var i = 0; i < 10; i++) c.fillRect(i * w / 10, 0, 2, h * 0.85);
[[0.06, 0.30, "#0c2238"], [0.33, 0.36, "#0c2238"], [0.56, 0.59, "#17603f"], [0.62, 0.86, "#17603f"]].forEach(function (b) { c.fillStyle = b[2]; c.beginPath(); c.moveTo(w * b[0] + 26, h * 0.20); c.lineTo(w * b[1] + 26, h * 0.20); c.lineTo(w * b[1], h * 0.70); c.lineTo(w * b[0], h * 0.70); c.fill(); });
          }, 2048, 128);
        },
        idle: function (b, t, dt, m) { b.p[0] = m.def.spot[0] + Math.sin(t * 1.3) * 0.16; b.p[1] = m.r; m.F.S.rot = turnY(Math.sin(t * 1.3 + 0.6) * 0.5); },
        right: function (b, m) { var s = Math.random() < 0.5 ? -1 : 1; m.burst("snow", b.p[0], 0.05, b.p[2], 26, 0.8); m.fly([{ to: [s * 1.38, 1.86, -13.5], apex: null, T: 0.27, lift: 0.25, spin: [0, 16, 0] }, { to: [s * 1.40, 1.66, -14.35], apex: null, T: 0.07, spin: [0, 16, 0], cb: function () { m.net([s * 1.35, 1.62, -14.1], [0, 0.1, -1], 0.75); m.hit(); b.v = [-s * 0.3, -0.5, 0.6]; b.box = [-1.3, 1.3, -14.7, -13.7]; m.loose(1.25); } }]); },
        wrong: function (b, m) { var s = Math.random() < 0.5 ? -1 : 1; m.burst("snow", b.p[0], 0.05, b.p[2], 26, 0.8); m.fly([{ to: [s * 1.80, 0.95, -13.28], apex: null, T: 0.27, lift: 0.15, spin: [0, 16, 0], cb: function () { m.rattle(1); m.hit(); m.burst("spark", s * 1.78, 0.95, -13.25, 16, 0.7); b.v = [s * 4.6, 2.6, 5.2]; m.loose(1.3); } }]); },
        still: { right: [1.05, 0.55, -14.1], wrong: [2.7, 1.25, -12.4], hit: [1.1, 1.2, -14.1] },
      };
    },

    /* ---- NFL: night, floodlights, mown bands, a gold goose-neck ---- */
    nfl: function () {
      return outdoor({
        id: "nfl", defs: "\n#define EGG\n#define HX 1.25\n#define BALLTINT vec3(.95,.86,.80)\n", ball: "football", ballR: 0.42, bodyR: 0.27, spot: [0, -7.3], bounce: 0.42, home: "drop", egg: true, ground: ellipse(30, 34, -6),
        light: [
          "#define KEY normalize(vec3(.30,.82,.48))", "#define BOUNCE vec3(.020,.050,.018)", "#define HAZE vec3(.020,.030,.042)", "#define HAZEK .55",
          "vec3 lampOn(vec2);",
          "vec3 sunAt(vec2 p){float e=smoothstep(36.,9.,length((p-vec2(0.,-9.))*vec2(1.05,.72)));return vec3(1.02,1.05,1.02)*1.95*uBank.x*uDim*mix(.16,1.,e);}",
          "vec3 skyAt(vec2 p){return vec3(.055,.075,.105)*(.4+.6*uDim)+flameOn(p)+uCrowdC*uCrowd*.30;}",
          "vec3 lightAt(vec2 p){float r=length((p-uSpot[2].xy)*vec2(1.,.8))/uSpot[2].z;return sunAt(p)+skyAt(p)+uSpotC[2]*uSpot[2].w*exp(-r*r*1.4);}"].join("\n").replace("vec3 lampOn(vec2);\n", ""),
        groundF: GRID + [
          "float shadows(vec3 P){float s=0.;s+=sphSh(P,normalize(vec3(.62,.62,.42)))*.46;s+=sphSh(P,normalize(vec3(-.62,.62,.42)))*.46;s+=sphSh(P,normalize(vec3(.55,.60,-.60)))*.22;s+=sphSh(P,normalize(vec3(-.55,.60,-.60)))*.22;",
          " s+=(seg(P.xz,vec2(0.,-22.8),vec2(-3.2,-24.8),.16,.04,.2)+seg(P.xz,vec2(0.,-22.8),vec2(3.2,-24.8),.16,.04,.2))*.3;return min(s,.92);}",
          "vec3 ground(vec2 p,vec3 V,float dist,vec2 dx,vec2 dy,out float h,out float wet,inout vec3 emi){vec2 q;vec3 a=turf(p,V,dist,dx,dy,vec3(.020,.052,.012),vec3(.078,.158,.034),h,q);",
          " float inn=step(abs(p.x),11.6)*step(-22.2,p.y);float b=smoothstep(-.06,.06,sin((p.y+14.2)/2.*3.14159)*.3);a*=mix(vec3(.94),mix(vec3(.58,.66,.72),vec3(1.42,1.30,1.12),b),inn*.9);",
          " vec4 n=textureGrad(uNoise,q*.9,dx*.9,dy*.9);",
          // worn patches between the hashes, where the ball is always snapped
          " float wr=smoothstep(.60,.95,textureGrad(uNoise,p*.13,dx*.13,dy*.13).r)*smoothstep(3.6,.6,abs(p.x))*step(-14.,p.y);a=mix(a,vec3(.075,.062,.030)*(.4+h),wr*.42);",
          " float ez=step(-22.2,p.y)*step(p.y,-14.2)*step(abs(p.x),11.5);a=mix(a,vec3(.0075,.026,.019)*(.45+1.1*h),onGrass(ez,h,n.g)*.94);",
          " vec4 t=layer(uPlay,uPlayR,q,dx,dy);float hu=1.-uHush*smoothstep(.05,.38,t.a);float bd=max(abs(q.x)-10.7,abs(q.y+18.2)-3.25);a=mix(a,vec3(.80,.77,.67)*(.60+.55*h),onGrass(ln(bd,.10),h,n.g)*.95*hu);",
          " float L=grid(q,dx,dy);a=mix(a," + GCREAM + "*(.60+.55*h),onGrass(L,h,n.g)*.95*hu);",
          " a=mix(a,t.rgb*(.72+.36*h),onGrass(t.a*uPlayA,h+.12,n.g)*.98);",
          " float hm=hotAt(p)*(1.-t.a);if(hm>.002)emi+=coals(p,dx,dy,hm,a);",
          " wet=.35;return a;}",
          "vec3 sheen(vec3 P,vec3 V,float h,float w){float f=pow(1.-V.y,4.);return vec3(.50,.62,.70)*f*h*.050*uDim*uBank.x+lampOn(P.xz)*.03*h;}"].join("\n"),
        sky: BG("30.", "34.", "-6.", [
          "vec3 scene(vec2 q,vec3 d){float y=q.y,x=q.x;vec3 c=mix(vec3(.012,.017,.030),vec3(.0035,.005,.011),smoothstep(.10,.6,d.y));",
          " float ax=abs(x);float rim=14.2-.0016*x*x;if(y<rim){float k=mix(vec3(1.),vec3(.9)+uCrowdC*2.4,uCrowd).g;vec3 tc=mix(vec3(1.),vec3(.9)+uCrowdC*2.4,uCrowd);c=vec3(.006,.007,.009);",
          "  float lo=bar(y-4.35,2.95,.05),hi=bar(y-11.2,2.7,.05);vec3 f=fans(vec2(x,y<8.?y-1.5:y-8.5+.3),.030)*cell(x+4.5,9.,.40);",
          "  c+=f*tc*(lo*mix(1.75,.95,smoothstep(1.5,7.2,y))+hi*mix(.85,.40,smoothstep(8.5,13.8,y)))*(.25+.75*uDim);",
          // field wall with the club-less ribbon, suites with warm glass between the decks
          "  float w=bar(y-.68,.66,.04);vec3 l=textureLod(uLed,vec2(x/24.+uT*.010,(1.34-y)/1.32),0.).rgb;c=mix(c,(l*l*1.3+vec3(.004,.010,.008))*(.35+.65*uDim),w);",
          "  float su=bar(y-7.85,.46,.04);float wn=step(.10,fract(x/1.35))*step(.24,h12(vec2(floor(x/1.35),4.)));c=mix(c,vec3(.16,.095,.045)*wn*(.4+.6*h12(vec2(floor(x/1.35),9.)))+vec3(.008),su);",
          "  c+=vec3(.55,.70,.85)*.035*bar(y-8.42,.05,.03);",
          " }else{c+=vec3(.25,.34,.46)*.10*exp(-(y-rim)*.22)*uDim;}",
          // four banks of floodlights on the rim
          " vec3 lb=vec3(0.);for(int i=0;i<4;i++){float s=i<2?-1.:1.;float px=s*(mod(float(i),2.)<.5?11.5:27.);lb+=lampBank(vec2(x-px,y-16.1),vec2(9.,3.),.52);float pole=bar(x-px,.09,.03)*step(rim-.4,y)*step(y,15.4);c=mix(c,vec3(.02),pole);}",
          " c+=lb*uBank.x*uDim*.85;return c;}"].join("\n")),
        props: function (k) {
          var g = [0.86, 0.56, 0.05, 1], z = -22.4, w = 3.05;
          return [
            { arr: [].concat(k.tube([[0, 1.9, z - 1.7], [0, 2.7, z - 1.55], [0, 3.05, z - 1.1], [0, 3.1, z]], 0.13, 10), k.tube([[-w, 3.1, z], [w, 3.1, z]], 0.095, 10), k.tube([[-w, 3.02, z], [-w, 11.2, z]], 0.075, 8), k.tube([[w, 3.02, z], [w, 11.2, z]], 0.075, 8)), col: g, kind: 0, hot: 0.35, model: shake },
            { arr: k.lathe([[0.0, 2.0], [0.34, 2.0], [0.36, 1.95], [0.36, 0], [0.36, 0]], 14).map(function (v, i) { return i % 8 === 2 ? v + z - 1.7 : v; }), col: [0.012, 0.045, 0.030, 0.4], kind: 0 },
            { arr: k.box(-w - 0.03, 11.0, z, -w + 0.03, 11.2, z + 0.5).concat(k.box(w - 0.03, 11.0, z, w + 0.03, 11.2, z + 0.5)), col: [0.85, 0.26, 0.02, 0.2], kind: 0 },
            { arr: k.box(-5.1, 8.6, -39.6, 5.1, 13.4, -39.2), col: [0.010, 0.011, 0.013, 0.4], kind: 0 },
            { arr: k.planeZ(-4.8, 8.85, 4.8, 13.15, -39.1), col: [1, 1, 1, 1], kind: 5, tex: "clock" },
            tee(k)];
        },
        cams: { play: [[[0, 3.9, -0.1], [0, 2.35, -11.2], 0.80], [[0, 5.6, 0.4], [0, 2.2, -11.2], 0.92]], wide: [[[-3.6, 0.95, -3.6], [1.2, 2.9, -16], 0.86], [[-0.95, 1.05, -2.6], [0.2, 4.2, -16], 0.98]], top: [[[0, 13.5, -6.4], [0, 0, -8.6], 0.80], [[0, 15, -6.6], [0, 0, -8.8], 0.86]] },
        text: [[-4.6, -12.9, 9.2, 3.7], [-1.75, -12.9, 3.5, 4.0]], ink: CREAM, board: true, flame: [[4.9, -20.6, 7.6], [3.3, -19.6, 6.6]], goal: [0, 3.1, -22.4], heatC: [0, -9.6], heatK: [[0.72, 0.62], [1.9, 0.5]],
        setup: function (F, S) { S.playA = 1; S.expo = 1; S.bank = [1, 1, 1, 1]; S.crowdC = [0.10, 0.95, 0.46]; gridiron(F, S, CREAM); S.extra = { uHush: 0 }; }, uniforms: "uniform float uHush;",
        idle: upright, pose: true,
        right: function (b, m) { var x = rnd(-0.7, 0.7); kickOff(m, b); m.fly([{ to: [x, 5.9, -22.4], apex: 7.4, T: 0.70, spin: [-17, 0, 0], cb: function () { m.hit(); } }, { to: [x * 1.4, 3.2, -36], apex: 5.95, T: 0.52, spin: [-17, 0, 0], cb: function () { m.gone(0.5); } }]); },
        wrong: function (b, m) { var s = Math.random() < 0.5 ? -1 : 1; kickOff(m, b); m.fly([{ to: [s * 2.92, 6.3, -22.3], apex: 7.3, T: 0.70, spin: [-17, 0, 0], cb: function () { m.rattle(1); m.hit(); m.burst("spark", s * 3.0, 6.3, -22.2, 14, 0.8); b.v = [s * 3.6, 1.8, 5.6]; m.loose(1.6); } }]); },
        still: { right: [0.3, 5.6, -23.5], wrong: [3.75, 6.6, -21.4] },
      });
    },

    /* ---- CFB: late sun behind the posts, bleachers, trees, a striped end zone ---- */
    cfb: function () {
      return outdoor({
        id: "cfb", defs: "\n#define EGG\n#define HX 3.3\n#define BALLTINT vec3(1.05,.86,.76)\n", ball: "football", ballR: 0.42, bodyR: 0.27, spot: [0, -7.3], bounce: 0.42, home: "drop", egg: true, ground: ellipse(33, 36, -6),
        light: [
          "#define KEY normalize(vec3(.30,.27,-.915))", "#define BOUNCE vec3(.075,.085,.025)", "#define HAZE vec3(.62,.38,.20)", "#define HAZEK .26",
          "vec3 sunAt(vec2 p){return vec3(1.95,1.22,.58)*1.35*uBank.x*mix(.25,1.,uDim);}",
          "vec3 skyAt(vec2 p){return vec3(.30,.37,.50)*(.45+.55*uDim)+flameOn(p)*.8+uCrowdC*uCrowd*.18;}",
          "vec3 lightAt(vec2 p){float r=length((p-uSpot[2].xy)*vec2(1.,.8))/uSpot[2].z;return sunAt(p)*.75+skyAt(p)*1.5+uSpotC[2]*uSpot[2].w*exp(-r*r*1.4);}"].join("\n"),
        groundF: GRID + [
          "float shadows(vec3 P){vec3 k=KEY;vec2 s=-k.xz/k.y;float a=sphSh(P,k)*.92;vec2 p=P.xz;",
          // the posts lie down the whole field; the far bleachers shade the back of the end zone
          " vec2 L=vec2(-3.05,-22.4),R=vec2(3.05,-22.4);a=max(a,seg(p,L,L+s*11.,.13,.02,.34)*.85);a=max(a,seg(p,R,R+s*11.,.13,.02,.34)*.85);a=max(a,seg(p,L+s*3.1,R+s*3.1,.13,.10,.10)*.8);",
          " float n=textureLod(uNoise,vec2(p.x*.05,.3),0.).r;a=max(a,smoothstep(-24.5+n*5.,-27.5+n*5.,p.y)*.8);return min(a,.95);}",
          "vec3 ground(vec2 p,vec3 V,float dist,vec2 dx,vec2 dy,out float h,out float wet,inout vec3 emi){vec2 q;vec3 a=turf(p,V,dist,dx,dy,vec3(.034,.082,.014),vec3(.135,.235,.036),h,q);",
          // mown the long way, a wider and softer pattern than the pro field
          " float b=smoothstep(-.10,.10,sin(p.x*3.14159/2.9)*.3);a*=mix(vec3(.84,.88,.92),vec3(1.16,1.10,1.0),b);vec4 n=textureGrad(uNoise,q*.9,dx*.9,dy*.9);",
          " vec4 t=layer(uPlay,uPlayR,q,dx,dy);float hu=1.-uHush*smoothstep(.05,.38,t.a);float ez=step(-22.2,p.y)*step(p.y,-14.2)*step(abs(p.x),11.5);float dg=smoothstep(-.03,.03,sin((q.x+q.y)*3.14159/1.15)*.2);a=mix(a,mix(vec3(.60,.27,.018),vec3(.74,.70,.58),dg)*(.42+.60*h),onGrass(ez,h,n.g)*.93*hu);",
          " float L=grid(q,dx,dy);a=mix(a,vec3(.82,.80,.74)*(.60+.45*h),onGrass(L,h,n.g)*.95*hu);",
          " a=mix(a,t.rgb*(.72+.36*h),onGrass(t.a*uPlayA,h+.12,n.g)*.98);",
          " float hm=hotAt(p)*(1.-t.a);if(hm>.002)emi+=coals(p,dx,dy,hm,a);",
          // light coming through the blades from behind
          " emi+=a*vec3(1.1,.95,.25)*h*h*.42*uBank.x*uDim*(1.-shadows(vec3(p.x,0.,p.y)));wet=0.;return a;}",
          "vec3 sheen(vec3 P,vec3 V,float h,float w){vec3 R=vec3(-V.x,V.y,-V.z);float s=pow(max(dot(R,KEY),0.),7.);return vec3(1.,.62,.26)*(s*.20+pow(1.-V.y,5.)*.05)*h*h*(1.-shadows(P))*uDim*uBank.x+lampOn(P.xz)*.03*h;}"].join("\n"),
        sky: BG("33.", "36.", "-6.", [
          "float hills(float x,float s,float a){return a*(textureLod(uNoise,vec2(x*s,.13),0.).r*.7+textureLod(uNoise,vec2(x*s*3.7,.57),0.).g*.3);}",
          "vec3 scene(vec2 q,vec3 d){float y=q.y,x=q.x;vec3 K=KEY;float sd=max(dot(d,K),0.);float e=max(d.y,0.);",
          " vec3 c=mix(vec3(1.02,.55,.22),vec3(.62,.46,.42),smoothstep(.0,.16,e));c=mix(c,vec3(.17,.27,.47),smoothstep(.10,.55,e));",
          " vec2 cu=d.xz/max(d.y+.10,.05);float cl=textureLod(uNoise,cu*vec2(.035,.10)+vec2(uT*.0006,.2),0.).r*.6+textureLod(uNoise,cu*vec2(.12,.34),0.).g*.4;cl=smoothstep(.48,.78,cl)*smoothstep(.02,.12,e);c=mix(c,mix(vec3(1.25,.66,.34),vec3(.52,.42,.46),smoothstep(.2,.5,e)),cl*.75);",
          " c+=vec3(1.3,.72,.28)*(pow(sd,7.)*.55+pow(sd,60.)*1.3)+vec3(9.,6.,3.)*smoothstep(.99945,.9997,sd);c*=mix(.55,1.,uDim);",
          " vec3 hz=vec3(.95,.50,.22);float t1=6.4+hills(x,.021,3.4),t2=4.4+hills(x+40.,.045,3.6);",
          " c=mix(c,mix(vec3(.115,.115,.150),hz,.34),smoothstep(.08,-.08,y-t1));float lf=textureLod(uNoise,vec2(x*.34,y*.36),0.).g;c=mix(c,mix(vec3(.016,.026,.010)+vec3(.045,.040,.008)*lf+vec3(.20,.10,.02)*lf*smoothstep(t2-1.3,t2+.2,y),hz,.045),smoothstep(.12,-.12,y-t2-(lf-.5)*.8));",
          // one bank of open bleachers, with daylight at both ends
          " float en=smoothstep(17.6,17.4,abs(x));float top=6.3;if(y<top+.9&&en>0.){float w=smoothstep(.04,-.04,y-top)*en;vec3 f=fans(vec2(x,y-1.2),.030)*cell(x+4.2,8.4,.45);float al=bar(fract((y-1.2)/.62)-.06,.05,.03);",
          "  vec3 st=mix(vec3(.17,.125,.090),vec3(.42,.27,.15),al);float seat=step(.018,dot(f,vec3(.33)));vec3 g=f*vec3(3.9,3.1,2.6)*mix(vec3(1.),vec3(.8)+uCrowdC*.9,uCrowd)+st*.10;g+=vec3(1.1,.60,.25)*.06*smoothstep(top-2.6,top,y);c=mix(c,g*mix(.5,1.,uDim),w*step(1.15,y));",
          "  float rl=max(bar(y-top-.75,.035,.02),bar(fract(x/2.2)-.5,.018,.01)*step(top,y)*step(y,top+.78))*en;c=mix(c,vec3(.12,.09,.07),rl);}",
          " float w0=bar(y-.62,.60,.04);vec3 l=textureLod(uLed,vec2(x/24.,(1.22-y)/1.2),0.).rgb;c=mix(c,(l*l*.46+vec3(.012,.030,.022))*mix(.6,1.,uDim),w0*en);c=mix(c,vec3(.10,.075,.03),bar(y-.5,.5,.04)*(1.-en)*bar(fract(x*1.6)-.5,.10,.05));",
          " for(int i=0;i<2;i++){float px=i==0?-19.6:19.6;float pole=bar(x-px,.13,.03)*step(y,17.);vec2 k=vec2(x-px,y-17.);float bx=bar(k.x,1.7,.04)*bar(k.y,.9,.04)*(.55+.45*step(.18,length(fract(k/.62)-.5)));c=mix(c,vec3(.10,.070,.055),max(pole,bx));}return c;}"].join("\n")),
        props: function (k) {
          var g = [0.86, 0.80, 0.70, 0.8], z = -22.4, w = 3.05, pad = [];
          [-w, w].forEach(function (x) { pad = pad.concat(k.box(x - 0.24, 0, z - 0.24, x + 0.24, 1.9, z + 0.24)); });
          return [
            { arr: [].concat(k.tube([[-w, 0, z], [-w, 10.8, z]], 0.095, 10), k.tube([[w, 0, z], [w, 10.8, z]], 0.095, 10), k.tube([[-w, 3.1, z], [w, 3.1, z]], 0.095, 10)), col: g, kind: 0, hot: 0.35, model: shake },
            { arr: pad, col: [0.62, 0.27, 0.02, 0.2], kind: 0 },
            { arr: k.box(-4.1, 7.0, -41.4, 4.1, 10.6, -41.0).concat(k.box(-3.3, 0, -41.4, -3.0, 7, -41.1), k.box(3.0, 0, -41.4, 3.3, 7, -41.1)), col: [0.030, 0.030, 0.030, 0.2], kind: 0 },
            { arr: k.planeZ(-3.9, 7.18, 3.9, 10.42, -40.95), col: [1, 1, 1, 1], kind: 5, tex: "clock" },
            tee(k)];
        },
        cams: { play: [[[0, 3.9, -0.1], [0, 2.35, -11.2], 0.80], [[0, 5.6, 0.4], [0, 2.2, -11.2], 0.92]], wide: [[[-3.4, 0.85, -3.4], [1.6, 3.1, -16], 0.86], [[-0.95, 0.95, -2.6], [0.3, 4.2, -16], 0.98]], top: [[[0, 13.5, -6.4], [0, 0, -8.6], 0.80], [[0, 15, -6.6], [0, 0, -8.8], 0.86]] },
        text: [[-4.6, -12.9, 9.2, 3.7], [-1.75, -12.9, 3.5, 4.0]], ink: "#fbf6ea", board: true, flame: [[4.9, -20.6, 7.6], [3.3, -19.6, 6.6]], goal: [0, 3.1, -22.4], heatC: [0, -9.6], heatK: [[0.72, 0.62], [1.9, 0.5]], day: true,
        setup: function (F, S) { S.playA = 1; S.expo = 0.86; S.bank = [1, 1, 1, 1]; S.crowdC = [0.30, 1.0, 0.55]; gridiron(F, S, "#fbf6ea"); S.extra = { uHush: 0 }; }, uniforms: "uniform float uHush;",
        idle: upright, pose: true,
        right: function (b, m) { var x = rnd(-0.7, 0.7); kickOff(m, b); m.fly([{ to: [x, 5.6, -22.4], apex: 7.2, T: 0.70, spin: [-17, 0, 0], cb: function () { m.hit(); } }, { to: [x * 1.4, 3.4, -38], apex: 5.65, T: 0.55, spin: [-17, 0, 0], cb: function () { m.gone(0.5); } }]); },
        wrong: function (b, m) { var x = rnd(-1.4, 1.4); kickOff(m, b); m.fly([{ to: [x, 3.28, -22.2], apex: 6.4, T: 0.72, spin: [-17, 0, 0], cb: function () { m.rattle(1); m.hit(); m.burst("dust", x, 3.2, -22.1, 12, 0.8); b.v = [x * 0.8, 2.7, 4.6]; m.loose(1.6); } }]); },
        still: { right: [0.3, 5.3, -23.5], wrong: [0.7, 3.95, -21.2] },
      });
    },

    /* ---- MLB: a clear afternoon behind home plate ---- */
    mlb: function () {
      return outdoor({
        id: "mlb", defs: "\n#define SEAMS\n#define BALLTINT vec3(1.0,.97,.92)\n", ball: "baseball", ballR: 0.21, spot: [0, -7.35], bounce: 0.34, home: "drop", ground: ellipse(46, 50, 0), gh: ".060",
        light: [
          "#define KEY normalize(vec3(-.50,.66,.36))", "#define BOUNCE vec3(.23,.10,.050)", "#define HAZE vec3(.42,.52,.60)", "#define HAZEK .13",
          "vec3 sunAt(vec2 p){return vec3(1.62,1.45,1.18)*1.22*uBank.x*mix(.30,1.,uDim);}",
          "vec3 skyAt(vec2 p){return vec3(.30,.41,.60)*(.5+.5*uDim)+flameOn(p)*.7+uCrowdC*uCrowd*.12;}",
          "vec3 lightAt(vec2 p){float r=length((p-uSpot[2].xy)*vec2(1.,.8))/uSpot[2].z;return sunAt(p)*.72+skyAt(p)*.9+uSpotC[2]*uSpot[2].w*exp(-r*r*1.4);}"].join("\n"),
        groundF: [
          "float shadows(vec3 P){float a=sphSh(P,KEY)*.9;vec2 s=-KEY.xz/KEY.y;",
          // the bat lies on the dirt and has its own shade; the grandstand's edge crosses the near corner
          " vec2 b0=vec2(2.35,-6.55),b1=vec2(4.41,-5.83);a=max(a,seg(P.xz,b0+s*.10,b1+s*.13,.115,.03,.03)*.75*uBat);float n=textureLod(uNoise,vec2(P.x*.03,.7),0.).r;a=max(a,smoothstep(.4,1.5,P.z-P.x*.55-3.2+n*2.)*.78);return min(a,.95);}",
          "vec3 dirt(vec2 p,vec2 dx,vec2 dy){vec4 t=textureGrad(uWood,p*.62,dx*.62,dy*.62),u=textureGrad(uWood,p*.17+.4,dx*.17,dy*.17);vec4 n=textureGrad(uNoise,p*.21,dx*.21,dy*.21),m=textureGrad(uNoise,p*1.7,dx*1.7,dy*1.7);",
          " vec3 c=mix(vec3(.170,.062,.024),vec3(.395,.185,.088),clamp(t.b*.75+n.r*.45-.10,0.,1.));c*=.72+.42*m.g+.16*u.b;c=mix(c,vec3(.52,.36,.24),t.a*.32);return c;}",
          "vec3 ground(vec2 p,vec3 V,float dist,vec2 dx,vec2 dy,out float h,out float wet,inout vec3 emi){vec2 q;wet=0.;vec2 H=p-vec2(0.,-7.4);float f=-H.y;float al=max(abs(H.x)-f,0.);",
          " vec4 n=textureGrad(uNoise,p*.8,dx*.8,dy*.8);float rag=(n.g-.5)*.16;",
          // the diamond, seen from home: foul lines at 45 degrees, bases 15 along them
          " vec2 r=vec2(H.x+f,f-H.x)*.70711;vec2 mc=p-vec2(0.,-17.9);float circ=length(H)-5.4;float sq=max(max(-r.x,-r.y)+.0,max(r.x,r.y)-15.);float lanes=max(sq,-(max(max(1.15-r.x,1.15-r.y),max(r.x,r.y)-13.2)));",
          " float inG=max(max(.95-r.x,.95-r.y),max(r.x,r.y)-13.6);float skin=max(length(mc)-17.2,max(-r.x-1.0,-r.y-1.0));float mound=length(mc)-2.5;",
          " float d=min(circ,max(skin,-inG));d=min(d,mound);float g=smoothstep(-.03,.05,d+rag*.6);",                       // 1 = grass
          " vec3 a;h=1.;if(g>.01){vec2 k=r;float ck=smoothstep(-.12,.12,sin(r.x*3.14159/3.1)*.5)+smoothstep(-.12,.12,sin(r.y*3.14159/3.1)*.5);a=turf(p,V,dist,dx,dy,vec3(.026,.066,.012),vec3(.108,.198,.034),h,q)*mix(vec3(.80,.86,.92),vec3(1.24,1.16,1.02),ck*.5);}else{a=vec3(0.);q=p;}",
          " vec3 e=dirt(p,dx,dy);float rk=.5+.5*sin((p.x*.93+p.y*.36+n.r*.5)*46.);e*=1.-.10*rk*smoothstep(.0,.6,-circ)*smoothstep(2.2,3.6,length(H))*smoothstep(16.,8.,dist);",
          // a lip of darker clay where grass meets dirt; spikes and drag marks near the plate
          " e*=1.-.35*smoothstep(-.35,.0,d)*(1.-g);e*=1.-.30*smoothstep(.60,.86,textureGrad(uNoise,p*vec2(.55,.8)+.2,dx*vec2(.55,.8),dy*vec2(.55,.8)).b)*smoothstep(3.4,1.,length(H*vec2(.6,1.)));",
          " a=mix(e,a,g);if(g<.5)h=.62+.3*n.g;",
          // chalk: foul lines, two batter's boxes, broken by the grain of the dirt
          " vec4 t=layer(uPlay,uPlayR,q,dx,dy);float hu=1.-min(uHush,1.)*smoothstep(.05,.38,t.a);float hb=hu*(1.-step(1.5,uHush));float L=0.;vec2 b=abs(vec2(abs(H.x)-1.62,H.y));L=max(L,ln(max(b.x-.86,b.y-1.75),.055)*hb);float fl=max(ln(r.x,.085)*step(0.,r.y),ln(r.y,.085)*step(0.,r.x));L=max(L,fl*step(2.2,length(H)))*hu;",
          " float dust=smoothstep(.20,.62,n.g*.6+textureGrad(uWood,p*.62,dx*.62,dy*.62).b*.75);a=mix(a,vec3(.86,.84,.79),L*mix(dust,.93,g*.6)*.94);a=mix(a,vec3(.60,.44,.34),smoothstep(.34,.0,abs(max(b.x-.86,b.y-1.75)))*.16*(1.-L)*hb);",
          // home plate, the rubber
          " vec2 pl=vec2(abs(H.x),H.y);float pd=max(max(pl.x-.62,-pl.y-.60),max(pl.y-.62,(pl.x+pl.y)-.70));float aa=fwidth(pd)+.004;float on=(1.-smoothstep(-aa,aa,pd))*hb;a*=1.-.42*smoothstep(.12,.0,pd)*(1.-on)*hb;a=mix(a,vec3(.80,.79,.75)*(.86+.20*n.g)*(1.-.45*smoothstep(-.06,-.045,pd)*smoothstep(-.03,-.045,pd)),on);",
          " float rb=max(abs(mc.x)-.5,abs(mc.y)-.12);a=mix(a,vec3(.80),1.-smoothstep(0.,fwidth(rb)+.01,rb));a*=mix(1.,.90+.22*smoothstep(2.5,-2.5,mc.x),step(mound,0.));",
          " a=mix(a,t.rgb*mix(1.,.72+.36*h,g),t.a*uPlayA*mix(mix(dust,1.,.62),smoothstep(.05,.36,h+.1),g)*.98);",
          " vec4 k=layer(uHero,uHeroR,p,dx,dy);a=mix(a,k.rgb,k.a*mix(dust,1.,.35)*uK);",
          " float hm=hotAt(p)*(1.-t.a);if(hm>.002)emi+=coals(p,dx,dy,hm,a);",
          " return a;}",
          "vec3 sheen(vec3 P,vec3 V,float h,float w){return vec3(.60,.72,.85)*pow(1.-V.y,5.)*.05*h*uDim+lampOn(P.xz)*.03*h;}"].join("\n"),
        uniforms: "uniform float uK,uBat,uHush;",
        sky: BG("46.", "50.", "0.", [
          "vec3 scene(vec2 q,vec3 d){float y=q.y,x=q.x;float e=max(d.y,0.);vec3 c=mix(vec3(.60,.74,.88),vec3(.105,.255,.58),smoothstep(.0,.42,e));",
          " vec2 cu=d.xz/max(d.y+.06,.04);float cl=textureLod(uNoise,cu*.045+vec2(uT*.0007,.1),0.).r*.62+textureLod(uNoise,cu*.17+.3,0.).g*.38;float cm=smoothstep(.55,.76,cl)*smoothstep(.02,.10,e);float cs=smoothstep(.50,.85,textureLod(uNoise,cu*.045+vec2(uT*.0007-.012,.114),0.).r);c=mix(c,mix(vec3(1.06,1.03,.98),vec3(.60,.66,.75),cs*.75),cm*.88);c*=mix(.5,1.,uDim);",
          // trees over the bleachers, then the bleachers, then a padded wall with a painted top line
          " float t2=11.4+3.*(textureLod(uNoise,vec2(x*.017,.31),0.).r)+1.1*textureLod(uNoise,vec2(x*.09,.6),0.).g;float lf=textureLod(uNoise,vec2(x*.24,y*.27),0.).g;c=mix(c,mix(vec3(.035,.075,.028)+vec3(.09,.13,.035)*lf,vec3(.50,.62,.74),.30),smoothstep(.15,-.15,y-t2-(lf-.5)));",
          " float top=10.8-step(8.,abs(x))*2.2;float gap=1.-bar(x,3.6,.06);float s=smoothstep(.05,-.05,y-top)*step(3.6,y);",
          " vec3 f=fans(vec2(x,y-3.7),.034)*cell(x+5.,10.,.55);vec3 seat=mix(vec3(.030,.075,.060),vec3(.055,.125,.100),bar(fract((y-3.7)/.62)-.3,.2,.06));float isF=smoothstep(.0045,.012,dot(f,vec3(.33)));vec3 g=mix(seat*.8,f*vec3(9.4,8.8,8.0)*mix(vec3(1.),vec3(.8)+uCrowdC*.8,uCrowd),isF);",
          " g=mix(vec3(.016,.040,.030),g,gap);g*=mix(1.,.55,smoothstep(top-3.,top,y)*step(8.,abs(x))*0.);c=mix(c,g*mix(.5,1.,uDim),s);",
          " float roof=bar(y-top-.10,.10,.04);c=mix(c,vec3(.30,.33,.33),roof);",
          " float w=step(y,3.6);vec3 l=textureLod(uLed,vec2(x/30.,(3.05-y)/2.3),0.).rgb;float pn=bar(fract(x/3.)-.5,.488,.006);vec3 wl=vec3(.018,.070,.046)*(.80+.20*pn)+l*l*.62*step(abs(y-1.9),1.15);wl=mix(wl,vec3(.80,.52,.05),bar(y-3.48,.11,.03));c=mix(c,wl*mix(.6,1.25,uDim),w);",
          // flags along the roof
          " float fx=fract(x/6.4)*6.4-3.2;float fp=bar(fx,.035,.03)*step(top,y)*step(y,top+2.3);c=mix(c,vec3(.5),fp);vec2 fq=vec2(fx-.62,y-top-1.95-.10*sin(fx*5.-uT*4.+x));c=mix(c,mix(vec3(.05,.34,.20),vec3(.75,.70,.58),step(.5,h12(vec2(floor(x/6.4),2.))))*(.85+.25*sin(fx*5.-uT*4.+x)),bar(fq.x,.58,.03)*bar(fq.y,.32,.03));return c;}"].join("\n")),
        props: function (k) {
          var bat = k.lathe([[0, 0], [0.062, 0], [0.066, 0.03], [0.036, 0.07], [0.034, 0.75], [0.050, 1.15], [0.092, 1.65], [0.100, 1.95], [0.092, 2.12], [0.05, 2.17], [0, 2.18]], 16);
          return [
            { arr: bat, col: [0.52, 0.27, 0.10, 0.9], kind: 0, model: batPose, show: function (S) { return !!S.bat || !S.noBat; } },
            { arr: k.box(-15.6, 3.7, -46.6, -5.4, 11.4, -46.0).concat(k.box(-13.6, 11.4, -46.5, -7.4, 12.1, -46.1)), col: [0.014, 0.050, 0.034, 0.2], kind: 0 },
            { arr: k.planeZ(-14.9, 5.9, -6.1, 10.9, -45.9), col: [1, 1, 1, 1], kind: 5, tex: "clock" },
            { arr: k.tube([[-33.5, 0, -38.8], [-33.5, 14, -38.8]], 0.16, 8).concat(k.tube([[33.5, 0, -38.8], [33.5, 14, -38.8]], 0.16, 8)), col: [0.85, 0.52, 0.04, 0.4], kind: 0 },
          ];
        },
        cams: { play: [[[0, 4.4, 0.45], [0, 1.78, -10.8], 0.83], [[0, 6.5, 0.9], [0, 0.7, -10.6], 0.86]], wide: [[[-2.3, 0.72, -3.6], [0.7, 1.35, -12], 0.80], [[-1.0, 0.95, -2.9], [0.2, 1.9, -12], 0.92]], top: [[[0, 11.8, -4.9], [0, 0, -7.2], 0.80], [[0, 13.5, -5.2], [0, 0, -7.6], 0.86]] },
        text: [[-4.4, -15.2, 8.8, 3.4], [-1.9, -15.2, 3.8, 4.2]], ink: "#fbf6ea", board: true, flame: [[5.6, -13.4, 4.8], [2.5, -13.6, 4.2]], goal: [0, 0.4, -7.4], heatC: [0, -9.4], heatK: [[0.80, 0.8], [2.1, 0.6]], day: true,
        setup: function (F, S) {
          S.playA = 1; S.expo = 0.80; S.bank = [1, 1, 1, 1]; S.crowdC = [0.30, 1.0, 0.55]; S.bat = null; S.extra = { uK: 0, uBat: 1, uHush: 0 };
          S.heroR = [-1.0, -11.9, 2.0, 2.0];
          F.paint("hero", function (c) { c.strokeStyle = "#fbf6ea"; c.lineWidth = 40; c.lineCap = "round"; c.lineJoin = "round"; c.beginPath(); c.moveTo(92, 44); c.lineTo(84, 214); c.moveTo(196, 48); c.lineTo(90, 140); c.lineTo(208, 210); c.stroke(); }, 256, 256);
        },
        idle: function (b, t, dt, m) { b.p[1] = m.r + 0.02; m.F.S.extra.uK *= Math.exp(-dt * 1.2); },
        right: function (b, m) {
          var x = rnd(-9, 14); m.F.S.extra.uK = 0; m.F.S.bat = { t: 0, hit: 1 };
          m.fly([{ to: [0.02, 1.45, -7.25], apex: 1.5, T: 0.22, spin: [4, 0, 0], cb: function () { m.hit(true); m.burst("chalk", 0, 1.4, -7.3, 16, 0.8); m.burst("dust", 0, 1.4, -7.3, 14, 1.2); } }, { to: [x, 9.2, -47], apex: 14.6, T: 1.15, spin: [-22, 0, 0], cb: function () { m.gone(0.45); } }]);
        },
        wrong: function (b, m) {
          m.F.S.extra.uK = 0; m.F.S.bat = { t: 0, hit: 0 };
          m.fly([{ to: [0, 1.75, -7.2], apex: 1.8, T: 0.24, spin: [4, 0, 0] }, { to: [0.10, m.r, -6.75], apex: 1.82, T: 0.30, spin: [6, 0, 0], cb: function () { m.hit(); m.burst("clay", 0.1, 0.04, -6.7, 34, 1.0); m.F.S.extra.uK = 1; b.v = [0.5, 1.7, 1.5]; m.loose(1.4); } }]);
        },
        still: { right: [5.0, 11.2, -36], wrong: [0.75, 0.21, -5.9], extra: { right: { uK: 0 }, wrong: { uK: 1 } } },
      });
    },

    /* ---- Premier League: a wet pitch at blue hour, under the lights ---- */
    soccer: function () {
      return outdoor({
        id: "soccer", defs: "\n#define GOALNET\n#define BALLTINT vec3(1.0)\n", ball: "soccer", ballR: 0.30, spot: [0, -8.9], bounce: 0.60, home: "roll", ground: ellipse(30, 29, 0), gh: ".045", tg: ".62",
        light: [
          "#define KEY normalize(vec3(-.42,.78,.46))", "#define BOUNCE vec3(.018,.055,.024)", "#define HAZE vec3(.045,.080,.135)", "#define HAZEK .50",
          "vec3 sunAt(vec2 p){float e=smoothstep(34.,9.,length((p-vec2(0.,-10.))*vec2(.95,.85)));return vec3(1.0,1.04,1.04)*1.70*uBank.x*uDim*mix(.25,1.,e);}",
          "vec3 skyAt(vec2 p){return vec3(.085,.135,.225)*(.5+.5*uDim)+flameOn(p)+uCrowdC*uCrowd*.28;}",
          "vec3 lightAt(vec2 p){float r=length((p-uSpot[2].xy)*vec2(1.,.8))/uSpot[2].z;return sunAt(p)+skyAt(p)+uSpotC[2]*uSpot[2].w*exp(-r*r*1.4);}"].join("\n"),
        groundF: [
          "float shadows(vec3 P){float s=sphSh(P,normalize(vec3(-.60,.62,.40)))*.40+sphSh(P,normalize(vec3(.60,.62,.40)))*.30+sphSh(P,normalize(vec3(-.5,.62,-.58)))*.22;vec2 p=P.xz;",
          " s+=(seg(p,vec2(-3.8,-19.),vec2(-1.2,-20.7),.09,.02,.10)+seg(p,vec2(3.8,-19.),vec2(6.4,-20.7),.09,.02,.10))*.30;return min(s,.92);}",
          "vec3 ground(vec2 p,vec3 V,float dist,vec2 dx,vec2 dy,out float h,out float wet,inout vec3 emi){vec2 q;vec3 a=turf(p,V,dist,dx,dy,vec3(.018,.056,.013),vec3(.066,.150,.034),h,q);",
          // the checker: mown across, then up and down
          " float c1=smoothstep(-.05,.05,sin((p.y+19.)*3.14159/2.55)*.3),c2=smoothstep(-.05,.05,sin((p.x+1.65)*3.14159/3.3)*.3);a*=mix(vec3(.50,.60,.68),vec3(1.55,1.42,1.16),c1*.60+c2*.40);",
          " vec4 t=layer(uPlay,uPlayR,q,dx,dy);float hu=1.-uHush*smoothstep(.05,.38,t.a);vec4 n=textureGrad(uNoise,q*.9,dx*.9,dy*.9);float gz=p.y+19.;float L=0.;L=max(L,ln(gz,.065)*step(abs(p.x),24.));",
          " L=max(L,ln(max(abs(p.x)-6.6,gz-4.3),.06)*step(-.06,gz));L=max(L,ln(max(abs(p.x)-13.,gz-13.2),.06)*step(-.06,gz));",
          " L=max(L,1.-smoothstep(.16,.19,length(p-vec2(0.,-8.9))));L=max(L,ln(length(p-vec2(0.,-8.9))-7.3,.06)*step(13.2,gz));",
          " a=mix(a,vec3(.80,.82,.78)*(.60+.55*h),onGrass(L,h,n.g)*.95*hu);",
          " float wr=smoothstep(.55,.9,textureGrad(uNoise,p*.16,dx*.16,dy*.16).r)*smoothstep(3.5,.4,length(p-vec2(0.,-18.2))*.8);a=mix(a,vec3(.060,.055,.030)*(.4+h),wr*.5);",
          " a=mix(a,t.rgb*(.72+.36*h),onGrass(t.a*uPlayA,h+.12,n.g)*.98);",
          " float hm=hotAt(p)*(1.-t.a);if(hm>.002)emi+=coals(p,dx,dy,hm,a);",
          " wet=smoothstep(.35,.85,textureGrad(uNoise,p*.06+.4,dx*.06,dy*.06).r)*(1.-t.a*.8);return a;}",
          // rain on the grass: the LED boards and the floodlights smear towards you
          "vec3 sheen(vec3 P,vec3 V,float h,float w){float f=pow(1.-V.y,3.);float x=P.x-V.x/max(V.z,.1)*(P.z+23.);vec3 l=textureLod(uLed,vec2(x/24.+uT*.012,.5),3.6).rgb;float n=textureLod(uNoise,P.xz*vec2(1.9,.5),0.).g;",
          " vec3 c=(l*l*1.6+vec3(.05,.09,.14))*exp(-(P.z+23.)*.16)*step(-23.,P.z);c+=vec3(.75,.88,1.)*exp(-pow((abs(x)-13.)*.24,2.))*exp(-(P.z+23.)*.055)*.42;return c*f*(.25+.75*w)*(.35+.9*h)*(.45+.9*n)*.40*uDim*uBank.x+lampOn(P.xz)*.03*h;}"].join("\n"),
        sky: BG("30.", "29.", "0.", [
          "vec3 scene(vec2 q,vec3 d){float y=q.y,x=q.x;float e=max(d.y,0.);vec3 c=mix(vec3(.36,.24,.20),vec3(.085,.135,.26),smoothstep(.02,.24,e));c=mix(c,vec3(.022,.042,.115),smoothstep(.18,.62,e));",
          " vec2 cu=d.xz/max(d.y+.10,.05);float cl=smoothstep(.50,.80,textureLod(uNoise,cu*vec2(.04,.09)+vec2(uT*.0006,.4),0.).r);c=mix(c,vec3(.17,.13,.17),cl*.55*smoothstep(.03,.14,e));c*=mix(.5,1.,uDim);",
          " float hb=10.8-1.8*step(17.5,abs(x));if(y<hb){float dk=smoothstep(hb,hb-2.6,y);vec3 tc=mix(vec3(1.),vec3(.9)+uCrowdC*2.4,uCrowd);",
          "  vec3 f=fans(vec2(x,y-1.7),.030)*cell(x+4.,8.,.36);c=vec3(.006,.008,.011)+f*tc*mix(.60,1.75,dk*smoothstep(9.5,2.,y))*(.25+.75*uDim)*vec3(.95,1.,1.08)*step(1.7,y);",
          // the roof: a deep fascia with a line of lamps tucked under it
          "  float fa=bar(y-hb+.55,.55,.04);c=mix(c,vec3(.030,.040,.052)+vec3(.05,.06,.07)*smoothstep(hb-1.1,hb,y),fa);c+=vec3(.95,.97,1.)*bar(y-hb+1.28,.055,.03)*step(.18,fract(x/2.6))*2.6*uBank.x*uDim;c+=vec3(.6,.72,.85)*.05*exp(-abs(y-hb+1.6)*1.1)*uBank.x*uDim*(1.-fa);",
          "  float po=bar(fract(x/9.)-.5,.014,.004)*step(1.7,y)*step(y,hb-1.1);c=mix(c,vec3(.05,.06,.07),po*.9);c=mix(c,vec3(.012,.018,.022),step(y,1.7));}",
          // corner pylons
          " vec3 lb=vec3(0.);for(int i=0;i<2;i++){float px=i==0?-17.5:17.5;lb+=lampBank(vec2(x-px,y-15.6),vec2(6.,5.),.50);float a=abs(x-px);float py=max(bar(a-.75*(1.-(y-9.)/14.),.06,.03),bar(fract((y+a)/1.1)-.5,.06,.04)*step(a,.7))*step(hb-.2,y)*step(y,14.3);c=mix(c,vec3(.035,.045,.06),py);}",
          " c+=lb*uBank.x*uDim*.80;return c;}"].join("\n")),
        props: function (k) {
          var w = 3.8, h = 2.9, z = -19, d = 2.3, top = 1.0, wh = [0.88, 0.90, 0.90, 1];
          var free = function (u, v) { return Math.sin(u * 3.14159) * Math.sin(Math.min(1, v * 1.1 + 0.05) * 3.14159) * 0.95; };
          return [
            { arr: k.tube([[-w, 0, z], [-w, h, z], [w, h, z], [w, 0, z]], 0.085, 12), col: wh, kind: 0, hot: 0.4, model: shake },
            { arr: [].concat(k.tube([[-w, h, z], [-w, h - 0.05, z - top], [-w, 0.04, z - d], [-w, 0.04, z]], 0.028, 6), k.tube([[w, h, z], [w, h - 0.05, z - top], [w, 0.04, z - d], [w, 0.04, z]], 0.028, 6), k.tube([[-w, 0.04, z - d], [w, 0.04, z - d]], 0.028, 6)), col: [0.42, 0.45, 0.47, 0.6], kind: 0 },
            { arr: k.planeZ(-26, 0.10, 26, 1.12, -23), col: [1, 1, 1, 1], kind: 3 },
            { arr: k.box(-26, 0, -23.3, 26, 0.10, -22.98).concat(k.box(-26, 1.12, -23.3, 26, 1.20, -22.98)), col: [0.016, 0.018, 0.020, 0.3], kind: 0 },
            { arr: k.box(-1.9, 11.0, -28.6, 1.9, 13.2, -28.2).concat(k.box(-0.1, 10, -28.6, 0.1, 11, -28.4)), col: [0.012, 0.014, 0.018, 0.4], kind: 0 },
            { arr: k.planeZ(-1.78, 11.12, 1.78, 13.08, -28.1), col: [1, 1, 1, 1], kind: 5, tex: "clock" },
            { arr: k.sheet([-w, h - 0.05, z - top], [w, h - 0.05, z - top], [w, 0.04, z - d], [-w, 0.04, z - d], 30, 14, [34, 15], free), col: [0.86, 0.90, 0.92, 0.66], kind: 6, blend: true },
            { arr: k.sheet([-w, h, z], [w, h, z], [w, h - 0.05, z - top], [-w, h - 0.05, z - top], 8, 2, [34, 5]), col: [0.86, 0.90, 0.92, 0.6], kind: 6, blend: true },
            { arr: k.sheet([-w, h, z], [-w, h - 0.05, z - top], [-w, 0.04, z - d], [-w, 0.04, z], 4, 8, [8, 14]).concat(k.sheet([w, h, z], [w, h - 0.05, z - top], [w, 0.04, z - d], [w, 0.04, z], 4, 8, [8, 14])), col: [0.86, 0.90, 0.92, 0.55], kind: 6, blend: true },
          ];
        },
        cams: { play: [[[0, 4.1, -1.2], [0, 1.65, -13.0], 0.74], [[0, 5.9, -0.7], [0, 1.4, -12.8], 0.84]], wide: [[[-4.4, 0.95, -4.7], [0.9, 1.75, -17], 0.80], [[-0.9, 1.1, -3.6], [0.1, 2.7, -17], 0.94]], top: [[[0, 13.5, -7.6], [0, 0, -9.8], 0.80], [[0, 14.5, -7.6], [0, 0, -9.9], 0.86]] },
        text: [[-4.6, -14.2, 9.2, 3.8], [-1.75, -14.1, 3.5, 3.9]], ink: "#fbf6ea", board: true, flame: [[5.2, -18.6, 6.0], [3.1, -17.6, 5.0]], goal: [0, 1.6, -19], heatC: [0, -11], heatK: [[0.78, 0.72], [2.0, 0.55]],
        setup: function (F, S) { S.playA = 1; S.expo = 1.02; S.bank = [1, 1, 1, 1]; S.crowdC = [0.10, 0.95, 0.46]; S.extra = { uHush: 0 }; }, uniforms: "uniform float uHush;",
        idle: function (b, t, dt, m) { b.p[1] = m.r; },
        right: function (b, m) { var s = Math.random() < 0.5 ? -1 : 1; m.burst("grass", b.p[0], 0.05, b.p[2], 18, 0.9); m.burst("water", b.p[0], 0.05, b.p[2], 16, 0.9); m.fly([{ to: [s * 3.25, 2.42, -19], apex: 2.75, T: 0.50, bend: -s * 1.1, spin: [6, -s * 14, 0] }, { to: [s * 3.30, 2.15, -20.35], apex: null, T: 0.09, spin: [6, -s * 14, 0], cb: function () { m.net([s * 3.1, 1.95, -20.2], [0, 0.12, -1], 1.0); m.burst("water", s * 3.3, 2.1, -20.3, 26, 0.7); m.hit(); b.v = [-s * 0.4, -0.4, 0.9]; b.box = [-3.4, 3.4, -20.9, -19.3]; m.loose(1.4); } }]); },
        wrong: function (b, m) { var x = rnd(-1.6, 1.6); m.burst("grass", b.p[0], 0.05, b.p[2], 24, 1.0); m.fly([{ to: [x, 3.22, -19], apex: 3.6, T: 0.48, spin: [-9, 0, 0], cb: function () { m.rattle(1); m.hit(); m.burst("water", x, 3.1, -18.9, 22, 0.8); } }, { to: [x * 1.5, 6.4, -28.5], apex: 7.2, T: 0.62, spin: [-14, 0, 0], cb: function () { m.gone(0.55); } }]); },
        still: { right: [2.9, 1.75, -20.0], wrong: [0.5, 4.1, -20.2], hit: [2.9, 1.8, -20.1] },
      });
    },
  };

  /* ---------- small helpers the defs share ---------- */
  function turnY(a) { var c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 1, 0, s, 0, c]); }
  function shake(S) { var a = S.shakeA || 0; if (Math.abs(a) < 0.0004) return null; return new Float32Array([1, 0, 0, 0, a, 1, a * 0.35, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }   // the frame leans and rings
  function tee(k) { return { arr: k.lathe([[0.20, 0], [0.17, 0.03], [0.09, 0.05], [0.09, 0.10], [0, 0.10]], 12), col: [0.80, 0.26, 0.02, 0.3], kind: 0, show: function (S) { return S.tee !== false; }, model: function (S) { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -7.3, 1]); } }; }
  function upright(b, t, dt, m) { b.p[1] = m.r + 0.055; m.F.S.rot = TILT; }
  var TILT = (function () { var a = 0.16, c = Math.cos(a), s = Math.sin(a), y = 0.55, cy = Math.cos(y), sy = Math.sin(y); return new Float32Array([cy, sy * s, -sy * c, 0, c, s, sy, -cy * s, cy * c]); })();
  function kickOff(m, b) { m.burst("grass", b.p[0], 0.05, b.p[2], 26, 1.0); m.burst("dust", b.p[0], 0.05, b.p[2], 8, 0.7); }
  // the bat: resting in the dirt, or one swing through the zone (hit: it stops the ball; miss: only air)
  function batPose(S) {
    var b = S.bat, p0 = [2.35, 0.10, -6.55], a, e, x, y, z;
    if (!b) { a = 1.905; e = 1.56; x = p0[0]; y = p0[1]; z = p0[2]; }                                    // flat on the ground, handle to the left
    else { var k = b.t; var w = ss(0.02, 0.36, k), out = ss(0.62, 1.0, k); a = lerp(3.4, -2.2, w); e = 1.50; x = 1.55; y = lerp(b.hit ? 1.42 : 1.02, 0.10, out); z = -7.55; if (k > 0.62) { a = lerp(-2.2, 1.905 - 6.283, out); x = lerp(1.55, p0[0], out); z = lerp(-7.55, p0[2], out); e = lerp(1.50, 1.56, out); } }
    // +y of the bat is swung to azimuth a (0 = -z), elevation from vertical e
    var ce = Math.cos(e), se = Math.sin(e), ca = Math.cos(a), sa = Math.sin(a);
    return new Float32Array([ca, 0, sa, 0, sa * se, ce, -ca * se, 0, -sa * ce, se, ca * ce, 0, x, y, z, 1]);
  }
  // one line of lettering stretched to a box, the way floor lettering is laid out with tape
  function fit(c, str, x0, y0, x1, y1, o) {
    o = o || {}; var size = 200, ff = fonts(); c.save(); c.font = ff.w + " " + size + "px " + ff.d; c.textAlign = "left"; c.textBaseline = "alphabetic"; var m = c.measureText(str), w = m.actualBoundingBoxRight + m.actualBoundingBoxLeft, H = y1 - y0, W = x1 - x0, h = c.measureText("H").actualBoundingBoxAscent;
    var sy = H / h, sx = W / Math.max(1, w); if (!o.fill) sx = Math.min(sx, sy * (o.wide || 0.8));
    var ww = w * sx, x = o.align === "right" ? x1 - ww : o.align === "left" ? x0 : (x0 + x1 - ww) / 2;
    c.translate(x, y1); c.scale(sx, sy); c.translate(m.actualBoundingBoxLeft, 0);
    (o.lines || []).forEach(function (l) { c.lineJoin = "miter"; c.miterLimit = 3; c.strokeStyle = l[1]; c.lineWidth = l[0] / Math.sqrt(sx * sy); c.strokeText(str, 0, 0); });
    c.fillStyle = o.color || INK; c.fillText(str, 0, 0); c.restore();
  }

  // a number with thousands, for floors seen at a low angle: the font's comma flattens into a point there, so it is cut by hand with a long tail
  function fitNumber(c, str, x0, y0, x1, y1, o) {
    var size = 200, ff = fonts(), parts = str.split(","); c.save(); c.font = ff.w + " " + size + "px " + ff.d; c.textAlign = "left"; c.textBaseline = "alphabetic";
    var h = c.measureText("H").actualBoundingBoxAscent, tail = 0.34, cw = h * 0.40, W = parts.reduce(function (s, p) { return s + c.measureText(p).width; }, 0) + cw * (parts.length - 1);
    var sy = (y1 - y0) / (h * (1 + tail)), sx = Math.min((x1 - x0) / W, sy * (o.wide || 0.8)), x = 0; c.translate((x0 + x1 - W * sx) / 2, y1 - h * tail * sy); c.scale(sx, sy); c.fillStyle = o.color || INK;
    parts.forEach(function (p, i) {
      if (i) { var a = x + cw * 0.36, w = cw * 0.52; c.beginPath(); c.moveTo(a, -h * 0.24); c.lineTo(a + w, -h * 0.24); c.lineTo(a + w, h * 0.03); c.lineTo(a - cw * 0.02, h * tail); c.lineTo(a - cw * 0.42, h * tail); c.lineTo(a, h * 0.03); c.closePath(); c.fill(); x += cw; }
      c.fillText(p, x, 0); x += c.measureText(p).width;
    });
    c.restore();
  }

  /* ================= mount ================= */
  var ALIAS = { epl: "soccer", pl: "soccer", premier: "soccer", basketball: "nba", hockey: "nhl", football: "nfl", college: "cfb", baseball: "mlb" };
  var loading = null;
  function engine(cb) {
    if (X.create) { cb(); return; }
    if (!loading) { loading = []; var s = document.createElement("script"); s.src = base + "ebk-floor.js" + (me && me.src.indexOf("?") > 0 ? me.src.slice(me.src.indexOf("?")) : ""); s.onload = function () { loading.forEach(function (f) { f(); }); loading = []; }; document.head.appendChild(s); }
    loading.push(cb);
  }

  X.surfaces = Object.keys(DEFS);
  X.mount = function (host, o) {
    if (typeof host === "string") host = document.querySelector(host);
    o = Object.assign({ surface: "nba", camera: "play", heat: 0, quality: "auto", board: "", shift: [0, 0], ball: true }, o || {});
    var id = ALIAS[o.surface] || o.surface; if (!DEFS[id]) id = "nba";
    var MOVE = !!(window.EBKMotion && EBKMotion.on) && o.quality !== "still", root = host || document.createElement("div");
    root.classList.add("floor", "floor--" + id);
    var cv = document.createElement("canvas"); cv.className = "floor-cv"; cv.setAttribute("aria-hidden", "true"); root.insertBefore(cv, root.firstChild);
    var F = null, S = null, def = null, dead = false, queue = [], evs = {}, loop = null, tall = false, laid = [], ro = null, T = 0;
    var b = { mode: "rest", p: [0, 0, 0], v: [0, 0, 0], sq: 0, path: null, t: 0, on: o.ball !== false };
    var L = { dim: 0, dimT: 1, house: 1, crowd: 0, crowdT: 0, heat: null, hn: o.heat | 0, exc: 0, edge: 11, glow: 0, goal: 0, warm: 0, ember: 0, flame: 0, hot: 0, shake: 0, shT: 9, netA: 0, netT: 9, dipT: 0 };
    var cam = null, camTo = null, camK = 1, camD = 1, camName = o.camera;
    function emit(n) { (evs[n] || []).forEach(function (f) { try { f(id); } catch (e) { if (window.console) console.error(e); } }); }
    function later(fn) { if (F) fn(); else if (!dead) queue.push(fn); }

    /* what a def may use */
    var m = {
      get F() { return F; }, get def() { return def; }, r: 0,
      fly: function (segs) { b.mode = "fly"; b.path = segs; b.i = 0; b.t = 0; b.from = b.p.slice(); b.box = null; b.catchY = 0; },
      loose: function (life) { b.mode = "loose"; b.t = 0; b.life = life; },
      gone: function (wait) { b.mode = "gone"; b.t = 0; b.life = wait; b.vis = false; emit("land"); },
      burst: function (k, x, y, z, n, p) { F.burst(k, x, y, z, n, p); },
      thud: function (x, z, sp) { b.sq = Math.min(0.26, 0.04 + sp * 0.030); F.ring(x, z, Math.min(0.45, sp * 0.05)); },
      rattle: function (k) { L.shake = 0.030 * k; L.shT = 0; },
      net: function (at, dir, amp) { S.hit = [at[0], at[1], at[2], 0]; S.hitV = dir; L.netA = amp; L.netT = 0; },
      hit: function () { if (b.right) { L.crowdT = 1; L.exc = 1; if (L.hn >= 3) { var g = def.goal; F.burst("spark", g[0], g[1], g[2], 40, 1.2); F.burst("ember", g[0], Math.max(0.1, g[1] - 1), g[2], 40, 1.6); } } emit("hit"); },
    };

    function heatTo(n) { L.hn = clamp(n | 0, 0, 5); L.heat = F ? F.heat(L.hn) : null; }
    function snapHeat() { var h = L.heat; L.edge = h.edge; L.glow = h.glow; L.goal = h.goal; L.warm = h.warm; L.house = h.house; L.flame = h.flame; L.hot = h.ball; }
    function pose(name) { var c = def.cams[name] || def.cams.play; c = c[tall ? 1 : 0]; return { e: c[0].slice(), a: c[1].slice(), f: c[2] }; }
    function setCam(t) {
      var c = cam; if (camK < 1) { var k = ss(0, 1, camK); c = { e: mix3(cam.e, camTo.e, k), a: mix3(cam.a, camTo.a, k), f: lerp(cam.f, camTo.f, k) }; }
      var w = root.clientWidth || 1, h = root.clientHeight || 1, asp = w / h, want = tall ? 0.462 : 1.6, f = c.f;
      if (asp < want) f = 2 * Math.atan(Math.tan(c.f / 2) * Math.min(1.35, want / asp));            // keep the sides when the box is narrower than the shot
      S.eye = [c.e[0] + Math.sin(t * 0.23) * 0.10, c.e[1] + Math.sin(t * 0.31 + 1) * 0.05 + L.exc * 0.02, c.e[2]]; S.at = c.a; S.fov = f;
      if (b.follow) { S.at = mix3(c.a, [b.p[0], b.p[1], b.p[2]], 0.12); }
      S.shift = o.shift; S.roll = 0;
    }
    function rest() { b.mode = "rest"; b.p = [def.spot[0], m.r, def.spot[1]]; b.v = [0, 0, 0]; b.vis = true; b.path = null; b.t = 0; }
    function arc(a, c, apex, D, t) { var h0 = Math.sqrt(Math.max(0.01, apex - a[1])), h1 = Math.sqrt(Math.max(0.01, apex - c[1])), g = 2 * Math.pow((h0 + h1) / D, 2), vy = h0 * Math.sqrt(2 * g), k = t / D; return [lerp(a[0], c[0], k), a[1] + vy * t - g * t * t / 2, lerp(a[2], c[2], k)]; }

    function ballStep(dt) {
      var r = b.mode === "loose" && def.bodyR ? def.bodyR : m.r, p = b.p, old = p.slice(), sp = null;
      b.t += dt;
      if (b.mode === "fly") {
        var sg = b.path[b.i], D = sg.T, t = Math.min(b.t, D), k = t / D;
        if (sg.apex == null) { p = mix3(b.from, sg.to, k); p[1] = lerp(b.from[1], sg.to[1], sg.lift ? k * k * (1 - sg.lift) + k * sg.lift : k); }
        else p = arc(b.from, sg.to, Math.max(sg.apex, b.from[1] + 0.01, sg.to[1] + 0.01), D, t);
        if (sg.bend) p[0] += Math.sin(k * 3.14159) * sg.bend;
        b.p = p; sp = sg.spin;
        if (b.t >= D) { var extra = b.t - D; b.from = b.p.slice(); b.i++; b.t = Math.min(extra, 0.02); if (b.i >= b.path.length) b.mode = "loose", b.life = 1; if (sg.cb) sg.cb(); }
      } else if (b.mode === "loose") {
        b.v[1] -= 15 * dt; if (b.catchY && p[1] > b.catchY && b.v[1] < -4.2) b.v[1] = -4.2;           // the net slows it
        for (var i = 0; i < 3; i++) p[i] += b.v[i] * dt;
        if (b.box) { var B = b.box; if (p[0] < B[0]) { p[0] = B[0]; b.v[0] *= -0.2; } if (p[0] > B[1]) { p[0] = B[1]; b.v[0] *= -0.2; } if (p[2] < B[2]) { p[2] = B[2]; b.v[2] *= -0.2; } if (p[2] > B[3]) { p[2] = B[3]; b.v[2] *= -0.3; } }
        if (p[1] < r && b.v[1] < 0) { var im = -b.v[1]; p[1] = r; b.v[1] = im > 1.1 ? im * def.bounce : 0; b.v[0] *= 0.88; b.v[2] *= 0.88; if (def.egg && im > 1.5) { b.v[0] += rnd(-1.6, 1.6); b.v[2] += rnd(-0.9, 1.4); }
          if (im > 1.2) { m.thud(p[0], p[2], im); F.burst(id === "nhl" ? "snow" : id === "mlb" ? "clay" : id === "nba" ? "dust" : "grass", p[0], 0.04, p[2], im > 4 ? 10 : 4, Math.min(1, im * 0.13)); } }
        if (p[1] <= r + 0.001) { var fr = Math.exp(-dt * (id === "nhl" ? 0.7 : 1.7)); b.v[0] *= fr; b.v[2] *= fr; }
        if (b.t > b.life) { emit("land"); var far = Math.hypot(p[0] - def.spot[0], p[2] - def.spot[1]) > 7.5 || def.home === "drop"; if (far) { b.mode = "gone"; b.t = 0; b.life = 0.05; b.vis = false; } else b.mode = "back"; }
      } else if (b.mode === "gone") {
        if (b.t > b.life) { b.mode = "drop"; b.p = p = [def.spot[0], 3.4, def.spot[1]]; old = p.slice(); b.v = [0, -5, 0]; b.vis = true; }
      } else if (b.mode === "drop") {
        b.v[1] -= 22 * dt; p[1] += b.v[1] * dt; if (def.pose) S.rot = TILT;
        if (p[1] <= r) { var s2 = -b.v[1]; p[1] = r; b.v[1] = s2 * 0.32; m.thud(p[0], p[2], s2 * 0.7); if (s2 < 3.2) rest(); }
      } else if (b.mode === "back") {
        var q = 1 - Math.exp(-dt * 8); p[0] += (def.spot[0] - p[0]) * q; p[2] += (def.spot[1] - p[2]) * q; p[1] += (r - p[1]) * q; if (Math.hypot(p[0] - def.spot[0], p[2] - def.spot[1]) < 0.04) { rest(); b.u = 0; }
      } else { if (b.goTo) { var g = 1 - Math.exp(-dt * 8); p[0] += (b.goTo[0] - p[0]) * g; p[2] += (b.goTo[1] - p[2]) * g; } else def.idle && def.idle(b, T, dt, m); }
      p = b.p;
      if (sp) F.spin(sp[0], sp[1], sp[2], dt);
      else if (b.mode === "loose" || b.mode === "back" || b.goTo) { var vx = (p[0] - old[0]) / dt, vz = (p[2] - old[2]) / dt; if (id === "nhl") F.spin(0, 6 * Math.min(1, Math.hypot(vx, vz)), 0, dt); else F.spin(vz / r * 0.8, 0, -vx / r * 0.8, dt); }
      if (def.morph && b.mode === "loose" && p[1] < r + 0.03) S.rot = turnY(T * 5);
      b.sq *= Math.exp(-dt * 17);
      if (L.hot > 0.6 && b.vis && Math.random() < dt * 40) F.burst("ember", p[0], p[1], p[2], 1, 0.6);
    }

    function apply(t) {
      var g = def.goal, fl = def.flame[tall ? 1 : 0], k = def.heatK[tall ? 1 : 0];
      S.t = t; S.dim = L.dim * L.house; S.crowd = L.crowd; S.ball = b.p; S.ballOn = b.on && b.vis !== false; S.squash = b.sq; S.hot = L.hot;
      S.heat = [def.heatC[0], def.heatC[1], L.edge + (MOVE ? Math.sin(t * 2.1) * 0.10 : 0), L.glow]; S.heatK = k; S.flame = [fl[0], fl[1], fl[2], L.flame * (MOVE ? 0.90 + 0.10 * Math.sin(t * 9) * Math.sin(t * 5.3) : 1)];
      var w = L.warm / Math.max(0.4, L.dim * L.house);
      if (def.beams) { S.spot[0] = [Math.sin(t * 0.43) * 3.6, -8.4 + Math.cos(t * 0.31) * 1.6, 2.6, 0.75]; S.spot[1] = [-Math.sin(t * 0.37 + 1.1) * 4, -8.8 + Math.sin(t * 0.52) * 1.7, 2.2, 0.65]; S.spot[2] = [def.spot[0], def.spot[1] - 0.4, 1.7 + L.exc * 0.8, 0.9 + L.exc * 1.1 + w * 1.2]; S.spotC[2] = [1, lerp(0.95, 0.62, L.warm), lerp(0.86, 0.30, L.warm)]; }
      else { S.spot[2] = [def.spot[0], def.spot[1] - 0.6, 2.6, w * (def.day ? 1.6 : 1.5) + (id === "nhl" ? 0.35 + L.exc * 0.8 : 0)]; S.spotC[2] = w > 0.05 ? [1, 0.60, 0.24] : [1, 0.98, 0.95]; }
    }
    function tick(dt, t) {
      if (dead || !F) return; T = t == null ? T + dt : t;
      var f = 1 - Math.exp(-dt * 3.2), h = L.heat;
      if (L.dipT > 0) { L.dipT -= dt; if (L.dipT <= 0) L.dimT = 1; }
      L.dim += (L.dimT - L.dim) * (1 - Math.exp(-dt * (L.dimT < L.dim ? 16 : 5)));
      L.crowdT *= Math.exp(-dt * 0.9); L.crowd += (L.crowdT - L.crowd) * (1 - Math.exp(-dt * (L.crowdT > L.crowd ? 11 : 2.2))); L.exc *= Math.exp(-dt * 2.4);
      ["edge", "glow", "goal", "warm", "house", "flame"].forEach(function (k) { L[k] += (h[k] - L[k]) * f; }); L.hot += (h.ball - L.hot) * f;
      if (h.ember && L.glow > 0.2 && Math.random() < dt * h.ember) { var sd = Math.random() < 0.5 ? -1 : 1, wd = tall ? 1.8 : 4.4; F.burst("ember", sd * (wd + Math.random() * (tall ? 0.8 : 4)), 0.03, def.goal[2] + 1 + Math.random() * 6, 1, 1.1); }
      if (L.flame > 0.5 && Math.random() < dt * 22) { var fp = def.flame[tall ? 1 : 0]; F.burst("ember", (Math.random() < 0.5 ? -1 : 1) * fp[0], fp[2] * 0.45, fp[1], 1, 1.4); }
      L.shT += dt; S.shakeA = L.shake * Math.exp(-L.shT * 3.4) * Math.sin(L.shT * 46);
      L.netT += dt; S.hit[3] = L.netA * Math.exp(-L.netT * 3.0) * Math.cos(L.netT * 13) * ss(0, 0.05, L.netT);
      if (S.bat) { S.bat.t += dt; if (S.bat.t > 1.0) S.bat = null; }
      if (S.extra) S.extra.uBat = S.bat || S.noBat ? 0 : 1;
      ballStep(dt); F.step(dt);
      if (def.breath && Math.random() < dt * 0.6) F.burst("mote", rnd(-5, 5), rnd(0.4, 3), rnd(-12, -5), 1, 1);
      if (camK < 1) { camK = Math.min(1, camK + dt / camD); if (camK >= 1) cam = camTo; }
      setCam(T); apply(T); F.draw(); lay(); govern(dt);
    }
    // auto quality: step the resolution down when frames run long, once, and never back up
    var gN = 0, gT = 0; function govern(dt) { if (o.quality !== "auto" || S.scale < 0.6) return; if (dt > 0.09) return; gN++; gT += dt; if (gT > 1.6) { var ms = gT / gN; if (T > 3 && ms > 0.0225) { S.scale *= 0.84; F.resize(); F.draw(); } gN = gT = 0; } }
    function still(out) {                                 // one composed picture: motion off, or quality "still"
      if (!F) return; heatTo(L.hn); snapHeat(); L.dim = 1; L.crowd = out === "right" ? 0.7 : 0; L.exc = 0; camK = 1; S.hit[3] = 0; S.bat = null;
      rest(); if (def.idle) { b.u = 0; def.idle(b, 0, 0.0001, m); }
      if (out) { b.p = def.still[out].slice(); if (out === "right" && def.still.hit) { S.hit = def.still.hit.concat([0.7]); S.hitV = [0, 0.1, -1]; } if (def.still.extra) Object.assign(S.extra, def.still.extra[out]); if (out === "wrong") L.dim = 0.62; }
      setCam(0); apply(0.6); F.draw(); lay();
    }
    function lay() { laid.forEach(function (d) { F.onFloor(d[0], d[1][0], d[1][1], d[1][2], d[1][3]); }); }
    function size() { if (dead || !F) return; var t = root.clientWidth / Math.max(1, root.clientHeight) < 0.85; if (t !== tall) { tall = t; cam = pose(camName); camK = 1; if (api._text) paintText(); } setCam(T); F.resize(); if (loop) F.draw(); else still(api._out); }   // a new size wipes the canvas: fill it again in the same frame

    function paintText() {
      var a = api._text, R = (a.o && a.o.rect) || def.text[tall ? 1 : 0]; if (a.o && a.o.cut) { var cut = a.o.cut[tall ? 1 : 0]; if (cut) R = [R[0], R[1], R[2], R[3] - cut]; } S.playR = R; var q = Math.min(200, 2040 / Math.max(R[2], R[3]));
      F.paint("play", function (c, w, h) {
        if (typeof a.t === "function") { a.t(c, function (x) { return (x - R[0]) * q; }, function (z) { return (z - R[1]) * q; }, q); return; }
        var t = a.t.slice(0, 4), n = t.length; if (!n) return; var gap = 0.16, tot = t.reduce(function (s, l) { return s + (l.size || 1); }, 0) + gap * (n - 1) * 1.2, y = 8, u = (h - 16) / tot;
        t.forEach(function (l) { var s = typeof l === "string" ? l : l.text, z = (l.size || 1) * u; (a.o && a.o.comma && /\d,\d/.test(s) ? fitNumber : fit)(c, String(s).toUpperCase(), 10, y, w - 10, y + z, { color: l.color || (a.o && a.o.color) || def.ink, align: (a.o && a.o.align) || "center", wide: tall ? 0.95 : 0.72 }); y += z + gap * 1.2 * u; });
      }, Math.round(R[2] * q), Math.round(R[3] * q));
      S.playA = 1;
    }
    function paintBoard() {
      var v = String(api._board[0] == null ? "" : api._board[0]).toUpperCase(), t = api._board[1];
      F.paint("clock", function (c, w, h) { c.fillStyle = "#060807"; c.fillRect(0, 0, w, h); if (!v) return; fit(c, v, 26, 40, w - 26, h - 40, { color: t === "right" ? GREEN : t === "wrong" ? RED : AMBER, wide: 1.1 }); }, 512, 230);
    }
    function ledText() {                                  // ribbon boards run a pattern; words only if the page asks (o.ribbon)
      F.paint("led", function (c, w, h) {
        var day = id === "cfb" || id === "mlb"; if (!day) { c.fillStyle = "#020604"; c.fillRect(0, 0, w, h); }
        if (o.ribbon) { var f = fonts(); c.textBaseline = "middle"; c.font = f.w + " 104px " + f.d; c.fillStyle = CREAM; var tw = c.measureText(o.ribbon).width + 160, n = Math.max(1, Math.round(w / tw)); c.scale(w / n / tw, 1); for (var i = 0; i < n; i++) c.fillText(o.ribbon, 80 + i * tw, h * 0.54); return; }
        if (day) return;
        for (var x = 0; x < 2048; x += 64) { var k = (x / 64) % 16; c.fillStyle = k < 5 ? CREAM : k < 6 ? "#0a1a14" : k < 14 ? "#1b4636" : "#0a1a14"; c.beginPath(); c.moveTo(x + 22, h * 0.26); c.lineTo(x + 66, h * 0.26); c.lineTo(x + 44, h * 0.74); c.lineTo(x, h * 0.74); c.fill(); }
      }, 2048, 128);
    }

    /* the public side */
    var api = {
      surface: id, host: root, ready: false, live: false, _text: null, _board: [o.board, null], _out: null,
      play: function (r) {
        var right = r === true || r === "right"; later(function () {
          api._out = right ? "right" : "wrong"; if (!loop && !api.manual) { still(api._out); emit("hit"); emit("land"); return; }
          b.right = right; b.goTo = null; if (b.mode !== "rest") { b.vis = true; if (b.mode !== "back") rest(); else b.p[1] = m.r; } b.box = null; b.catchY = 0;
          if (right) { L.dimT = 1.10; L.dipT = 0.9; } else { L.crowdT = 0; L.crowd *= 0.3; L.dimT = def.day ? 0.52 : 0.30; L.dipT = 1.0; }
          def[right ? "right" : "wrong"](b, m);
        }); return api;
      },
      heat: function (n) { L.hn = clamp(n | 0, 0, 5); later(function () { heatTo(n); if (!loop && !api.manual) still(api._out); }); return api; },
      text: function (t, op) { api._text = { t: typeof t === "string" ? [t] : t || [], o: op || {} }; later(function () { paintText(); if (!loop && !api.manual) still(api._out); }); return api; },
      board: function (v, tone) { api._board = [v, tone]; later(function () { paintBoard(); if (!loop && !api.manual) still(api._out); }); return api; },
      camera: function (name, ms) { camName = name; later(function () { if (!loop || ms === 0) { cam = pose(name); camK = 1; if (!loop && !api.manual) still(api._out); return; } var k = ss(0, 1, camK), now = camK < 1 ? { e: mix3(cam.e, camTo.e, k), a: mix3(cam.a, camTo.a, k), f: lerp(cam.f, camTo.f, k) } : cam; cam = now; camTo = pose(name); camK = 0; camD = (ms || 900) / 1000; }); return api; },
      light: function (k) { later(function () { L.dimT = clamp(k, 0.1, 1.3); L.dipT = 0; }); return api; },
      lay: function (el, rect) { laid = laid.filter(function (d) { return d[0] !== el; }); if (rect) { el.style.position = "absolute"; el.style.left = el.style.top = "0"; el.style.transformOrigin = "0 0"; laid.push([el, rect]); later(lay); } return api; },
      on: function (n, fn) { (evs[n] = evs[n] || []).push(fn); if (n === "ready" && api.ready) fn(id); return api; },
      ball: {
        show: function () { b.on = true; later(function () { if (!loop) still(api._out); }); }, hide: function () { b.on = false; later(function () { if (!loop) still(api._out); }); },
        to: function (x, z) { later(function () { if (b.mode === "rest") b.goTo = x == null ? null : [x, z]; }); },
        home: function (x, z) { later(function () { def.spot = [x, z == null ? def.spot[1] : z]; if (b.mode === "rest") rest(); if (!loop && !api.manual) still(api._out); }); },   // where it waits, comes back to and is played from
        hop: function (p) { later(function () { if (loop && b.mode === "rest") { b.v = [0, 3 * (p || 1), 0]; b.mode = "drop"; b.p[1] += 0.02; } }); },
      },
      destroy: function () { if (dead) return; dead = true; queue = []; if (loop) loop.stop(); if (ro) ro.disconnect(); if (F) F.destroy(); cv.remove(); root.classList.remove("floor-live"); laid.forEach(function (d) { d[0].style.transform = ""; }); },
      _tick: tick, _S: function () { return S; }, _L: L, _b: b,
    };
    if (o.text) api._text = { t: typeof o.text === "string" ? [o.text] : o.text, o: {} };

    // the canvas is a black sheet until the graphics chip has really finished the first picture (it builds its programs then)
    function shown(then) {
      var gl = F.gl, s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
      (function look() {
        if (dead || gl.isContextLost()) return;
        if (s && gl.clientWaitSync(s, 0, 0) === gl.TIMEOUT_EXPIRED) { setTimeout(look, 30); return; }
        if (s) gl.deleteSync(s); then();
      })();
    }
    function boot() {
      if (dead) return; C = X.chunks; def = DEFS[id]();
      if (def.uniforms) { def.floorF = def.floorF.replace("float ln(float d", def.uniforms + "float ln(float d"); }
      X.create(cv, function (f) {
        if (dead) { if (f) f.destroy(); return; }
        if (!f) { cv.remove(); queue = []; api.ready = true; emit("ready"); return; }
        F = f; S = F.S; api.F = F; m.r = def.half || def.ballR; S.ballR = def.ballR; S.bodyR = def.bodyR || 0; S.morph = def.morph || 0; S.tee = o.tee !== false;
        if (o.quality === "low") S.scale = 0.72;
        def.setup(F, S); ledText(); heatTo(L.hn); snapHeat(); tall = root.clientWidth / Math.max(1, root.clientHeight) < 0.85; cam = pose(camName);
        rest(); paintBoard(); if (api._text) paintText();
        api.ready = api.live = true; var q = queue; queue = []; q.forEach(function (fn) { fn(); });
        cv.addEventListener("webglcontextlost", function (e) { e.preventDefault(); root.classList.remove("floor-live"); });
        setCam(0); F.resize(); still(api._out); L.dim = 1; if (!api._out) rest();
        shown(function () { root.classList.add("floor-live"); });
        F.onload = function () { if (!loop && !api.manual) still(api._out); };
        if (document.fonts && document.fonts.load) document.fonts.load(fonts().w + ' 40px ' + fonts().d).then(function () { if (dead) return; if (o.ribbon) ledText(); paintBoard(); if (api._text) paintText(); if (!loop && !api.manual) still(api._out); }).catch(function () {});
        if (MOVE && !o.manual) loop = frames(tick, root);
        if (o.manual) api.manual = true;
        if ("ResizeObserver" in window) { ro = new ResizeObserver(size); ro.observe(root); }
        emit("ready");
      }, def);
    }
    // the page's own content first, the floor after the first paint
    requestAnimationFrame(function () { setTimeout(function () { engine(boot); }, 0); });
    return api;
  };
})();
