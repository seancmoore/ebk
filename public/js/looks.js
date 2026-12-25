/* ============================================================
   EBK · looks: three type + button systems for the home (/css/looks.css).
   ?look=a|b|c picks one and keeps it for the session; ?look=off clears it.
   Sets <html data-look="a">. Load it in <head> after ebk-loader.js, before
   home-run.js. No choice = look a; ?look=off = no look at all.

     a  Floor crew   flat-brush block, painted straight on the wood
     b  Twill        full block, vertical arch, two layers and a stitch
     c  Printed      mixed-case poster roman, one ink

   For the floor renderer (all optional, see EBKLooks.look):
     EBKLooks.paint(c, "wide"|"prove"|"it", x0, y0, x1, y1)   the lettering into a box
     EBKLooks.stop(c, x, y, r)                                 the green full stop
     EBKLooks.floor  { name, num, caps }                       canvas font stacks for names and stats
     EBKLooks.floor.numCoat, .numFill                          outline layers for the big stats on bare wood
     EBKLooks.word(s)                                          caps or not, the look decides
     EBKLooks.ready                                            promise: the faces are in, paint again
     EBKLooks.data[look][part] = { w, h, d: [svg path, ...] }  raw paths
   ============================================================ */
(function () {
  "use strict";
  var DATA = {"a":{"wide":{"w":3518,"h":738,"d":["M0 14L282 14C410 14 478 90 478 228C478 380 392 470 250 470L194.2 470C195.6 568.7 198.8 658.5 204 714L0 714C14 564 14 164 0 14ZM244 138L186 138L186 344L232 344C278 344 298 302 298 230C298 170 282 138 244 138Z","M812 14C934 14 998 80 998 202C998 282 966.3 341.6 911.8 376.4C953.4 489.6 1008.8 580.7 1102 602C1226 624 1348 620 1456 576L1508 648C1382 722 1204 744 1056 716C913.7 687.1 806.5 571.4 739.8 406L729.6 406C730.3 528.9 733.7 646.6 740 714L536 714C550 564 550 164 536 14L812 14ZM776 132L722 132L722 296L766 296C808 296 826 264 826 208C826 158 812 132 776 132Z","M1522 270C1522 446 1434 544 1282 544C1128 544 1052 446 1052 276C1052 106 1134 0 1284 0C1444 0 1522 100 1522 270ZM1352 270C1356 180 1342 126 1292 126C1244 126 1226 180 1224 278C1222 370 1234 422 1282 422C1330 422 1348 366 1352 270Z","M1568 14L1774 14C1790 174 1812 344 1840 494C1864 344 1882 184 1894 14L2062 14C2034 264 1982 514 1910 738L1770 738C1684 514 1612 264 1568 14Z","M2542 14L2520 148L2314.7 148C2313.3 190.7 2312.4 237.8 2311.9 286.5L2480 282L2464 412L2311.6 412C2312 468.6 2312.9 524 2314.5 573.7L2538 570L2570 714L2118 714C2132 564 2132 164 2118 14L2542 14Z","M2686 14L2890 14C2876 164 2876 564 2890 714L2686 714C2700 564 2700 164 2686 14Z","M3518 14L3498 196C3476 160 3438 148 3388 148L3295.6 149.3C3289.7 333.1 3292.2 598.1 3303 714L3097 714C3107.8 598.7 3110.2 335.8 3104.5 152.1L2976 154L2958 10L3518 14Z"]},"prove":{"w":2570,"h":738,"d":["M0 14L282 14C410 14 478 90 478 228C478 380 392 470 250 470L194.2 470C195.6 568.7 198.8 658.5 204 714L0 714C14 564 14 164 0 14ZM244 138L186 138L186 344L232 344C278 344 298 302 298 230C298 170 282 138 244 138Z","M812 14C934 14 998 80 998 202C998 282 966.3 341.6 911.8 376.4C953.4 489.6 1008.8 580.7 1102 602C1226 624 1348 620 1456 576L1508 648C1382 722 1204 744 1056 716C913.7 687.1 806.5 571.4 739.8 406L729.6 406C730.3 528.9 733.7 646.6 740 714L536 714C550 564 550 164 536 14L812 14ZM776 132L722 132L722 296L766 296C808 296 826 264 826 208C826 158 812 132 776 132Z","M1522 270C1522 446 1434 544 1282 544C1128 544 1052 446 1052 276C1052 106 1134 0 1284 0C1444 0 1522 100 1522 270ZM1352 270C1356 180 1342 126 1292 126C1244 126 1226 180 1224 278C1222 370 1234 422 1282 422C1330 422 1348 366 1352 270Z","M1568 14L1774 14C1790 174 1812 344 1840 494C1864 344 1882 184 1894 14L2062 14C2034 264 1982 514 1910 738L1770 738C1684 514 1612 264 1568 14Z","M2542 14L2520 148L2314.7 148C2313.3 190.7 2312.4 237.8 2311.9 286.5L2480 282L2464 412L2311.6 412C2312 468.6 2312.9 524 2314.5 573.7L2538 570L2570 714L2118 714C2132 564 2132 164 2118 14L2542 14Z"]},"it":{"w":832,"h":704,"d":["M0 4L204 4C190 154 190 554 204 704L0 704C14 554 14 154 0 4Z","M832 4L812 186C790 150 752 138 702 138L609.6 139.3C603.7 323.1 606.2 588.1 617 704L411 704C421.8 588.7 424.3 325.8 418.5 142.1L290 144L272 0L832 4Z"]},"stop":"M-6 -102C62 -106 104 -56 102 2C100 62 56 104 -4 102C-64 100 -104 58 -102 -4C-100 -64 -62 -98 -6 -102Z"},"b":{"wide":{"w":3538,"h":760,"d":["M412 35.3Q449 69.2 486 102.2L486 362.9Q449 403.1 412 444.6Q324 456 236 468.8L236 603.8Q270 597.9 304 592.2L304 697.2Q152 725.6 0 760L0 648Q29 642.2 58 636.5L58 166.7Q29 169.3 0 172L0 60Q206 46 412 35.3ZM288 147.4Q262 149.4 236 151.5L236 362.4Q262 359.2 288 356.1Q299 343.5 310 331L310 168.1Q299 157.8 288 147.4Z","M920 13.8Q957 45.6 994 76.9L994 296.6Q965 325.2 936 354.4Q965 380.1 994 405.6L994 504.5Q1017 502.5 1040 500.6L1040 594Q960 601.4 880 610.5Q858 592.6 836 574.6L836 432.5Q818 417.1 800 401.6Q772 404.2 744 406.9L744 530Q760 528.2 776 526.4L776 623Q642 640 508 661.6L508 560.6Q537 556.5 566 552.5L566 127.7Q537 129.5 508 131.5L508 30.5Q714 20.5 920 13.8ZM796 114.5Q770 115.9 744 117.3L744 309.8Q770 307.6 796 305.6Q807 294.4 818 283.3L818 134Q807 124.3 796 114.5Z","M1452 1.9Q1504 45.6 1556 89.2L1556 474.6Q1504 520 1452 566.4Q1313 572.1 1174 582.6Q1122 541.4 1070 499.8L1070 100.8Q1122 53.2 1174 6.8Q1313 3.6 1452 1.9ZM1350 99.1Q1313 99.9 1276 100.9Q1261 115.2 1246 129.5L1246 453.2Q1261 466.3 1276 479.3Q1313 477.2 1350 475.5Q1365 461 1380 446.6L1380 126Q1365 112.5 1350 99.1Z","M1558 0.9Q1679 -0.1 1800 0L1800 89.6Q1785 89.6 1770 89.6Q1802 220.8 1834 352.2Q1866 221.2 1898 90Q1883 89.9 1868 89.9L1868 0.2Q1986 0.6 2104 2.2L2104 92.6Q2080 92.1 2056 91.8Q1993 327.4 1930 561.7Q1832 559.6 1734 560.1Q1670 325.3 1606 90.3Q1582 90.5 1558 90.8L1558 0.9Z","M2120 2.4Q2343 5.4 2566 12.2L2566 192.1Q2511 189.2 2456 186.7L2456 102Q2406 100.2 2356 98.7L2356 246.6Q2374 247.4 2392 248.3L2392 210.3Q2436 212.3 2480 214.4L2480 387.6Q2436 384.5 2392 381.9L2392 342.3Q2374 341.3 2356 340.3L2356 490Q2410 493.6 2464 497.8L2464 409.7Q2520 413.6 2576 418.1L2576 601.6Q2348 578.1 2120 567.9L2120 477.4Q2149 478.5 2178 479.9L2178 94Q2149 93.4 2120 92.8L2120 2.4Z","M2694 16.4Q2842 21.7 2990 28.6L2990 128.9Q2960.5 127 2931 125.2L2931 547Q2960.5 550.9 2990 555L2990 655.3Q2842 632.2 2694 614.7L2694 519Q2723.5 522.1 2753 525.4L2753 115.1Q2723.5 113.6 2694 112.1L2694 16.4Z","M3026 30.3Q3282 42.6 3538 60L3538 296Q3483 289.3 3428 283.1L3428 162.1Q3399.5 159.6 3371 157.2L3371 616.1Q3407.5 622.7 3444 629.6L3444 739.3Q3282 704.6 3120 676.7L3120 574Q3156.5 579.6 3193 585.5L3193 143Q3164.5 140.9 3136 138.8L3136 252.8Q3081 247.7 3026 242.9L3026 30.3Z"]},"prove":{"w":2576,"h":850,"d":["M412 69.4Q449 101.3 486 133.4L486 411.4Q449 456.1 412 501.7Q324 518 236 537.6L236 676.9Q270 669 304 661.6L304 770.9Q152 805.2 0 850L0 738Q29 729.7 58 721.8L58 248.2Q29 255 0 262L0 150Q206 102 412 69.4ZM288 199.9Q262 204.8 236 209.9L236 427.7Q262 422.1 288 416.8Q299 402.9 310 389L310 219.2Q299 209.5 288 199.9Z","M920 12.2Q957 46.7 994 81.6L994 329.4Q965 361.4 936 393.8Q965 423 994 452.4L994 564Q1017 562.5 1040 561.2L1040 667Q960 671.6 880 679.1Q858 658.4 836 637.8L836 480.1Q818 462.9 800 445.7Q772 448.6 744 451.8L744 587.2Q760 585.2 776 583.4L776 690Q642 705.7 508 729.7L508 621.7Q537 616.7 566 612.1L566 154.7Q537 158.7 508 163L508 55Q714 26 920 12.2ZM796 128.4Q770 130.8 744 133.5L744 345.1Q770 342.2 796 339.6Q807 327.1 818 314.6L818 149.2Q807 138.8 796 128.4Z","M1452 2.4Q1504 55.9 1556 110.5L1556 564.2Q1504 613.1 1452 663.1Q1313 657.9 1174 661.5Q1122 611 1070 561.5L1070 108.2Q1122 54.1 1174 1.2Q1313 -1.7 1452 2.4ZM1350 111.6Q1313 111.2 1276 111.3Q1261 127.3 1246 143.5L1246 516.9Q1261 532.8 1276 548.8Q1313 548.7 1350 549.2Q1365 533.3 1380 517.6L1380 144.1Q1365 127.8 1350 111.6Z","M1558 6.6Q1679 12.5 1800 23.7L1800 130.3Q1785 128.9 1770 127.5Q1802 286.3 1834 446.3Q1866 293.7 1898 140.7Q1883 139 1868 137.3L1868 30.4Q1986 42.8 2104 60.2L2104 168.4Q2080 164.7 2056 161.2Q1993 435.2 1930 707.2Q1832 692.8 1734 682.8Q1670 397.1 1606 115.1Q1582 113.7 1558 112.5L1558 6.6Z","M2120 62.6Q2343 96.1 2566 147.7L2566 361.5Q2511 347.7 2456 335.2L2456 234.2Q2406 223.2 2356 213.1L2356 389.9Q2374 393.8 2392 397.8L2392 352.5Q2436 362.1 2480 372.5L2480 578.7Q2436 567.6 2392 557.3L2392 510Q2374 505.9 2356 501.9L2356 680.6Q2410 693.4 2464 707.5L2464 602.5Q2520 616.6 2576 632L2576 850Q2348 782.7 2120 739.3L2120 631Q2149 636.4 2178 642.1L2178 180.3Q2149 175.4 2120 170.9L2120 62.6Z"]},"it":{"w":844,"h":746,"d":["M0 46Q148 13.7 296 4.1L296 122.8Q266.5 124.4 237 126.8L237 628.1Q266.5 627.6 296 627.3L296 746Q148 746 0 746L0 634Q29.5 633 59 632.1L59 148Q29.5 152.6 0 158L0 46Z","M332 2.1Q588 -9.8 844 46L844 282Q789 274.1 734 268.2L734 140.5Q705.5 136.6 677 133.5L677 629.3Q713.5 630.1 750 631.1L750 746Q588 746 426 746L426 626.6Q462.5 626.7 499 626.9L499 120.6Q470.5 119.7 442 119.4L442 251.6Q387 251.2 332 252.9L332 2.1Z"]},"stop":"M-58 -100L58 -100L100 -58L100 58L58 100L-58 100L-100 58L-100 -58L-58 -100Z"},"c":{"wide":{"w":3136,"h":740,"d":["M308 26C458 26 540 106 540 240C540 388 442 478 304 478C294 478 284.5 477.5 276 476.5L276 382L286 382C328 382 352 332 352 242C352 168 332 124 282 124L254 124L254 638L334 668L334 726L0 726L0 668L70 638L70 114L0 84L0 26L308 26Z","M538 284L744 228L778 238L778 338C806 258 864 220 940 238C954 242 960 252 958 268L944 412C888 378 816 392 782 466L782 646L854 672L854 726L538 726L538 672L598 646L598 330L538 316L538 284Z","M1410 474C1410 632 1314 740 1166 740C1020 740 932 638 932 490C932 332 1030 226 1176 226C1324 226 1410 328 1410 474ZM1230 500C1230 402 1198 308 1150 316C1120 322 1112 376 1112 468C1112 566 1142 660 1190 652C1220 646 1230 592 1230 500Z","M1390 240L1644 240L1644 290L1602 310L1674 534L1742 312L1690 290L1690 240L1884 240L1884 290L1838 312L1696 740L1584 740L1436 312L1390 290L1390 240Z","M2312 458L2042 532C2052 598 2096 630 2156 630C2210 630 2254 608 2290 570L2316 618C2268 698 2194 740 2094 740C1946 740 1858 638 1858 490C1858 332 1958 226 2102 226C2242 226 2314 318 2312 458ZM2144 414C2142 346 2118 304 2084 310C2050 316 2032 360 2036 444L2144 414Z","M2710 68Q2683 128 2638 176C2604 148 2566 124 2522 108C2542 68 2566 32 2596 0C2628 26 2668 52 2710 68ZM2658 228L2692 238L2692 646L2758 672L2758 726L2446 726L2446 672L2512 646L2512 330L2452 316L2452 284L2658 228Z","M2952 96L3002 96L3002 240L3128 240L3108 326L3002 326L3002 582C3002 628 3020 642 3056 642C3080 642 3102 632 3120 620L3136 666C3094 716 3038 740 2974 740C2874 740 2822 692 2822 586L2822 326L2748 326L2748 272C2852 240 2916 186 2952 96Z"]},"prove":{"w":2316,"h":714,"d":["M308 0C458 0 540 80 540 214C540 362 442 452 304 452C294 452 284.5 451.5 276 450.5L276 356L286 356C328 356 352 306 352 216C352 142 332 98 282 98L254 98L254 612L334 642L334 700L0 700L0 642L70 612L70 88L0 58L0 0L308 0Z","M538 258L744 202L778 212L778 312C806 232 864 194 940 212C954 216 960 226 958 242L944 386C888 352 816 366 782 440L782 620L854 646L854 700L538 700L538 646L598 620L598 304L538 290L538 258Z","M1410 448C1410 606 1314 714 1166 714C1020 714 932 612 932 464C932 306 1030 200 1176 200C1324 200 1410 302 1410 448ZM1230 474C1230 376 1198 282 1150 290C1120 296 1112 350 1112 442C1112 540 1142 634 1190 626C1220 620 1230 566 1230 474Z","M1390 214L1644 214L1644 264L1602 284L1674 508L1742 286L1690 264L1690 214L1884 214L1884 264L1838 286L1696 714L1584 714L1436 286L1390 264L1390 214Z","M2312 432L2042 506C2052 572 2096 604 2156 604C2210 604 2254 582 2290 544L2316 592C2268 672 2194 714 2094 714C1946 714 1858 612 1858 464C1858 306 1958 200 2102 200C2242 200 2314 292 2312 432ZM2144 388C2142 320 2118 278 2084 284C2050 290 2032 334 2036 418L2144 388Z"]},"it":{"w":690,"h":740,"d":["M264 68Q237 128 192 176C158 148 120 124 76 108C96 68 120 32 150 0C182 26 222 52 264 68ZM212 228L246 238L246 646L312 672L312 726L0 726L0 672L66 646L66 330L6 316L6 284L212 228Z","M506 96L556 96L556 240L682 240L662 326L556 326L556 582C556 628 574 642 610 642C634 642 656 632 674 620L690 666C648 716 592 740 528 740C428 740 376 692 376 586L376 326L302 326L302 272C406 240 470 186 506 96Z"]},"stop":"M8 -118C78 -116 120 -66 118 4C116 74 64 120 -8 118C-78 116 -120 66 -118 -6C-116 -74 -64 -120 8 -118Z"}};
  var INK = "#0c1613", CREAM = "#f3ead6", GREEN = "#3ddc97";
  var FLOOR = {
    a: { name: '"EBK Gothic Wide","Arial Black",Arial,sans-serif', num: '"EBK Floor Numerals","EBK Gothic",Arial,sans-serif', led: '"EBK Gothic Wide","Arial Black",Arial,sans-serif', caps: false, numMax: 0.49, numCoat: [[30, INK], [18, CREAM], [6, INK]], load: ['40px "EBK Gothic Wide"', '40px "EBK Floor Numerals"'] },
    b: { name: '"EBK Slab",Rockwell,Georgia,serif', num: '"EBK Block Numerals","EBK Slab",Georgia,serif', led: '"EBK Slab",Rockwell,Georgia,serif', caps: false, numCoat: [[26, INK]], numFill: CREAM, load: ['40px "EBK Block Numerals"', '40px "EBK Slab"'] },
    c: { name: '"EBK Programme",Georgia,serif', num: '"EBK Clarendon",Georgia,serif', led: '"EBK Programme",Georgia,serif', caps: false, numW: 800, load: ['40px "EBK Programme"', '800 40px "EBK Clarendon"'] }
  };
  var root = document.documentElement, KEY = "ebk_look", look = null;
  var q = /[?&]look=(a|b|c|off)(?:&|#|$)/.exec(location.search);
  try { if (q) { if (q[1] === "off") sessionStorage.removeItem(KEY); else sessionStorage.setItem(KEY, q[1]); } look = sessionStorage.getItem(KEY); } catch (e) { look = q && q[1]; }
  if (!/^[abc]$/.test(look || "")) look = q && q[1] === "off" ? null : "a";     // the default look: change it here
  if (look) root.setAttribute("data-look", look);

  var cache = {};
  function P(d) { return cache[d] || (cache[d] = new Path2D(d)); }
  // how each look lays its paint, bottom layer first: [stroke width in letter units, colour] or [0, fill]
  var COAT = {
    a: [[58, INK], [38, CREAM], [17, INK], [0, INK]],
    b: [[70, INK], [0, CREAM], ["stitch", "#a3977d"]],
    c: [[0, INK]]
  };
  function paint(c, part, x0, y0, x1, y1, o) {
    o = o || {}; var k = o.look || look, m = DATA[k][part], sx = (x1 - x0) / m.w, sy = (y1 - y0) / m.h;
    c.save(); c.translate(x0, y0); c.scale(sx, sy); c.lineJoin = "miter"; c.miterLimit = 3;
    (o.coat || COAT[k]).forEach(function (l) {
      m.d.forEach(function (d) {
        var p = P(d);
        if (l[0] === "stitch") { c.save(); c.clip(p); c.strokeStyle = l[1]; c.lineWidth = 62; c.setLineDash([13, 23]); c.stroke(p); c.setLineDash([]); c.strokeStyle = CREAM; c.lineWidth = 20; c.stroke(p); c.restore(); }
        else if (l[0]) { c.strokeStyle = l[1]; c.lineWidth = l[0]; c.stroke(p); }
        else { c.fillStyle = l[1]; c.fill(p); }
      });
    });
    c.restore();
  }
  function stop(c, x, y, r, o) {
    var k = (o && o.look) || look, p = P(DATA[k].stop), s = r / 128;
    c.save(); c.translate(x, y); c.scale(s, s); c.lineJoin = "miter"; c.miterLimit = 3;
    (k === "c" ? [[0, GREEN]] : k === "b" ? [[62, INK], [36, CREAM], [0, GREEN]] : [[56, INK], [38, CREAM], [18, INK], [0, GREEN]]).forEach(function (l) {
      if (l[0]) { c.strokeStyle = l[1]; c.lineWidth = l[0]; c.stroke(p); } else { c.fillStyle = l[1]; c.fill(p); }
    });
    c.restore();
  }

  var F = look && FLOOR[look], ready = Promise.resolve();
  if (F && document.fonts && document.fonts.load) ready = new Promise(function (ok) {
    var go = function () { Promise.all(F.load.map(function (f) { return document.fonts.load(f, "A0"); })).then(ok, ok); };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go();
  });

  // the parts a button needs but the markup should not have to spell out
  var SVG = '<svg aria-hidden="true" focusable="false" class="';
  var PART = {
    a: {
      "btn-main": SVG + 'bx bx-ball" viewBox="0 0 40 40"><circle cx="20" cy="20" r="19"/><path d="M20 1v38M1 20h38M6.5 6.5C15 13 15 27 6.5 33.5M33.5 6.5C25 13 25 27 33.5 33.5"/></svg>',
      "nav-act": SVG + 'bx bx-grid" viewBox="0 0 26 26"><path d="M1 1h7v7H1z"/><path d="M9.5 1h7v7h-7z"/><path d="M18 1h7v7h-7z"/><path d="M1 9.5h7v7H1z"/><path d="M9.5 9.5h7v7h-7z"/><path d="M18 9.5h7v7h-7z"/><path d="M1 18h7v7H1z"/><path d="M9.5 18h7v7h-7z"/><path d="M18 18h7v7h-7z"/></svg>',
      answer: SVG + 'bx bx-arrow" viewBox="0 0 40 96" preserveAspectRatio="none"><path d="M20 0C25 14 32 26 41 36C36 38 32 37 27.5 34C27 56 28 76 30 96L10 96C12 76 13 56 12.5 34C8 37 4 38-1 36C8 26 15 14 20 0z"/></svg>'
    },
    b: {
      "btn-second": '<i class="bx bx-snap" aria-hidden="true"></i>'
    },
    c: {
      "btn-main": '<i class="bx bx-stub" aria-hidden="true"></i>',
      "btn-second": '<i class="bx bx-dots" aria-hidden="true"></i>' + SVG + 'bx bx-turn" viewBox="0 0 22 16"><path d="M0 6.5h12L9 0h4l9 8-9 8H9l3-6.5H0z"/></svg>',
      "nav-act": '<i class="bx bx-day" aria-hidden="true"></i>',
      answer: SVG + 'bx bx-box" viewBox="0 0 30 30"><path class="sq" d="M3 3h23v23H3z"/><path class="pencil" pathLength="100" d="M6 14c3 3 5 6 7 9C16 14 21 6 29 1"/></svg>' + SVG + 'bx bx-ring" viewBox="0 0 200 80" preserveAspectRatio="none"><path class="pencil" pathLength="100" d="M52 12C96 1 170 5 190 30c14 24-34 44-92 45C44 76 4 62 6 40 8 20 62 5 128 9c18 1 30 4 41 8"/></svg>' + SVG + 'bx bx-way" viewBox="0 0 30 34"><path d="M15 0 30 17l-9-1.5V34H9V15.5L0 17z"/></svg>'
    }
  };
  // the ball in the court button is the page's own (body[data-sport]); basketball where there is none
  var SEAM = {
    nfl: "M5.5 30C5 15 15 5 34.5 5.500C35 25 25 35 5.500 34.500zM14 26L26 14M15 20.500l4.500 4.500M18 17.500l4.500 4.500M21 14.500l4.500 4.500",
    mlb: "M8 5.500C17 13 17 27 8 34.500M32 5.500C23 13 23 27 32 34.500M10 13l5.500-1.500M11 20h5.500M10 27l5.500 1.500M30 13l-5.500-1.500M29 20h-5.500M30 27l-5.500 1.500",
    nhl: "M20 8.500a11.500 11.500 0 1 0 .1 0M20 14a6 6 0 1 0 .1 0",
    soccer: "M20 12l7.600 5.500-2.900 9h-9.400l-2.900-9zM20 12V1M27.600 17.500L38 14M24.700 26.500L31 35.500M15.300 26.500L9 35.500M12.400 17.500L2 14"
  }; SEAM.cfb = SEAM.nfl; SEAM.nba = "M20 1v38M1 20h38M6.5 6.5C15 13 15 27 6.5 33.5M33.5 6.5C25 13 25 27 33.5 33.5";
  function sportOf(el) { var b = document.body.dataset; return el.dataset.ball || b.ball || b.sport; }
  // a page that changes sport says so here; without one: the pages with a sport of their own
  function ball(sport) { if (sport) document.body.dataset.ball = sport; if (look === "a") [].forEach.call(document.querySelectorAll(".btn-main .bx-ball path"), function (p) { p.setAttribute("d", SEAM[sportOf(p.closest(".btn-main"))] || SEAM.nba); }); }
  function dress(scope) {
    if (!look) return;
    ["btn-main", "btn-second", "nav-act", "answer"].forEach(function (k) {
      [].forEach.call((scope || document).querySelectorAll("." + k), function (el) {
        if (el.hasAttribute("data-dressed")) return; el.setAttribute("data-dressed", "");
        if (!el.querySelector(".lb")) { var s = document.createElement("span"); s.className = "lb"; while (el.firstChild) s.appendChild(el.firstChild); el.appendChild(s); }
        if (PART[look][k]) el.insertAdjacentHTML("beforeend", PART[look][k]);
        var sm = look === "a" && k === "btn-main" && SEAM[sportOf(el)]; if (sm) el.querySelector(".bx-ball path").setAttribute("d", sm);
        var d = el.querySelector(".bx-day"); if (d) { var n = new Date(); d.innerHTML = "<b>" + n.toLocaleDateString("en-US", { weekday: "short" }) + "</b><b>" + n.getDate() + "</b>"; }
        var t = el.querySelector(".bx-stub"); if (t) t.textContent = el.getAttribute("data-stub") || "Admit one";
      });
    });
  }
  if (look) { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { dress(); }); else dress(); }

  window.EBKLooks = { look: look, data: DATA, paint: paint, stop: stop, floor: F, ready: ready, dress: dress, ball: ball, word: function (s) { return !F || F.caps ? String(s).toUpperCase() : String(s); } };
})();
