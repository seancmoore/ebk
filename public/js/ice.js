/* ============================================================
   EBK · a sheet of ice, seen from straight above, with snow lying on it. window.EBKIce.
     var ice = EBKIce.mount(stage)          stage: a positioned box; its text sits between the ice and the snow
     ice.clear(el | [el, ...], { now })     the scraper pushes the snow off these boxes, -> Promise
     ice.gouge(el, { now })                 a skate cuts straight through this line of text
     ice.pool(el)                           this box is clear black ice, with something frozen far down in it
     ice.puck(from, { through, seed })      a puck is shot at the pool: it chips the ice, or goes through; -> Promise at the hit
     ice.open({ soft, now })                the light comes on under the pool (after a hit, or on its own)
     ice.blow()                             every flake left on the sheet goes at once
     ice.relay()                            lay it all again (after a layout change)
   One mask canvas holds everything: red = how much snow, green = blade cuts, blue = cracks. Two small
   shaders read it, one under the text (ice) and one over it (snow). Nothing is drawn while nothing changes.
   Motion off: each call lays the finished picture. No WebGL2: the same mask, shaded once on the CPU.
   ============================================================ */
(function () {
  "use strict";
  function moves() { return !!(window.EBKMotion && EBKMotion.on); }
  function rnd(s) { s = Math.abs(Math.round(s)) % 2147483647 || 7; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function snd(n) { if (window.EBKS) EBKS.play(n); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  var VS = "#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}";
  var HEAD = "#version 300 es\nprecision highp float;precision highp sampler2D;uniform sampler2D M,T;uniform vec2 R,A;uniform float k;out vec4 o;\n" +
    "float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}\n" +
    "float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}\n";
  var SNOW = HEAD + "uniform vec4 B;\n" +
    "float hg(vec2 p){float r=texture(M,p/R).r;float d=distance(p,B.xy)+40.*vn(p*.03);return r*smoothstep(B.z-110.,B.z,d);}\n" +
    "void main(){vec2 p=vec2(gl_FragCoord.x,A.y-gl_FragCoord.y)/k;vec3 s=texture(T,p/440.).rgb;float n=(s.g-.925)*7.;float h=hg(p);vec2 e=vec2(3.,0.);\n" +
    " float a=smoothstep(.16,.30,h+n*.13*smoothstep(0.,.25,h));vec2 g=vec2(hg(p+e.xy)-hg(p-e.xy),hg(p+e.yx)-hg(p-e.yx));\n" +
    " vec2 gd=vec2(texture(T,(p+e.xy*.6)/440.).g-texture(T,(p-e.xy*.6)/440.).g,texture(T,(p+e.yx*.6)/440.).g-texture(T,(p-e.yx*.6)/440.).g);\n" +
    " vec3 N=normalize(vec3(-(g*2.7+gd*1.6),1.));float l=dot(N,normalize(vec3(-.52,-.70,.62)));\n" +
    " vec3 c=mix(vec3(.60,.70,.82),vec3(.945,.958,.975),smoothstep(.12,.66,l));c=mix(c,vec3(1.),smoothstep(.70,.98,l));c*=.93+.07*s.g+.05*(vn(p*.006)-.5);\n" +
    " float sh=smoothstep(.12,.5,hg(p+vec2(-7.,-10.)))*.36+smoothstep(.12,.5,hg(p+vec2(-3.,-4.)))*.18;vec4 r=vec4(c,1.)*a+vec4(vec3(.03,.12,.22)*sh,sh)*(1.-a);\n" +
    " float q=texture(M,p/R).g;if(q>.02){float up=texture(M,(p+vec2(-1.6,-2.2))/R).g,dn=texture(M,(p+vec2(1.6,2.2))/R).g;float ca=smoothstep(.10,.42,q+(n*.10))*(1.-a*.6);vec3 cc=mix(vec3(.985,.995,1.),vec3(.46,.62,.76),clamp((dn-up)*1.5+.10,0.,1.));r=mix(r,vec4(cc,1.),ca);}\n" +
    " o=r;}";
  var ICE = HEAD + "uniform vec4 P,G;uniform vec2 q;uniform float t;\n" +
    "float bx(vec2 p,vec2 b,float r){vec2 d=abs(p)-b+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}\n" +
    "float pool(vec2 p){vec2 c=P.xy+P.zw*.5;return bx(p-c,P.zw*.5,min(P.w*.46,90.))+(vn(p*.018)-.5)*26.+(vn(p*.09)-.5)*5.;}\n" +
    "void main(){vec2 p=vec2(gl_FragCoord.x,A.y-gl_FragCoord.y)/k;vec4 m=texture(M,p/R);\n" +
    " vec3 c=texture(T,p/vec2(1600.,1000.)).rgb;float sc=smoothstep(.80,.93,c.r);c*=mix(vec3(.94,.965,.985),vec3(1.02),vn(p*.0032));\n" +
    // the paint is under the ice: a face-off circle and its hash marks
    " vec2 fc=vec2(G.z,G.w);float fr=max(150.,min(R.x,R.y)*.40);vec2 fp=p-fc;float fd=abs(length(fp)-fr);float wear=.78+.3*vn(p*.05);float ring=smoothstep(9.,6.5,fd);\n" +
    " ring=max(ring,smoothstep(2.,0.,bx(vec2(abs(fp.x)-fr*.16,abs(fp.y)-fr-26.),vec2(3.5,20.),1.)));c=mix(c,vec3(.80,.33,.36),ring*.42*wear);\n" +
    // the lights over the rink, lying in the wet surface
    " vec2 lp=vec2(p.x+q.x*70.,p.y+q.y*46.);float lx=smoothstep(.46,.18,abs(fract(lp.x/430.)-.5)),ly=smoothstep(.34,.02,abs(fract(lp.y/360.+.2)-.5));c+=vec3(.11,.105,.095)*lx*ly*(.55+.45*vn(p*.02));\n" +
    " c=mix(c,vec3(.93,.97,1.),sc*.35*lx);\n" +
    " float sd=P.z>1.?pool(p):999.;if(sd<16.){float in_=smoothstep(3.,-9.,sd),dp=smoothstep(4.,-74.,sd);vec2 pc=P.xy+P.zw*.5,uv=(p-pc)/P.zw;\n" +
    "  vec3 d=mix(vec3(.20,.40,.53),vec3(.012,.050,.085),dp);d+=vec3(.02,.055,.08)*vn((p+q*30.)*.012);\n" +
    // light from below
    "  float gl=exp(-dot(uv*vec2(1.5,2.1),uv*vec2(1.5,2.1))*2.2)*G.x;d+=vec3(.09,.34,.40)*gl*(.75+.25*vn(p*.03+t*.4));\n" +
    // something is frozen down there: it is never the answer, only its shape
    "  vec2 gp=p+q*vec2(34.,24.)-pc;float row=0.;for(int i=0;i<2;i++){float y=gp.y+(float(i)-.5)*P.w*.27;float w=P.z*(i==0?.31:.24);float bl=smoothstep(P.w*.15,P.w*.03,abs(y))*smoothstep(w,w-46.,abs(gp.x));row=max(row,bl*smoothstep(.18,.72,vn(vec2(gp.x*.034+float(i)*17.,y*.012+3.))*.75+.25*vn(gp*.06)));}\n" +
    "  d=mix(d,vec3(.40,.52,.58),row*G.y*.40);\n" +
    // frozen bubbles and old fractures, each at its own depth
    "  for(int i=0;i<4;i++){float z=float(i)/3.;float cs=mix(62.,30.,z);vec2 bp=(p+q*mix(4.,30.,z)+float(i)*37.)/cs;vec2 id=floor(bp);float r=h1(id+float(i)*9.);if(r>.62){vec2 bc=fract(bp)-.5-(vec2(h1(id+3.),h1(id+5.))-.5)*.6;float rad=mix(.05,.15,h1(id+7.));float bd=length(bc)-rad;float rim=smoothstep(.05,.0,abs(bd))*.5+smoothstep(.02,-.06,bd)*.16;float hi=smoothstep(rad*.5,0.,length(bc+rad*.38));d+=vec3(.55,.72,.80)*(rim+hi*.8)*mix(.62,.12,z);}}\n" +
    "  float f=vn((p+q*14.)*.0085+4.);float v=pow(1.-abs(2.*vn((p+q*14.)*vec2(.006,.011)+9.)-1.),26.);d+=vec3(.30,.44,.52)*v*smoothstep(.45,.75,f)*.55;\n" +
    "  vec2 e=vec2(2.,0.);vec2 gr=vec2(pool(p+e.xy)-pool(p-e.xy),pool(p+e.yx)-pool(p-e.yx))/4.;float lip=smoothstep(12.,0.,abs(sd+1.));\n" +
    "  d+=vec3(.10,.13,.15)*smoothstep(.30,.0,abs(fract((p.x*.8+p.y*.5+q.x*90.)/760.)-.5))*.55;c=mix(c,d,in_);c+=lip*dot(gr,normalize(vec2(.6,.8)))*vec3(.30,.33,.36);}\n" +
    " if(m.b>.01){float up=texture(M,(p+vec2(-1.5,-2.))/R).b;c=mix(c,vec3(.02,.10,.16),smoothstep(.1,.6,up)*.5*(1.-m.b));c+=vec3(.72,.86,.92)*smoothstep(.06,.7,m.b);}\n" +
    " c+=(h1(gl_FragCoord.xy)-.5)*.010;o=vec4(c,1.);}";

  function pane(cv, fs, names, img, alpha, wrap, done) {
    var gl = cv.getContext("webgl2", { alpha: alpha, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: false }); if (!gl) return null;
    var p = gl.createProgram(), par = gl.getExtension("KHR_parallel_shader_compile"), U = {}, ok = false, tex = [], picture = false, o = { gl: gl, ready: false };
    [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]].forEach(function (s) { var h = gl.createShader(s[0]); gl.shaderSource(h, s[1]); gl.compileShader(h); gl.attachShader(p, h); if (window.EBK_GLDEBUG && !gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(h)); }); gl.linkProgram(p);
    function T(i, w, f) { var x = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); tex[i] = x; }
    T(0, gl.CLAMP_TO_EDGE, gl.LINEAR); T(1, wrap ? gl.REPEAT : gl.MIRRORED_REPEAT, gl.LINEAR_MIPMAP_LINEAR); gl.bindVertexArray(gl.createVertexArray());
    var im = new Image(); im.onload = function () { gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); picture = true; poll(); }; im.onerror = function () { done(false); }; im.src = img;
    function poll() { if (o.ready) return; if (par && !gl.getProgramParameter(p, par.COMPLETION_STATUS_KHR)) return setTimeout(poll, 16); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return done(false); gl.useProgram(p); names.concat(["M", "T", "R", "A", "k"]).forEach(function (n) { U[n] = gl.getUniformLocation(p, n); }); gl.uniform1i(U.M, 0); gl.uniform1i(U.T, 1); ok = true; o.ready = picture; done(true); }
    o.mask = function (m) { gl.activeTexture(gl.TEXTURE0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, m); };
    o.draw = function (W, H, k, u) {
      if (!ok) return; var w = Math.round(W * k), h = Math.round(H * k); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      gl.viewport(0, 0, w, h); gl.uniform2f(U.R, W, H); gl.uniform2f(U.A, w, h); gl.uniform1f(U.k, k); for (var n in u) if (U[n]) gl["uniform" + (u[n].length || 1) + "f"].apply(gl, [U[n]].concat(u[n])); gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    return o;
  }

  function mount(stage) {
    var ice = document.createElement("canvas"), snow = document.createElement("canvas"), fly = document.createElement("canvas"); ice.className = "ice-cv"; snow.className = "snow-cv"; fly.className = "fly-cv";
    [ice, snow, fly].forEach(function (c) { c.setAttribute("aria-hidden", "true"); stage.appendChild(c); });
    var M = document.createElement("canvas"), m = M.getContext("2d"), F = fly.getContext("2d"), W = 0, H = 0, Q = 0.5, D = 1, fk = 1;
    var jobs = [], sweep = null, bits = [], shards = [], pk = null, puckImg = new Image(), run = null, dirtyM = true, dirty = true, soft = false, gone = false, dead = 0;
    var kept = { clear: [], done: [], gouge: [], hits: [] }, poolEl = null, S = { glow: 0, ghost: 1, glowTo: 0, ghostTo: 1, q: [0, 0], qt: [0, 0], blow: [0, 0, -300], blowTo: 0, t: 0 }, last = null, down = false, snowImg = null;
    puckImg.src = "/img/home/rack-ball-1.webp";
    var two = 0, A = pane(ice, ICE, ["P", "G", "q", "t"], "/img/home/ice.webp", false, false, arrived), B = A && pane(snow, SNOW, ["B"], "/img/home/snow.webp", true, true, arrived);
    if (!A || !B) flat(); 
    function arrived(ok) { if (gone) return; if (!ok) return flat(); if (++two === 2 || (A.ready && B.ready)) { stage.classList.add("ice-on"); dirtyM = dirty = true; kick(); while (wait.length) wait.shift()(); } }
    var wait = []; function when() { return new Promise(function (ok) { if (soft || (A && B && A.ready && B.ready)) ok(); else { wait.push(ok); setTimeout(ok, 1200); } }); }
    function flat() { if (soft) return; soft = true; stage.classList.add("ice-flat"); ice.remove(); var c = document.createElement("canvas"); c.className = "snow-cv"; c.setAttribute("aria-hidden", "true"); snow.replaceWith(c); snow = c; var im = new Image(); im.onload = function () { snowImg = im; paintFlat(); }; im.src = "/img/home/snow.webp"; setTimeout(function () { while (wait.length) wait.shift()(); }, 0); }

    /* ---------- where things are ---------- */
    function box(el) { var r = el.getBoundingClientRect(), s = stage.getBoundingClientRect(); return { x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height }; }
    function size(force) {
      var w = stage.clientWidth, h = stage.clientHeight; if (!w || !h || (w === W && h === H && !force)) return false; var same = w === W && !force, old = null;
      if (same && M.width) { old = document.createElement("canvas"); old.width = M.width; old.height = M.height; old.getContext("2d").drawImage(M, 0, 0); }
      W = w; H = h; Q = Math.min(0.5, 760 / W); if (W < 620) Q = 0.8; D = Math.min(window.devicePixelRatio || 1, W < 620 ? 1.6 : 1.25); while (W * H * D * D > 2.6e6 && D > 0.6) D -= 0.05; fk = Math.min(1.25, window.devicePixelRatio || 1);
      M.width = Math.round(W * Q); M.height = Math.round(H * Q); fly.width = W * fk; fly.height = H * fk; m.setTransform(M.width / W, 0, 0, M.height / H, 0, 0);
      cover(); if (old) { m.setTransform(1, 0, 0, 1, 0, 0); m.globalCompositeOperation = "copy"; m.save(); m.beginPath(); m.rect(0, 0, old.width, Math.min(old.height, M.height)); m.clip(); m.drawImage(old, 0, 0); m.restore(); m.globalCompositeOperation = "source-over"; m.setTransform(M.width / W, 0, 0, M.height / H, 0, 0); }
      if (S.blown) { mul("#0ff"); m.fillRect(0, 0, W, H); plain(); }
      dirtyM = dirty = true; return !same;
    }
    function cover() {                                                                    // a night of snow: not quite even (the same drifts however long the sheet gets)
      var r = rnd(41); m.globalCompositeOperation = "source-over"; m.fillStyle = "rgb(184,0,0)"; m.fillRect(0, 0, W, H); m.globalCompositeOperation = "lighter";
      for (var i = 0; i < 120; i++) { var x = r() * W, y = r() * 2400, z = 60 + r() * 220, al = 0.05 + r() * 0.12; if (y - z > H) continue; var g = m.createRadialGradient(x, y, 0, x, y, z); g.addColorStop(0, "rgba(255,0,0," + al + ")"); g.addColorStop(1, "rgba(255,0,0,0)"); m.fillStyle = g; m.fillRect(x - z, y - z, z * 2, z * 2); }
      m.globalCompositeOperation = "source-over";
    }
    function relay() {
      size(true);
      kept.clear.forEach(function (els) { passes(rect(els)).forEach(function (p) { scrape(p.x0, p.x1, p.y, p.w, p.d, 1); ragged(p.x0, p.y, p.w); ragged(p.x1, p.y, p.w); }); }); tidy(-1e9, 1e9); plain(); kept.gouge.forEach(function (e) { slash(box(e), 1); }); kept.hits.forEach(function (h) { chip(h); });
      dirtyM = dirty = true; bits = []; draw();
    }

    /* ---------- the mask ---------- */
    function mul(c) { m.globalCompositeOperation = "multiply"; m.fillStyle = m.strokeStyle = c; } function add(c) { m.globalCompositeOperation = "lighter"; m.fillStyle = m.strokeStyle = c; } function plain() { m.globalCompositeOperation = "source-over"; }
    // from a to b (0..1 along the pass): the blade takes the snow, the ends of the blade leave a ridge
    function scrape(x0, x1, y, w, seed, k) {
      var a = Math.min(x0, x1), b = Math.max(x0, x1), n = b - a; if (n < 1) return; var r = rnd(Math.round(a * 13 + y * 7 + seed * 31) + 3), i, s;
      mul("#0ff"); m.fillRect(a, y - w / 2 + 3, n, w - 6); m.beginPath(); for (i = 0; i < n / 9 + 1; i++) for (s = -1; s < 2; s += 2) { var z = 5 + r() * 9; var cx = a + r() * n, cy = y + s * (w / 2 - 6 + r() * 3); m.moveTo(cx + z, cy); m.ellipse(cx, cy, z * 1.9, z * 0.8, 0, 0, 7); } m.fill();
      add("rgba(255,0,0,.12)"); m.beginPath(); for (i = 0; i < n / 5; i++) { s = r() < 0.5 ? -1 : 1; var q = 3 + r() * 6, px = a + r() * n, py = y + s * (w / 2 + 6 + r() * 8); m.moveTo(px + q, py); m.arc(px, py, q, 0, 7); } m.fill();
      add("rgba(220,0,0,.9)"); m.beginPath(); for (i = 0; i < n / 64; i++) { s = r() < 0.5 ? -1 : 1; var c = 1 + r() * 2.2, u = a + r() * n, v = y + s * (w / 2 - 3 - r() * r() * 20); m.moveTo(u + c, v); m.arc(u, v, c, 0, 7); } m.fill(); tidy(y - w / 2 - 20, y + w / 2 + 20); plain(); dirtyM = true;
    }
    // where a pass stops the snow breaks off, it is not cut
    function ragged(x, y, w) { if (x < 4 || x > W - 4) return; var r = rnd(x * 3 + y), i; mul("#0ff"); m.beginPath(); for (i = 0; i <= w / 9; i++) { var z = 8 + r() * 15, v = y - w / 2 + i * 9; m.moveTo(x + z, v); m.ellipse(x + (r() - 0.4) * 9, v, z, 6 + r() * 7, 0, 0, 7); } m.fill(); plain(); dirtyM = true; }
    // no crumb ever lies on words that have been cleared once
    function tidy(y0, y1) { mul("#0ff"); kept.done.forEach(function (e) { var b = box(e); if (b.w && b.y < y1 && b.y + b.h > y0) m.fillRect(b.x - 5, b.y - 3, b.w + 10, b.h + 6); }); }
    function rect(els) { var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; [].concat(els).forEach(function (e) { var b = box(e); if (!b.w || !b.h) return; x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.w); y1 = Math.max(y1, b.y + b.h); }); return x1 > x0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null; }
    function passes(b) {
      if (!b) return []; var pad = W < 620 ? 9 : 14, h = b.h + pad * 2, max = W < 620 ? 150 : 200, n = Math.max(1, Math.ceil(h / max)), w = h / n + (n > 1 ? 16 : 0), out = [], px = W < 620 ? 14 : 48, a = b.x - px, z = b.x + b.w + px; if (a < 60) a = -40; if (z > W - 50) z = W + 40;
      var top = b.y - pad; if (top < 46) { h += top + 12; top = -12; n = Math.max(1, Math.ceil(h / max)); w = h / n + (n > 1 ? 16 : 0); } for (var i = 0; i < n; i++) { var y = top + h * (i + 0.5) / n, d = i % 2 ? -1 : 1; out.push({ x0: d > 0 ? a : z, x1: d > 0 ? z : a, y: y, w: w, d: i }); } return out;
    }
    function slash(b, k, dry) {                                                                // one skate, one push, straight through the words
      var x0 = b.x - 16, x1 = b.x + b.w + 26, y0 = b.y + b.h * 0.84, y1 = b.y + b.h * 0.66; var X = x0 + (x1 - x0) * k, i, r = rnd(Math.round(b.y) + 5); m.lineCap = "round"; add(dry ? "rgba(0,0,0,.95)" : "rgba(0,255,0,.95)");
      m.lineWidth = clamp(b.h * 0.055, 1.9, 2.5); m.beginPath(); m.moveTo(x0, y0); m.quadraticCurveTo((x0 + X) / 2, y0 + (y1 - y0) * k * 0.5 + 5, X, y0 + (y1 - y0) * k); m.stroke();
      m.beginPath(); for (i = 0; i < (x1 - x0) * k / 22; i++) { var u = r(), z = 0.7 + r() * 1.2, px = x0 + (X - x0) * u, py = y0 + (y1 - y0) * u * k + 7 + r() * r() * b.h * 0.5; m.moveTo(px + z, py); m.arc(px, py, z, 0, 7); } m.fill(); plain(); dirtyM = true;
    }
    function chip(h, dry) {                                                                    // a star in the black ice where the puck hit
      var b = box(poolEl), r = rnd(h.seed * 977 + 13), cx = b.x + b.w * h.u, cy = b.y + b.h * h.v, i, n = 8, L = Math.min(b.w * 0.5, b.h * 0.95) * h.size; m.save(); m.beginPath(); m.rect(b.x + 6, b.y + 6, b.w - 12, b.h - 12); m.clip(); add(dry === true ? "rgba(0,0,0,.9)" : "rgba(0,0,255,.9)"); m.lineCap = "round"; m.lineJoin = "round";
      function arm(x, y, a, l, w) { m.lineWidth = w; m.beginPath(); m.moveTo(x, y); var s = 0, step = 16 + r() * 14; while (s < l) { a += (r() - 0.5) * 0.7; x += Math.cos(a) * step; y += Math.sin(a) * step; m.lineTo(x, y); s += step; if (w > 1 && r() < 0.24) { m.stroke(); arm(x, y, a + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.5), l * 0.34, w * 0.55); m.lineWidth = w; m.beginPath(); m.moveTo(x, y); } } m.stroke(); }
      for (i = 0; i < n; i++) arm(cx, cy, i / n * 6.283 + (r() - 0.5) * 0.6, L * (0.45 + r() * 0.65), 2.3);
      m.lineWidth = 1.3; for (i = 1; i < 3; i++) { m.beginPath(); for (var j = 0; j <= n * 2; j++) { var a = j / n * 3.1416, q = L * 0.13 * i * (0.8 + r() * 0.45); m[j ? "lineTo" : "moveTo"](cx + Math.cos(a) * q, cy + Math.sin(a) * q * 0.9); } m.stroke(); } m.beginPath(); m.arc(cx, cy, 6, 0, 7); m.fill(); m.restore(); plain(); dirtyM = true;
    }

    /* ---------- one frame ---------- */
    function draw() {
      if (gone || !W) return; if (soft) { if (dirtyM) { dirtyM = false; paintFlat(); } return; } if (!A.ready || !B.ready) return;
      if (dirtyM) { A.mask(M); B.mask(M); }
      var b = poolEl ? box(poolEl) : { x: 0, y: 0, w: 0, h: 0 }; A.draw(W, H, D, { P: [b.x, b.y, b.w, b.h], G: [S.glow, S.ghost, W < 620 ? W * 0.9 : W * 0.93, H * 0.34], q: S.q, t: S.t });
      if (dirtyM || S.blowing) B.draw(W, H, D, { B: [S.blow[0], S.blow[1], S.blow[2], 0] }); dirtyM = dirty = false;
    }
    function paintFlat() {
      if (!snowImg || !W) return; var w = M.width, h = M.height, i, x, y; snow.width = w; snow.height = h; var c = snow.getContext("2d"); c.fillStyle = c.createPattern(snowImg, "repeat"); c.fillRect(0, 0, w, h);
      var s = c.getImageData(0, 0, w, h), a = s.data, b = m.getImageData(0, 0, w, h).data;
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) { i = (y * w + x) * 4; var r = b[i] / 255, up = b[((Math.max(0, y - 2)) * w + Math.max(0, x - 1)) * 4] / 255, k = clamp((r - 0.14) * 6, 0, 1), l = clamp(1 + (r - up) * 0.9, 0.7, 1.12), g = b[i + 1] / 255; a[i] = a[i] * l; a[i + 1] = a[i + 1] * l; a[i + 2] *= Math.min(1.05, l + 0.05); a[i + 3] = 255 * k; if (k < 0.4 && up > 0.3) { a[i] = 8; a[i + 1] = 30; a[i + 2] = 56; a[i + 3] = 74; } if (g > 0.2) { a[i] = a[i + 1] = a[i + 2] = 255; a[i + 3] = 255 * g; } if (b[i + 2] > 60) { a[i] = 190; a[i + 1] = 220; a[i + 2] = 235; a[i + 3] = b[i + 2]; } }
      c.putImageData(s, 0, 0);
    }
    function step(dt) {
      if (gone) return; dt = Math.min(dt, 0.05); S.t += dt; var busy = false, i;
      if (!sweep && jobs.length) { sweep = jobs.shift(); sweep.i = 0; sweep.x = null; snd("scrape"); }
      if (sweep) { busy = true; var left = dt * (W < 620 ? 1500 : 3300) * (sweep.pace || 1); while (sweep && left > 0) { var p = sweep.list[sweep.i]; if (!p) { if (sweep.els) kept.done = kept.done.concat(sweep.els); tidy(-1e9, 1e9); plain(); dirtyM = true; sweep.ok(); sweep = null; break; } if (sweep.x == null) { sweep.x = p.x0; if (sweep.i) snd("scrape"); } var d = p.x1 > p.x0 ? 1 : -1, go = Math.min(left, Math.abs(p.x1 - sweep.x)), nx = sweep.x + d * go; scrape(sweep.x, nx, p.y, p.w, p.d, 1); spray(nx, p, d, go); sweep.x = nx; left -= go; if (Math.abs(p.x1 - nx) < 0.5) { ragged(p.x0, p.y, p.w); ragged(p.x1, p.y, p.w); sweep.i++; sweep.x = null; } } if (sweep && sweep.list[sweep.i] && sweep.x != null) sweep.at = [sweep.x, sweep.list[sweep.i]]; }
      kept.gouge.forEach(function (e) { if (e.__cut < 1) { busy = true; e.__cut = Math.min(1, e.__cut + dt * 6.5); slash(box(e), e.__cut); var b = box(e), u = e.__cut; for (var j = 0; j < 7; j++) bit(b.x - 16 + (b.w + 42) * u, b.y + b.h * 0.5, 240 + Math.random() * 520, -60 - Math.random() * 380, 1.4 + Math.random() * 2.8); } });
      ["glow", "ghost"].forEach(function (k) { var d = S[k + "To"] - S[k]; if (Math.abs(d) > 0.004) { S[k] += d * Math.min(1, dt * (k === "glow" ? 3.2 : 5)); busy = dirty = true; } });
      for (i = 0; i < 2; i++) { var e = S.qt[i] - S.q[i]; if (Math.abs(e) > 0.002) { S.q[i] += e * Math.min(1, dt * 5); busy = dirty = true; } }
      S.blowing = false; if (S.blowTo) { S.blow[2] += dt * 2600 + S.blow[2] * dt * 1.5; S.blowing = busy = true; if (S.blow[2] >= S.blowTo) { S.blowTo = 0; mul("#0ff"); m.fillRect(0, 0, W, H); plain(); dirtyM = true; S.blow[2] = -300; } }
      if (dirtyM || dirty || S.blowing) draw();
      if (overlay(dt)) busy = true;
      if (!busy) { if (run) { run.stop(); run = null; } }
    }
    function kick() { if (gone) return; if (!moves()) { draw(); return; } if (run) return; if (EBKMotion.loop) run = EBKMotion.loop(step); else setTimeout(kick, 40); }

    /* ---------- everything loose: flakes, the scraper, the puck, broken ice ---------- */
    function bit(x, y, vx, vy, s, l) { if (bits.length < 420) bits.push([x, y, vx, vy, s, l || 0.35 + Math.random() * 0.5, 0]); }
    function spray(x, p, d, go) { for (var i = 0; i < Math.min(10, go / 7); i++) { var o = Math.random() - 0.5; bit(x + d * 14, p.y + o * p.w, d * (120 + Math.random() * 420), o * 420 - 40 - Math.random() * 160, 1.2 + Math.random() * 3.6); } }
    function overlay(dt) {
      F.setTransform(fk, 0, 0, fk, 0, 0); if (dead || bits.length || shards.length || pk || sweep) F.clearRect(0, 0, W, H); dead = 0; var i, b;
      if (S.park && !(sweep && sweep.at)) { F.clearRect(0, 0, W, H); F.save(); F.translate(W * S.park[0], H * S.park[1]); F.rotate(S.park[2]); scraper(0, { x0: 0, x1: 1, y: 0, w: W < 620 ? 96 : 150 }); F.restore(); }
      if (bits.length) { F.fillStyle = "rgba(40,78,108,.30)"; F.beginPath(); for (i = 0; i < bits.length; i++) { b = bits[i]; F.moveTo(b[0] + 9, b[1] + 8); F.arc(b[0] + 4, b[1] + 8, b[4] * 0.9, 0, 7); } F.fill(); F.fillStyle = "#fff"; F.beginPath(); bits = bits.filter(function (b) { b[6] += dt; var k = Math.exp(-2.6 * dt); b[2] *= k; b[3] = b[3] * k + 240 * dt; b[0] += b[2] * dt; b[1] += b[3] * dt; var z = b[4] * Math.min(1, (b[5] - b[6]) * 5); if (z <= 0) return false; F.moveTo(b[0] + z, b[1]); F.arc(b[0], b[1], z, 0, 7); return true; }); F.fill(); }
      if (sweep && sweep.at) scraper(sweep.at[0], sweep.at[1]);
      if (shards.length) shards = shards.filter(shard.bind(null, dt));
      if (pk) puckStep(dt);
      dead = bits.length || shards.length || pk || sweep ? 1 : 0; return dead > 0 || jobs.length > 0;
    }
    function scraper(x, p) {                                                              // a rink crew's push scraper, with the snow it is pushing
      var d = p.x1 > p.x0 ? 1 : -1, L = p.w * 0.98, g, i; F.save(); F.translate(x, p.y); F.scale(d, 1);
      F.fillStyle = "rgba(12,38,60,.26)"; F.fillRect(-250, 14, 250, 9); F.fillRect(-14, -L / 2 + 12, 26, L);
      g = F.createLinearGradient(0, -6, 0, 6); g.addColorStop(0, "#e7bd82"); g.addColorStop(0.45, "#b98247"); g.addColorStop(1, "#6d4420"); F.fillStyle = g; F.fillRect(-300, -6, 292, 12); F.fillStyle = "#3ddc97"; F.fillRect(-300, -7, 46, 14); F.fillStyle = "#14201c"; F.fillRect(-40, -11, 34, 22);
      F.strokeStyle = "#39434a"; F.lineWidth = 6; F.beginPath(); F.moveTo(-34, 0); F.lineTo(-8, -L * 0.28); F.moveTo(-34, 0); F.lineTo(-8, L * 0.28); F.stroke();
      g = F.createLinearGradient(-11, 0, 9, 0); g.addColorStop(0, "#59666f"); g.addColorStop(0.35, "#dfe7ec"); g.addColorStop(0.6, "#9fadb7"); g.addColorStop(1, "#eef4f7"); F.fillStyle = g; F.fillRect(-11, -L / 2, 20, L); F.fillStyle = "#2b3339"; F.fillRect(-11, -L / 2, 20, 4); F.fillRect(-11, L / 2 - 4, 20, 4);
      for (var k = 0; k < 3; k++) { F.fillStyle = ["rgba(108,140,168,.9)", "#d5e1ec", "#fcfdff"][k]; F.beginPath(); for (i = 0; i <= L / 7; i++) { var y = -L / 2 + i * 7, z = 5.5 + 4 * Math.sin(i * 2.7 + x * 0.045) + 3.4 * Math.sin(i * 1.13 + x * 0.019), bow = 9 * Math.cos(i * 7 / L * 3.1416 - 1.5708), q = Math.max(2.4, z - k * 1.2); F.moveTo(12 + bow + q, y); F.arc(12 + bow - k * 2.5, y + 4 - k * 3, q, 0, 7); if (i % 2) { F.moveTo(24 + bow, y); F.arc(20 + bow + z * 0.5, y + 5 - k * 3, Math.max(1.6, z * 0.5), 0, 7); } } F.fill(); } F.restore();
    }
    function puckStep(dt) {
      var p = pk, s = p.s; p.t += dt; p.r += dt * 16;
      if (!p.hit) { var k = Math.min(1, p.t / 0.26); p.x = p.x0 + (p.x1 - p.x0) * k; p.y = p.y0 + (p.y1 - p.y0) * k; for (var j = 0; j < 3; j++) bit(p.x, p.y, (Math.random() - 0.5) * 120, (Math.random() - 0.5) * 120, 1 + Math.random() * 2); if (k >= 1) { p.hit = true; p.t = 0; land(p); } }
      else if (p.through) { p.k = Math.max(0, 1 - p.t * 3); p.x += p.vx * dt * 0.3; p.y += p.vy * dt * 0.3; if (p.k <= 0) { pk = null; return; } }
      else { p.x += p.vx * dt; p.y += p.vy * dt; if (p.t > 0.9 || p.x < -90 || p.x > W + 90 || p.y < -90 || p.y > H + 90) { pk = null; return; } }
      F.save(); F.globalAlpha = p.through && p.hit ? p.k : 1; F.fillStyle = "rgba(6,26,42,.35)"; F.beginPath(); F.ellipse(p.x + 5, p.y + 9, s * 0.36, s * 0.34, 0, 0, 7); F.fill(); F.translate(p.x, p.y); F.rotate(p.r); var z = s * (p.through && p.hit ? 0.5 + p.k * 0.5 : 1); if (puckImg.width) F.drawImage(puckImg, -z / 2, -z / 2, z, z); F.restore();
    }
    function land(p) {
      var b = box(poolEl); snd("thunk"); chip(p.h); for (var i = 0; i < (p.through ? 60 : 26); i++) { var a = Math.random() * 6.28, v = 80 + Math.random() * (p.through ? 620 : 380); bit(p.x, p.y, Math.cos(a) * v, Math.sin(a) * v, 1 + Math.random() * 3.2, 0.4 + Math.random() * 0.6); }
      if (p.through) breakUp(p.x, p.y); else { var n = Math.hypot(p.x1 - p.x0, p.y1 - p.y0) || 1; p.vx = -(p.x1 - p.x0) / n * 380 + 260; p.vy = -Math.abs(p.y1 - p.y0) / n * 520 - 620; } p.ok(b);
    }
    function breakUp(cx, cy) {                                                            // plates of ice, rings and spokes round the hit
      var b = box(poolEl), r = rnd(77), n = 11, R3 = [0, 0.24, 0.56, 1.02], pts = R3.map(function (q, i) { var o = []; for (var j = 0; j < n; j++) { var a = (j + (r() - 0.5) * 0.6) / n * 6.283; o.push([clamp(cx + Math.cos(a) * q * b.w * 0.62, b.x, b.x + b.w), clamp(cy + Math.sin(a) * q * b.h * 0.86, b.y, b.y + b.h)]); } return o; });
      for (var i = 0; i < 3; i++) for (var j = 0; j < n; j++) { var P = [pts[i][j], pts[i][(j + 1) % n], pts[i + 1][(j + 1) % n], pts[i + 1][j]], x = 0, y = 0; P.forEach(function (q) { x += q[0] / 4; y += q[1] / 4; }); var dx = x - cx, dy = y - cy, l = Math.hypot(dx, dy) || 1, v = (340 + r() * 520) * (1.25 - i * 0.28); shards.push({ p: P.map(function (q) { return [q[0] - x, q[1] - y]; }), x: x, y: y, vx: dx / l * v, vy: dy / l * v, r: 0, w: (r() - 0.5) * 5, t: -i * 0.03, f: 0.35 + r() * 0.5, z: 1, vz: 0.5 + r() * 1.3 }); }
    }
    function shard(dt, s) {
      s.t += dt; if (s.t > 0) { var k = Math.exp(-1.5 * dt); s.vx *= k; s.vy *= k; s.x += s.vx * dt; s.y += s.vy * dt; s.r += s.w * dt; s.z += s.vz * dt; s.vz -= 2.6 * dt; } var a = clamp(1.25 - s.t * 1.05, 0, 1); if (a <= 0) return false;
      F.save(); F.translate(s.x, s.y); F.rotate(s.r); F.scale(s.z, s.z); F.globalAlpha = a; var path = function (o) { F.beginPath(); s.p.forEach(function (q, i) { F[i ? "lineTo" : "moveTo"](q[0] + o, q[1] + o); }); F.closePath(); };
      F.fillStyle = "rgba(4,22,36,.30)"; path(9); F.fill(); F.fillStyle = "rgba(" + Math.round(120 + s.f * 70) + "," + Math.round(172 + s.f * 50) + "," + Math.round(198 + s.f * 40) + ",.78)"; path(0); F.fill(); F.strokeStyle = "rgba(255,255,255,.95)"; F.lineWidth = 2.2; F.stroke(); F.strokeStyle = "rgba(255,255,255,.4)"; F.lineWidth = 1; F.beginPath(); F.moveTo(s.p[0][0], s.p[0][1]); F.lineTo(s.p[2][0], s.p[2][1]); F.stroke(); F.restore(); return true;
    }

    /* ---------- the hand on the snow: moving leaves a groove, dragging clears it ---------- */
    function point(e) {
      if (e.pointerType === "touch" || !moves() || soft) return; var s = stage.getBoundingClientRect(), p = [e.clientX - s.left, e.clientY - s.top]; S.qt = [clamp(p[0] / W * 2 - 1, -1, 1), clamp(p[1] / H * 2 - 1, -1, 1)];
      if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < 260) { m.lineCap = "round"; if (down) { mul("#0ff"); m.lineWidth = 58; } else { m.globalCompositeOperation = "darken"; m.strokeStyle = "rgb(122,255,255)"; m.lineWidth = 15; } m.beginPath(); m.moveTo(last[0], last[1]); m.lineTo(p[0], p[1]); m.stroke(); plain(); dirtyM = true; if (down) for (var i = 0; i < 4; i++) bit(p[0], p[1], (Math.random() - 0.5) * 400, (Math.random() - 0.7) * 300, 1 + Math.random() * 3); } last = p; kick();
    }
    stage.addEventListener("pointermove", point); stage.addEventListener("pointerleave", function () { last = null; S.qt = [0, 0]; kick(); });
    stage.addEventListener("pointerdown", function (e) { down = e.button === 0 && !e.target.closest("a, button, input"); }); window.addEventListener("pointerup", function () { down = false; });
    var ro = window.ResizeObserver ? new ResizeObserver(function () { if (!W) return; if (stage.clientWidth !== W) { settle(); relay(); } else if (size()) relay(); else if (dirtyM) kick(); }) : null; size(); if (ro) ro.observe(stage);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) { dirtyM = dirty = true; kick(); } });
    function settle() { kept.done = [].concat.apply([], kept.clear); if (sweep) sweep.ok(); jobs.forEach(function (j) { j.ok(); }); sweep = null; jobs = []; pk = null; shards = []; kept.gouge.forEach(function (e) { e.__cut = 1; }); }

    return {
      ready: when,
      clear: function (els, o) { if (kept.clear.indexOf(els) < 0) kept.clear.push(els); var set = [].concat(els); kept.done = kept.done.filter(function (e) { return set.indexOf(e) < 0; }); return new Promise(function (ok) { var l = passes(rect(els)); if (!l.length) return ok(); if ((o && o.now) || !moves() || soft) { kept.done = kept.done.concat(els); l.forEach(function (p) { scrape(p.x0, p.x1, p.y, p.w, p.d, 1); ragged(p.x0, p.y, p.w); ragged(p.x1, p.y, p.w); }); if (moves()) kick(); else draw(); return ok(); } jobs.push({ list: l, ok: ok, els: els, pace: o && o.pace }); kick(); }); },
      // loose snow drifts back over this box (what is under it is about to be cleared for real)
      bury: function (el) { if (!moves() || soft) return; kept.done = kept.done.filter(function (e) { return e !== el; }); var b = box(el), i, r = rnd(Math.round(b.x + b.y)); add("rgba(184,0,0,1)"); m.beginPath(); for (i = 0; i < b.w * b.h / 160; i++) { var z = 9 + r() * 13, x = b.x + r() * b.w, y = b.y + r() * b.h; m.moveTo(x + z, y); m.arc(x, y, z, 0, 7); } m.fill(); plain(); dirtyM = true; kick(); },
      gouge: function (el, o) { kept.gouge.push(el); if ((o && o.now) || !moves() || soft) { el.__cut = 1; slash(box(el), 1); draw(); if (moves()) kick(); } else { el.__cut = 0; snd("scrape"); kick(); } },
      pool: function (el) { poolEl = el; dirty = true; kick(); },
      chipNow: function (seed) { var h = { seed: seed, u: 0.32 + 0.33 * (seed % 2), v: 0.42 + 0.2 * (seed % 3 === 0), size: 0.8 }; kept.hits.push(h); chip(h); kick(); },
      puck: function (from, o) {
        o = o || {}; var h = { seed: o.seed || 1, u: o.through ? 0.5 : 0.32 + 0.33 * ((o.seed || 1) % 2), v: o.through ? 0.5 : 0.42 + 0.2 * ((o.seed || 1) % 3 === 0), size: o.through ? 1.5 : 0.8 }; kept.hits.push(h);
        if (!moves() || soft) { chip(h); draw(); return Promise.resolve(); }
        return new Promise(function (ok) { var a = box(from), b = box(poolEl); if (pk && !pk.hit) pk.ok(); pk = { x0: a.x + a.w / 2, y0: a.y + a.h / 2, x1: b.x + b.w * h.u, y1: b.y + b.h * h.v, x: 0, y: 0, s: W < 620 ? 46 : 62, t: 0, r: 0, k: 1, h: h, through: o.through, ok: ok }; pk.x = pk.x0; pk.y = pk.y0; snd("click"); kick(); setTimeout(ok, 700); });
      },
      open: function (o) { S.glowTo = o && o.soft ? 0.55 : 1; S.ghostTo = 0; if ((o && o.now) || !moves()) { S.glow = S.glowTo; S.ghost = 0; } if (!o || !o.keep) kept.hits = []; dirty = true; if (moves()) kick(); else draw(); },
      wipeCracks: function () { m.globalCompositeOperation = "multiply"; m.fillStyle = "#ff0"; m.fillRect(0, 0, W, H); plain(); kept.hits = []; dirtyM = true; kick(); },
      blow: function (o) {
        if (S.blown) return; S.blown = true; S.park = null; var b = poolEl ? box(poolEl) : { x: W / 2, y: H / 2, w: 0, h: 0 }; if ((o && o.now) || !moves() || soft) { mul("#0ff"); m.fillRect(0, 0, W, H); plain(); dirtyM = true; draw(); if (moves()) kick(); return; }
        S.blowTo = Math.hypot(W, H) + 160; S.blow = [b.x + b.w / 2, b.y + b.h / 2, 0]; for (var i = 0; i < 190; i++) { var a = Math.random() * 6.283, d = 120 + Math.random() * 420; bit(S.blow[0] + Math.cos(a) * d, S.blow[1] + Math.sin(a) * d, Math.cos(a) * (500 + Math.random() * 900), Math.sin(a) * (500 + Math.random() * 900), 1.4 + Math.random() * 4, 0.6 + Math.random() * 0.7); } snd("swish"); kick();
      },
      // nobody is pushing: the scraper lies where it was dropped (u, v: share of the sheet), or it is picked up again
      park: function (u, v, a) { S.park = u == null ? null : [u, v, a == null ? -0.42 : a]; F.setTransform(fk, 0, 0, fk, 0, 0); F.clearRect(0, 0, W, H); overlay(0); kick(); },
      // the last act draws once, too faint to see, so the graphics chip has built it before it is needed
      warm: function () { if (!moves() || soft || shards.length || pk || !poolEl) return; F.setTransform(fk, 0, 0, fk, 0, 0); var b = box(poolEl); chip({ seed: 3, u: 0.5, v: 0.5, size: 1.5 }, true); slash({ x: b.x, y: b.y, w: 200, h: 36 }, 1, true); breakUp(b.x + b.w / 2, b.y + b.h / 2); shards.forEach(function (s) { s.t = 1.175; shard(0, s); }); shards = []; F.globalAlpha = 0.02; if (puckImg.width) F.drawImage(puckImg, b.x, b.y, 40, 40); F.globalAlpha = 1; dead = 1; kick(); },
      forget: function (els) { settle(); kept.clear = kept.clear.filter(function (e) { return e !== els; }); kept.done = kept.done.filter(function (e) { return e !== els; }); },
      // the pool moved (a new row above it): the cracks go with it
      refit: function () { if (!sweep && !jobs.length && !shards.length) relay(); },   // the words moved without the sheet changing size (fonts arrived)
      recrack: function () { m.globalCompositeOperation = "multiply"; m.fillStyle = "#ff0"; m.fillRect(0, 0, W, H); plain(); kept.hits.forEach(function (h) { chip(h); }); dirtyM = true; },
      relay: relay, grow: function () { size(); kick(); }, settle: settle, get flat() { return soft; },
      destroy: function () { gone = true; if (run) run.stop(); if (ro) ro.disconnect(); [ice, snow, fly].forEach(function (c) { c.remove(); }); }
    };
  }
  window.EBKIce = { mount: mount };
})();
