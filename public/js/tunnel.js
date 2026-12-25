/* ============================================================
   EBK · the players' tunnel of Head-to-Head, drawn live. The same place as on the homepage (js/home-places.js),
   but here somebody really comes out of it. window.EBKTunnel:
     var t = EBKTunnel.mount(box);        box.tn-live once the canvas is up; box.tn-still = the painted still (no WebGL)
     t.lamps("on"|"off"|"one", { bang })  the eight ceiling lamps, one after another; "one" = only the one over you
     t.walk(z, ms)                        where you stand, 0..26
     t.light(k, ms)                       the daylight at the far end, 0..1.4
     t.man(z, ms)                         the other player walks to z (34 = not there); t.man(null) = gone at once
     t.ready(fn)  t.destroy()
   Draws only while something changes. With motion off every call is one finished picture.
   ============================================================ */
(function () {
  "use strict";
  var FS = "#version 300 es\nprecision highp float;uniform vec2 R,look;uniform float z,out_,t,tall,mz,mp;uniform float lp[8];out vec4 o;\n" +
    "float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}\n" +
    "const float W=1.95,H=2.9,Z=34.;float cap(vec2 p,vec2 a,vec2 b,float r,float s){vec2 d=b-a;float k=clamp(dot(p-a,d)/dot(d,d),0.,1.);return length(p-a-d*k)-mix(r,s,k);}float un(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}\n" +
    // seen from the front: the stride shows as one knee, then the other, coming up, the hips and shoulders answering
    "float man(vec2 p){float s=sin(mp),b=.022*abs(cos(mp));p.y-=b;p.x-=.018*s;float d=length((p-vec2(0,1.665))*vec2(1.14,.92))-.114;d=un(d,cap(p,vec2(0,1.42),vec2(0,1.54),.074,.064),.04);d=un(d,cap(vec2(abs(p.x),p.y),vec2(.03,1.50),vec2(.17,1.405),.055,.075),.03);\n" +
    " vec2 sh=vec2(.190,1.375);d=un(d,cap(p,vec2(-sh.x,sh.y+.012*s),vec2(sh.x,sh.y-.012*s),.082,.082),.05);d=un(d,cap(p,vec2(0,1.32),vec2(0,.98),.196,.158),.06);d=un(d,cap(p,vec2(-.060,.92),vec2(.060,.92),.135,.135),.05);\n" +
    " {float k=p.x<0.?-1.:1.,u=max(0.,k*s),v=max(0.,-k*s);vec2 el=k<0.?vec2(-.285-.02*v,1.10+.03*v):vec2(.395,1.10),ha=k<0.?vec2(-.272+.05*v,.84+.13*v):vec2(.375,.90);d=un(d,cap(p,vec2(k*.232,1.365),el,.070,.054),.02);d=min(d,cap(p,el,ha,.052,.044));if(k>0.)d=min(d,length(p-vec2(.300,.985))-.122);\n" +
    "  vec2 kn=vec2(k*(.105+.008*u),.50+.055*u),ft=vec2(k*(.115-.012*u),.075+.17*u);d=un(d,cap(p,vec2(k*.088,.90),kn+vec2(k*.004,.075),.112,.108),.02);d=un(d,cap(p,kn+vec2(0,.05),ft+vec2(0,.24),.064,.066),.01);d=un(d,cap(p,ft+vec2(0,.24),ft,.066,.044),.02);d=min(d,cap(p,ft,ft+vec2(k*.035,-.030),.055,.050));}return d;}\n" +
    "vec3 sh(vec3 p,vec3 n,out float gl){vec3 a;gl=0.;if(abs(n.x)>.5){vec2 b=p.zy/vec2(.8,.29);float r=floor(b.y);b.x+=mod(r,2.)*.5;vec2 f=.5-abs(fract(b)-.5);f*=vec2(.8,.29);float j=1.-smoothstep(.004,.014+.004*abs(p.z-z)*.25,min(f.x,f.y));j*=smoothstep(22.,4.,abs(p.z-z));vec2 id=floor(b);float g=smoothstep(-.01,.01,p.y-1.02);a=mix(vec3(.020,.105,.070),vec3(.66,.61,.51),g)*(.86+.2*h1(id))*(.86+.2*vn(p.zy*3.));a=mix(a,vec3(.05,.55,.31),smoothstep(.035,.028,abs(p.y-1.07)));a*=1.-.4*j;gl=.030*(1.-g)+.004;\n" +
    " float sc=smoothstep(.72,.8,vn(p.zy*vec2(1.6,9.)))*smoothstep(1.1,.5,p.y);a=mix(a,vec3(.30,.28,.24),sc*.35);}\n" +
    " else if(n.y>.5){a=vec3(.030,.033,.034)*(.8+.5*vn(p.xz*2.));vec2 s=fract(p.xz*9.)-.5;a*=1.+.5*(smoothstep(.34,.28,length(s))-.4)*smoothstep(9.,2.,abs(p.z-z));gl=.35;}\n" +
    " else {a=vec3(.13,.125,.115)*(.8+.3*vn(p.xz*vec2(2.,.7)));a*=.5+.5*smoothstep(.02,.05,abs(abs(p.x)-1.2));}\n" +
    " vec3 l=vec3(0);for(int i=0;i<8;i++){float k=lp[i];if(k<=0.)continue;float fi=float(i);vec3 q=vec3(clamp(p.x,-.18,.18),H-.06,clamp(p.z,3.6*fi+1.6,3.6*fi+2.8));vec3 d=q-p;float r=dot(d,d);d/=sqrt(r);l+=vec3(1.,.86,.66)*k*2.9*(max(dot(n,d),0.)+.06)*clamp(d.y*1.2+.25,0.,1.)/(.35+r);}\n" +
    " vec3 e=vec3(0,1.4,Z)-p;float r=length(e);e/=r;l+=vec3(.80,.90,1.)*out_*30.*(max(dot(n,e),0.)*.9+.10)/(8.+r*r);if(n.y>.5&&mz<33.){vec2 s=(p.xz-vec2(0.,mz-.05))*vec2(1.9,.8);l*=1.-.75*exp(-dot(s,s)*3.);}return a*(l+.004);}\n" +
    "float sf=0.;vec3 hit(vec3 ro,vec3 rd,out vec3 p,out vec3 n,out float gl){vec3 s=sign(rd);float tx=(s.x*W-ro.x)/rd.x,ty=((rd.y>0.?H:0.)-ro.y)/rd.y,tz=(Z-ro.z)/rd.z;float k=min(tx,min(ty,tz));p=ro+rd*k;vec3 c;gl=0.;if(k==tz){n=vec3(0,0,-1);c=mix(vec3(.02,.03,.04),vec3(1.05,1.12,1.18)*2.6,min(out_,1.)); }\n" +
    " else{n=k==tx?vec3(-s.x,0,0):vec3(0,-s.y,0);c=sh(p,n,gl);if(n.y<-.5&&sf>0.){float ii=floor((p.z-.4)/3.6),dz=abs(p.z-.4-3.6*ii-1.8);if(ii>=0.&&ii<8.)c=mix(c,vec3(1.,.90,.74)*2.6*lp[int(ii)],smoothstep(.36,.05,abs(p.x))*smoothstep(1.25,.15,dz));}else if(n.y<-.5){float zz=mod(p.z-1.6,3.6),ii=floor((p.z-1.6)/3.6);if(abs(p.x)<.2&&zz<1.2&&ii>=0.&&ii<8.)c=vec3(1.,.90,.74)*3.2*lp[int(ii)]+.03;}}\n" +
    " float tf=(mz-ro.z)/rd.z;if(mz<33.&&tf>0.&&tf<k){vec2 q=(ro+rd*tf).xy;float d=man(q);float px=tf*.0016;float in_=smoothstep(px,-px,d);\n" +
    // the lamp over the player's head catches hair, shoulders and forearms; the light behind draws the edge
    "  vec2 e=vec2(.012,0);vec2 g=vec2(man(q+e.xy),man(q+e.yx));g=(g-d)/e.x;float up=max(g.y,0.)*smoothstep(-.10,-.0,d);vec3 l=vec3(0);for(int i=0;i<8;i++){float z0=3.6*float(i)+2.2,dz=z0-mz;l+=vec3(1.,.84,.62)*lp[i]*(dz<.6?1.:.35)/(1.+dz*dz*.55);}\n" +
    "  vec3 body=vec3(.010,.014,.014)+l*(.045*smoothstep(.75,1.75,q.y)+.62*up)*.42+vec3(.55,.66,.75)*out_*smoothstep(-.035,.0,d)*.55;float nm=smoothstep(.30,.26,abs(q.x))*smoothstep(1.50,1.46,q.y)*smoothstep(.98,1.0,q.y);body+=l*vec3(.012,.060,.036)*nm*1.4;c=mix(c,body,in_);if(in_>.5){gl=0.;}}return c;}\n" +
    "void main(){vec2 uv=(gl_FragCoord.xy*2.-R)/R.y;float f=mix(.62,.80,tall);vec3 ro=vec3(.05*sin(z*1.7)+look.x*.22,1.62+.028*abs(sin(z*2.2))-look.y*.06,z),rd=normalize(vec3(uv*f+vec2(-look.x*.022,mix(-.055,-.16,tall)),1.));vec3 p,n;float g;vec3 c=hit(ro,rd,p,n,g);\n" +
    " if(g>.003){vec3 nn=n;float w=1.,sp=0.;if(n.y>.5){float pd=smoothstep(.38,.74,vn(p.xz*vec2(1.3,.8)+3.)*.8+.2*vn(p.xz*vec2(5.,3.)));float a=vn(p.xz*vec2(9.,5.))-.5,b=vn(p.xz*vec2(31.,17.)+9.)-.5;float m=mix(1.,.12,pd);nn=normalize(n+vec3((a+b*.4)*.020,0,(a+b*.5)*.045)*m);sp=.030*m;w=mix(.55,1.25,pd);}vec3 r=reflect(rd,nn);vec3 p2,n2;float g2;float fr=g*w*(.25+.75*pow(1.-max(dot(-rd,n),0.),3.));sf=1.;vec3 rc=vec3(0);float N=sp>.004?3.:1.;for(float i=0.;i<N;i++){float q=N>1.?i-1.:0.;rc+=hit(p+n*.01,normalize(r+vec3(sp*.25*q,sp*q,0)),p2,n2,g2);}c+=rc/N*fr;}\n" +
    " vec2 e=rd.xy/rd.z-vec2(-ro.x/(Z-ro.z),(1.3-ro.y)/(Z-ro.z));float q=length(e*vec2(1.,.8));float bl=1.;if(mz<33.){vec2 m=(ro+rd*((mz-ro.z)/rd.z)).xy;bl=.35+.65*smoothstep(-.02,.10,man(m));}c+=vec3(.75,.86,1.)*out_*(.030/(q*q*3.+.05)*.30+.05*exp(-q*2.))*bl;c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));c+=(h1(gl_FragCoord.xy+t)-.5)*.012;o=vec4(c,1);}";
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function moves() { return !!(window.EBKMotion && EBKMotion.on); }
  function snd(n) { if (window.EBKS) EBKS.play(n); }

  function mount(box) {
    var cv = document.createElement("canvas"), gl = null, U = {}, pr = null, kh = null, ok = false, dead = false, run = null, wait = [], scale = 0.8, slow = 0, tm = 0, born = performance.now();
    cv.className = "tn-cv"; cv.setAttribute("aria-hidden", "true"); box.appendChild(cv);
    var S = { z: 0.7, out: 0.35, mz: 34, mp: 0, lx: 0, ly: 0 }, to = {}, look = [0, 0], L = []; for (var i = 0; i < 8; i++) L.push({ want: 0, at: 0, v: 0, bang: false });
    gl = cv.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
    if (!gl) { still(); } else {
      pr = gl.createProgram(); kh = gl.getExtension("KHR_parallel_shader_compile");
      [[gl.VERTEX_SHADER, "#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}"], [gl.FRAGMENT_SHADER, FS]].forEach(function (s) { var h = gl.createShader(s[0]); gl.shaderSource(h, s[1]); gl.compileShader(h); gl.attachShader(pr, h); if (window.EBK_GLDEBUG && !gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.error("tunnel " + gl.getShaderInfoLog(h)); });
      gl.linkProgram(pr); setTimeout(function () { if (!ok && !dead) box.classList.add("tn-still"); }, 130); poll(); // a cold shader can take seconds to build: show the photo meanwhile
    }
    function still() { box.classList.add("tn-still"); cv.style.display = "none"; setTimeout(function () { while (wait.length) wait.shift()(); }, 0); }
    function poll() {
      if (dead) return; if (kh && !gl.getProgramParameter(pr, kh.COMPLETION_STATUS_KHR)) return setTimeout(poll, 16); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { gl = null; return still(); }
      gl.useProgram(pr); ["R", "z", "out_", "t", "tall", "mz", "mp", "look", "lp"].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); }); gl.bindVertexArray(gl.createVertexArray()); ok = true;
      if (performance.now() - born > 900) L.forEach(function (l) { l.v = l.want; l.at = 0; }); // the photo has been up a while: carry on from it, lit
      draw(); box.classList.remove("tn-still"); box.classList.add("tn-live"); while (wait.length) wait.shift()(); kick();
    }
    function draw() {
      if (!ok || dead) return; var bw = box.clientWidth, bh = box.clientHeight; if (!bw || !bh) return; var k = Math.min(1, 1400 / bw) * scale * (bw < 760 ? 1.3 : 1), w = Math.round(bw * k), h = Math.round(bh * k); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      gl.viewport(0, 0, w, h); gl.uniform2f(U.R, w, h); gl.uniform1f(U.z, S.z); gl.uniform1f(U.out_, S.out); gl.uniform1f(U.t, tm); gl.uniform1f(U.tall, w < h ? 1 : 0); gl.uniform1f(U.mz, S.mz); gl.uniform1f(U.mp, S.mp); gl.uniform2f(U.look, S.lx, S.ly); gl.uniform1fv(U.lp, L.map(function (l) { return l.v; })); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function lampV(l, a) { return l.want ? a < 0.07 ? 1.3 : a < 0.14 ? 0.25 : a < 0.2 ? 1.1 : a < 0.25 ? 0.5 : 1 : a < 0.05 ? 0.5 : a < 0.09 ? 0.1 : a < 0.12 ? 0.4 : 0; }
    function step(dt) {
      if (dead) return; var real = dt; dt = Math.min(dt, 0.05); tm += dt; var busy = false;
      L.forEach(function (l) { if (l.v === l.want && !l.at) return; if (!l.at) { l.v = l.want; return; } var a = tm - l.at; if (a < 0) { busy = true; return; } if (l.bang) { l.bang = false; snd("thunk"); } l.v = lampV(l, a); if (a > 0.3) { l.at = 0; l.v = l.want; } busy = true; });
      for (var k in to) { var q = to[k]; q.t += dt; var u = clamp(q.t / q.d, 0, 1), was = S[k]; S[k] = q.a + (q.b - q.a) * (q.e ? u * u * (3 - 2 * u) : u); if (k === "mz") S.mp += Math.abs(S.mz - was) * 4.1; if (u >= 1) delete to[k]; busy = true; }
      var ex = look[0] - S.lx, ey = look[1] - S.ly; if (Math.abs(ex) + Math.abs(ey) > 0.004) { S.lx += ex * Math.min(1, dt * 4); S.ly += ey * Math.min(1, dt * 4); busy = true; }
      if (busy && real > 0.026) { if (++slow > 24 && scale > 0.5) { scale -= 0.1; slow = 0; } } else slow = Math.max(0, slow - 1);
      draw(); if (!busy && run) { run.stop(); run = null; }
    }
    function kick() { if (dead) return; if (!moves()) { L.forEach(function (l) { l.v = l.want; l.at = 0; }); for (var k in to) { S[k] = to[k].b; delete to[k]; } draw(); return; } if (run || !ok) return; if (EBKMotion.loop) run = EBKMotion.loop(step); else setTimeout(kick, 40); }
    function tween(k, b, ms, e) { if (!ms || !moves()) { delete to[k]; S[k] = b; } else to[k] = { a: S[k], b: b, d: ms / 1000, t: 0, e: e }; kick(); }
    function point(e) { if (e.pointerType === "touch") return; look = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; kick(); }
    addEventListener("pointermove", point, { passive: true });
    var ro = window.ResizeObserver ? new ResizeObserver(function () { draw(); }) : null; if (ro) ro.observe(box);
    return {
      ready: function (fn) { if (ok || !gl) fn(); else wait.push(fn); },
      lamps: function (how, o) {
        o = o || {}; var n = 0, near = clamp(Math.round((S.z - 0.6) / 3.6), 0, 7), gap = o.gap || 0.13;
        L.forEach(function (l, i) { var w = how === "on" ? 1 : how === "one" ? (i === near ? 1 : 0) : 0; if (l.want === w && !l.at) return; l.want = w; if (!moves() || o.now) { l.v = w; l.at = 0; return; } var order = how === "on" ? i : 7 - i; l.at = tm + 0.001 + order * gap; l.bang = !!o.bang && n++ < 6; }); kick();
      },
      walk: function (z, ms) { tween("z", z, ms, true); }, light: function (k, ms) { tween("out", k, ms, true); },
      man: function (z, ms, from) { if (z == null) { delete to.mz; S.mz = 34; } else { if (from != null) S.mz = from; tween("mz", z, ms, false); } kick(); },
      get still() { return !ok; },
      destroy: function () { dead = true; if (run) run.stop(); if (ro) ro.disconnect(); removeEventListener("pointermove", point); if (gl) { var x = gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); } cv.remove(); box.classList.remove("tn-live", "tn-still"); },
    };
  }
  window.EBKTunnel = { mount: mount };
})();
