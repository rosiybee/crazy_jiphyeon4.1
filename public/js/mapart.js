/*
 * 마시멜로 아케이드 - 17x13 맵 구조물 그림 (2.5D)
 *  - 시점: 위에서 비스듬히 내려다봄. 윗면 + 앞면이 함께 보이고, 빛은 왼쪽 위, 그림자는 오른쪽 아래.
 *  - 상자: 칸을 꽉 채우는 둥근 입체 네모 (윗면 그림 없음, 크리스마스 선물 상자만 리본)
 *  - 입체 물건: 상자보다 1.3배 크게 그려 위로 살짝 올라옴 (충돌 범위는 1칸 그대로)
 *  - 큰 장치 2x2, 가운데 조형물 3x3, 여러 칸 구조물(책상·화이트보드·매대)은 전체를 그려 칸별로 자름
 * 모든 그림은 코드로 그린다 (외부 이미지 없음). art.js 가 이 파일의 등록표를 사용한다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CJ_MAPART = factory();
})(typeof self !== 'undefined' ? self : this, function () {

function rr(c,x,y,w,h,r){r=Math.max(0,Math.min(r,w/2,h/2));c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
function ell(c,x,y,rx,ry,rot){c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),rot||0,0,7)}
function lin(c,x0,y0,x1,y1,st){var g=c.createLinearGradient(x0,y0,x1,y1);st.forEach(function(s){g.addColorStop(s[0],s[1])});return g}
function rad(c,x,y,r,st,x0,y0){var g=c.createRadialGradient(x0==null?x:x0,y0==null?y:y0,0,x,y,r);st.forEach(function(s){g.addColorStop(s[0],s[1])});return g}
function sh(hex,a){var n=parseInt(hex.slice(1),16),r=n>>16,g=n>>8&255,b=n&255,t=a<0?0:255,k=Math.abs(a);return 'rgb('+Math.round(r+(t-r)*k)+','+Math.round(g+(t-g)*k)+','+Math.round(b+(t-b)*k)+')'}
function shadow(c,w){c.save();c.filter='blur(2.5px)';ell(c,27,44,(w||15)+1,5);c.fillStyle='rgba(60,40,30,.18)';c.fill();c.restore()}
// 둥근 입체 네모 (윗면 중앙 = 24, 14)
// 2.5D 상자 (게임 원래 시점: 위에서 비스듬히 내려다봄, 광원 왼쪽 위)
// 칸 너비를 꽉 채우고, 윗면은 칸 위로 RISE만큼 솟고 앞면 두께는 F (뒷줄 앞면 아래쪽은 앞줄이 자연스럽게 가림)
function box25(c,x,y,w,d,rise,F,top,front,r){
  // 바닥 그림자 (오른쪽 아래)
  c.save();c.filter='blur(2.5px)';rr(c,x+3,y+d-rise-F*0.5,w,F*0.5+4,r);c.fillStyle='rgba(50,30,40,.24)';c.fill();c.restore();
  // 앞면
  rr(c,x,y+d-rise-F-r,w,F+r,r);c.fillStyle=lin(c,0,y+d-rise-F,0,y+d-rise,[[0,sh(front,.06)],[1,sh(front,-.28)]]);c.fill();
  // 앞면 모서리 반사
  c.fillStyle='rgba(255,255,255,.18)';c.fillRect(x+r,y+d-rise-F+2,w-2*r,1.2);
  // 윗면
  rr(c,x,y-rise,w,d-F,r);c.fillStyle=lin(c,x,y-rise,x+w*.7,y+d-F-rise,[[0,sh(top,.35)],[.55,top],[1,sh(top,-.06)]]);c.fill();
  rr(c,x+1.2,y-rise+1.2,w-2.4,d-F-2.4,r-1);c.strokeStyle='rgba(255,255,255,.6)';c.lineWidth=1.2;c.stroke();
  // 윗면 오른쪽 아래 가장자리 살짝 어둡게 (두께감)
  c.fillStyle='rgba(60,30,40,.08)';c.fillRect(x+w-2,y-rise+r,1.6,d-F-2*r);
}
function cube(c,top,front){ box25(c,0.6,0,46.8,47.4,8,15,top,front,7); }
// ---------- 입체 물건 (단순하게) ----------
var OB={
 cake:function(c){shadow(c,17);ell(c,24,36,18,6.5);c.fillStyle='#FFFFFF';c.fill();c.beginPath();c.moveTo(10,16);c.lineTo(10,32);c.ellipse(24,32,14,5.5,0,Math.PI,0,true);c.lineTo(38,16);c.closePath();c.fillStyle=lin(c,10,0,38,0,[[0,'#FFFDF8'],[1,'#F1E1D4']]);c.fill();c.save();c.clip();c.fillStyle='#FFB7C8';c.fillRect(9,23,30,3.4);c.restore();ell(c,24,16,14,5.5);c.fillStyle='#FFFFFF';c.fill();ell(c,24,14.5,5,4.4);c.fillStyle=rad(c,24,14.5,5,[[0,'#FF7A80'],[1,'#D3343E']],22.5,13);c.fill()},
 latte:function(c){shadow(c,11);c.beginPath();c.moveTo(14,4);c.lineTo(34,4);c.lineTo(31.5,40);c.quadraticCurveTo(24,42.5,16.5,40);c.closePath();c.save();c.clip();c.fillStyle=lin(c,0,4,0,42,[[0,'#FBF1E4'],[.45,'#F0DCC2'],[.58,'#C2895A'],[1,'#8E5A36']]);c.fillRect(10,2,30,44);c.fillStyle='rgba(255,255,255,.35)';c.fillRect(16,4,3,38);c.restore();ell(c,24,4,11,3.2);c.fillStyle='#FFFFFF';c.fill();c.strokeStyle='#FF8FA8';c.lineWidth=3;c.lineCap='round';c.beginPath();c.moveTo(26,5);c.lineTo(30,-10);c.stroke()},
 cream:function(c){shadow(c,15);c.beginPath();c.moveTo(8,24);c.quadraticCurveTo(9,42,24,42);c.quadraticCurveTo(39,42,40,24);c.closePath();c.fillStyle=lin(c,8,0,40,0,[[0,'#D9EEFA'],[1,'#9FCDEB']]);c.fill();ell(c,24,24,16,5);c.fillStyle='#C6E3F5';c.fill();c.fillStyle='#FFFFFF';ell(c,24,21,12,5);c.fill();ell(c,24,15,8,4.5);c.fill();c.beginPath();c.moveTo(18,14);c.quadraticCurveTo(24,10,25,3);c.quadraticCurveTo(27,10,30,14);c.closePath();c.fill();ell(c,19.5,15,2.4,1.3,-.4);c.fillStyle='rgba(220,235,250,.9)';c.fill()},
 cupcake:function(c){shadow(c,12);c.beginPath();c.moveTo(12,22);c.lineTo(36,22);c.lineTo(32.5,41);c.quadraticCurveTo(24,43,15.5,41);c.closePath();c.fillStyle=lin(c,12,0,36,0,[[0,'#A6DAF0'],[1,'#72B9DD']]);c.fill();c.fillStyle='rgba(255,255,255,.4)';[17,24,31].forEach(function(x){c.fillRect(x-1,23,2,18)});ell(c,24,20,14,6.5);c.fillStyle='#FFE3EA';c.fill();ell(c,24,13,10,6);c.fillStyle='#FFEFF3';c.fill();ell(c,24,7,4.2,4);c.fillStyle=rad(c,24,7,4.2,[[0,'#FF7A80'],[1,'#C8262F']],22.6,5.6);c.fill()},
 macaron:function(c){shadow(c,16);ell(c,24,38,17,5.5);c.fillStyle='#FFFFFF';c.fill();ell(c,24,30,15,6);c.fillStyle='#E99BB0';c.fill();ell(c,24,27,15,6);c.fillStyle='#FFC0D0';c.fill();c.fillStyle='#FFF6EE';c.fillRect(9.5,21,29,4);ell(c,24,23,14.5,3);c.fill();ell(c,24,19,15,6.4);c.fillStyle=rad(c,24,19,15,[[0,'#FFD9E3'],[1,'#FFB3C6']],20,15);c.fill()},
 flour:function(c){shadow(c,15);c.beginPath();c.moveTo(10,42);c.quadraticCurveTo(6,22,12,4);c.quadraticCurveTo(24,0,36,4);c.quadraticCurveTo(42,22,38,42);c.quadraticCurveTo(24,45,10,42);c.closePath();c.fillStyle=rad(c,24,20,28,[[0,'#FFFDF8'],[.75,'#F1E6D4'],[1,'#D6C4A6']],18,12);c.fill();c.strokeStyle='#D9A75C';c.lineWidth=1.6;c.beginPath();c.moveTo(24,33);c.lineTo(24,17);c.stroke();c.fillStyle='#E8B86A';[[-1,19],[1,22],[-1,25],[1,28]].forEach(function(q){ell(c,24+q[0]*3.4,q[1],2.8,1.6,q[0]*.6);c.fill()})},
 milk:function(c){shadow(c,13);c.beginPath();c.moveTo(14,42);c.lineTo(13,18);c.quadraticCurveTo(14,10,19,8);c.lineTo(19,2);c.lineTo(29,2);c.lineTo(29,8);c.quadraticCurveTo(34,10,35,18);c.lineTo(34,42);c.quadraticCurveTo(24,44.5,14,42);c.closePath();c.fillStyle=lin(c,13,0,35,0,[[0,'#FFFFFF'],[.45,'#E4EAF0'],[1,'#AFBCCB']]);c.fill();c.fillStyle='#8FC7EA';c.fillRect(13.4,24,21.2,6);ell(c,24,2,6,2);c.fillStyle='#C9D3DE';c.fill()},
 monitor:function(c){shadow(c,12);rr(c,15,38,18,5,2.5);c.fillStyle='#B8C3D1';c.fill();c.fillStyle='#C9D2DE';c.fillRect(22,26,4,13);rr(c,6,2,36,26,5);c.fillStyle='#4C5668';c.fill();rr(c,8.5,4.5,31,21,3);c.fillStyle=lin(c,0,4,0,26,[[0,'#A6E3FF'],[1,'#62B6F0']]);c.fill();c.fillStyle='rgba(255,255,255,.3)';c.beginPath();c.moveTo(27,4.5);c.lineTo(39.5,4.5);c.lineTo(39.5,11);c.lineTo(31,25.5);c.lineTo(23,25.5);c.closePath();c.fill()},
 jug:function(c){shadow(c,13);c.beginPath();c.moveTo(12,42);c.lineTo(11,16);c.quadraticCurveTo(12,8,19,6);c.lineTo(19,0);c.lineTo(29,0);c.lineTo(29,6);c.quadraticCurveTo(36,8,37,16);c.lineTo(36,42);c.quadraticCurveTo(24,45,12,42);c.closePath();c.fillStyle=lin(c,11,0,37,0,[[0,'#BFE6FB'],[1,'#69B5E8']]);c.fill();rr(c,14.5,12,4,26,2);c.fillStyle='rgba(255,255,255,.55)';c.fill();rr(c,18,-3,12,5,2);c.fillStyle='#3D86DB';c.fill()},
 plant:function(c){shadow(c,12);c.beginPath();c.moveTo(13,26);c.lineTo(35,26);c.lineTo(32,42);c.quadraticCurveTo(24,44,16,42);c.closePath();c.fillStyle=lin(c,13,0,35,0,[[0,'#FFC1A9'],[1,'#E88E70']]);c.fill();rr(c,11,23,26,6,3);c.fillStyle='#F7A68B';c.fill();[[-7,14,-.5],[7,14,.5],[0,9,0]].forEach(function(q){ell(c,24+q[0],q[1],6,10,q[2]);c.fillStyle=lin(c,0,q[1]-10,0,q[1]+10,[[0,'#A3E4A8'],[1,'#52AF68']]);c.fill()})},
 binder:function(c){shadow(c,15);['#7FB8FF','#FFC86B'].forEach(function(col,i){var x=11+i*14;rr(c,x,2,13,40,3);c.fillStyle=lin(c,x,0,x+13,0,[[0,sh(col,.15)],[1,sh(col,-.12)]]);c.fill();rr(c,x+2.5,9,8,9,1.5);c.fillStyle='#FFFFFF';c.fill();ell(c,x+6.5,33,2.2,2.2);c.fillStyle='rgba(0,0,0,.22)';c.fill()})},
 chair:function(c){shadow(c,14);c.strokeStyle='#5A6478';c.lineWidth=2;[[-9,5],[9,5],[0,8]].forEach(function(q){c.beginPath();c.moveTo(24,34);c.lineTo(24+q[0],38+q[1]*.3);c.stroke()});c.fillStyle='#5A6478';c.fillRect(22.5,26,3,9);rr(c,10,20,28,9,4.5);c.fillStyle=lin(c,0,20,0,29,[[0,'#A28CE0'],[1,'#7C64C2']]);c.fill();rr(c,13,0,22,22,7);c.fillStyle=lin(c,13,0,35,0,[[0,'#B7A3EC'],[1,'#8A72CF']]);c.fill();rr(c,16,3,8,10,4);c.fillStyle='rgba(255,255,255,.22)';c.fill()},
 drawer:function(c){shadow(c,15);rr(c,9,4,30,36,5);c.fillStyle=lin(c,9,0,39,0,[[0,'#E9EEF4'],[1,'#BFC9D6']]);c.fill();[10,20,30].forEach(function(y){rr(c,12,y-4,24,8,2);c.fillStyle='#F7F9FB';c.fill();rr(c,20,y-1,8,2,1);c.fillStyle='#8FA0B5';c.fill()});ell(c,13,42,2.5,2.5);c.fillStyle='#4A5468';c.fill();ell(c,35,42,2.5,2.5);c.fill()},
 melon:function(c){shadow(c,15);ell(c,24,26,17,15);c.fillStyle=rad(c,24,26,18,[[0,'#8EDB79'],[.75,'#4DA84A'],[1,'#33803A']],18,18);c.fill();c.save();ell(c,24,26,17,15);c.clip();c.strokeStyle='#2B6B2E';c.lineWidth=2.6;[-9,0,9].forEach(function(x){c.beginPath();c.moveTo(24+x,10);c.bezierCurveTo(24+x+4,20,24+x-4,32,24+x,42);c.stroke()});c.restore();ell(c,17,19,4.5,2.6,-.5);c.fillStyle='rgba(255,255,255,.3)';c.fill()},
 soda:function(c){shadow(c,15);['#FF6B6B','#5AB6F0','#7ED37A'].forEach(function(col,i){var x=12+i*12;rr(c,x-5.5,12,11,29,4.5);c.fillStyle=lin(c,x-5.5,0,x+5.5,0,[[0,sh(col,.3)],[1,sh(col,-.15)]]);c.fill();ell(c,x,12,5.5,2);c.fillStyle='#E6EBF0';c.fill();c.fillStyle='rgba(255,255,255,.85)';c.fillRect(x-5.5,24,11,4)})},
 carton:function(c){shadow(c,11);c.beginPath();c.moveTo(14,14);c.lineTo(24,4);c.lineTo(34,14);c.closePath();c.fillStyle='#E9EEF4';c.fill();rr(c,14,14,20,28,2);c.fillStyle=lin(c,14,0,34,0,[[0,'#FFFFFF'],[1,'#DCE4EC']]);c.fill();rr(c,14,22,20,10,1);c.fillStyle='#6FB8F0';c.fill();ell(c,24,27,3.5,3.5);c.fillStyle='#FFFFFF';c.fill()},
 loafbag:function(c){shadow(c,15);rr(c,8,12,32,30,12);c.fillStyle='rgba(235,245,255,.75)';c.fill();rr(c,10,16,28,24,10);c.fillStyle=lin(c,0,16,0,40,[[0,'#F6CC86'],[1,'#D69550']]);c.fill();rr(c,12,24,24,13,4);c.fillStyle='#FFF0D6';c.fill();c.fillStyle='#FF8FA8';rr(c,20,6,8,8,3);c.fill()},
 rice:function(c){shadow(c,15);c.beginPath();c.moveTo(9,42);c.quadraticCurveTo(5,22,10,4);c.quadraticCurveTo(24,0,38,4);c.quadraticCurveTo(43,22,39,42);c.quadraticCurveTo(24,45,9,42);c.closePath();c.fillStyle=rad(c,24,20,28,[[0,'#FFFFFF'],[.75,'#EDF1F5'],[1,'#C6D0DA']],18,12);c.fill();rr(c,14,17,20,14,5);c.fillStyle='#7ED37A';c.fill();ell(c,24,24,3,4.5);c.fillStyle='#FFFFFF';c.fill()},
 basket:function(c){shadow(c,16);c.strokeStyle='#F25A6A';c.lineWidth=2.4;c.beginPath();c.moveTo(14,18);c.quadraticCurveTo(24,0,34,18);c.stroke();c.beginPath();c.moveTo(7,18);c.lineTo(41,18);c.lineTo(37,42);c.lineTo(11,42);c.closePath();c.fillStyle=lin(c,0,18,0,42,[[0,'#FF8A94'],[1,'#E2525F']]);c.fill();c.fillStyle='rgba(255,255,255,.35)';[24,31].forEach(function(y){c.fillRect(9,y,30,2.2)})},
 house:function(c){shadow(c,16);rr(c,10,20,28,22,3);c.fillStyle=lin(c,0,20,0,42,[[0,'#DA9B5F'],[1,'#BB773E']]);c.fill();rr(c,20,29,8,13,3.5);c.fillStyle='#8A4E2A';c.fill();c.beginPath();c.moveTo(6,22);c.lineTo(24,4);c.lineTo(42,22);c.closePath();c.fillStyle='#FFFFFF';c.fill();ell(c,24,14,2.6,2.6);c.fillStyle='#F2484D';c.fill()},
 orn:function(c){shadow(c,13);ell(c,24,26,15,15);c.fillStyle=rad(c,24,26,16,[[0,'#FF8A88'],[.6,'#E94048'],[1,'#B32631']],19,20);c.fill();c.save();ell(c,24,26,15,15);c.clip();c.fillStyle='rgba(255,226,140,.95)';c.fillRect(8,23,32,3.4);c.restore();ell(c,18.5,20,4.2,2.6,-.6);c.fillStyle='rgba(255,255,255,.55)';c.fill();rr(c,19.5,7,9,5,1.5);c.fillStyle='#E7B94A';c.fill()},
 bell:function(c){shadow(c,13);c.beginPath();c.moveTo(24,8);c.quadraticCurveTo(12,10,12,25);c.quadraticCurveTo(12,32,7,37);c.lineTo(41,37);c.quadraticCurveTo(36,32,36,25);c.quadraticCurveTo(36,10,24,8);c.closePath();c.fillStyle=lin(c,8,0,40,0,[[0,'#FFF0A8'],[.45,'#F5C842'],[1,'#C9901E']]);c.fill();ell(c,24,38,4,3);c.fillStyle='#B9801A';c.fill();ell(c,24,7,5,3);c.fillStyle='#F2484D';c.fill()},
 candle:function(c){shadow(c,11);rr(c,16,14,16,28,3);c.fillStyle=lin(c,16,0,32,0,[[0,'#FFFFFF'],[1,'#F0E4DA']]);c.fill();c.fillStyle='#F2484D';c.fillRect(16,20,16,3);c.fillRect(16,30,16,3);c.beginPath();c.moveTo(24,-2);c.quadraticCurveTo(29,6,24,11);c.quadraticCurveTo(19,6,24,-2);c.fillStyle='#FFC94A';c.fill();ell(c,24,7,1.8,2.6);c.fillStyle='#FFF3C4';c.fill()},
 snowman:function(c){shadow(c,15);ell(c,24,32,14,11);c.fillStyle=rad(c,24,32,15,[[0,'#FFFFFF'],[1,'#D3E4F4']],20,27);c.fill();ell(c,24,14,10,9);c.fillStyle=rad(c,24,14,11,[[0,'#FFFFFF'],[1,'#D3E4F4']],21,10);c.fill();c.fillStyle='#3B2A22';ell(c,20.5,13,1.4,1.8);c.fill();ell(c,27.5,13,1.4,1.8);c.fill();c.fillStyle='#FF9440';c.beginPath();c.moveTo(24,15.5);c.lineTo(30,17);c.lineTo(24,18);c.closePath();c.fill();rr(c,13,21,22,4,2);c.fillStyle='#F2484D';c.fill()},
 sack:function(c){shadow(c,16);c.beginPath();c.moveTo(10,42);c.quadraticCurveTo(4,24,13,10);c.quadraticCurveTo(24,6,35,10);c.quadraticCurveTo(44,24,38,42);c.quadraticCurveTo(24,45,10,42);c.closePath();c.fillStyle=rad(c,24,26,26,[[0,'#F27A72'],[1,'#C2393A']],18,20);c.fill();rr(c,15,4,9,9,2);c.fillStyle='#7ED37A';c.fill();c.fillStyle='#FFFFFF';c.fillRect(18.5,4,2,9);rr(c,24,1,10,11,2);c.fillStyle='#5AB6F0';c.fill();c.fillStyle='#FFE07A';c.fillRect(28,1,2,11);c.beginPath();c.moveTo(13,11);c.quadraticCurveTo(24,15,35,11);c.lineTo(35,14);c.quadraticCurveTo(24,18,13,14);c.closePath();c.fillStyle='#FFFFFF';c.fill();ell(c,17,26,3,6,.3);c.fillStyle='rgba(255,255,255,.18)';c.fill()},
 sled:function(c){shadow(c,17);c.strokeStyle='#C9901E';c.lineWidth=2.4;c.beginPath();c.moveTo(6,40);c.lineTo(38,40);c.quadraticCurveTo(44,40,43,34);c.stroke();rr(c,8,18,32,18,5);c.fillStyle=lin(c,0,18,0,36,[[0,'#E86A5C'],[1,'#C4453A']]);c.fill();rr(c,12,12,24,10,3);c.fillStyle='#8FD0B8';c.fill();c.fillStyle='#FFFFFF';c.fillRect(22,12,4,10)}
};

function plat(c,x,y,w,d,top,front,h){rr(c,x,y+d-6,w,10,6);c.fillStyle=front;c.fill();rr(c,x,y,w,d,7);c.fillStyle=top;c.fill();}
var TREE_G = [[52, 30], [34, 22], [16, 14]]; // 트리 전구 줄 3가닥: [높이, 반폭]
  var SPX={
 desk:function(c){ // 2칸 책상 (부서짐, 칸마다 물건 하나)
  c.save();c.filter='blur(3px)';rr(c,6,14,88,34,10);c.fillStyle='rgba(60,40,30,.16)';c.fill();c.restore();
  rr(c,3,8,90,37,9);c.fillStyle=lin(c,0,20,0,45,[[0,'#D3A779'],[1,'#B4865A']]);c.fill();
  c.fillStyle='rgba(0,0,0,.08)';c.fillRect(48,18,1.5,27);
  rr(c,3,-8,90,32,9);c.fillStyle=lin(c,3,-8,60,24,[[0,'#F6E3C6'],[1,'#EAD0AA']]);c.fill();
  rr(c,4.5,-6.5,87,29,8);c.strokeStyle='rgba(255,255,255,.6)';c.lineWidth=1.2;c.stroke();
  // 1칸: 모니터
  rr(c,17,13,14,4,2);c.fillStyle='#B8C3D1';c.fill();c.fillStyle='#C9D2DE';c.fillRect(22.5,4,3,10);
  rr(c,9,-16,30,21,4);c.fillStyle='#4C5668';c.fill();rr(c,11,-14,26,17,2.5);c.fillStyle=lin(c,0,-14,0,3,[[0,'#A6E3FF'],[1,'#62B6F0']]);c.fill();
  // 2칸: 머그 하나
  rr(c,64,0,13,13,3.5);c.fillStyle='#FFFFFF';c.fill();c.beginPath();c.arc(78,6,3.4,-1.3,1.3);c.strokeStyle='#FFFFFF';c.lineWidth=2.2;c.stroke();ell(c,70.5,0,6.5,2.2);c.fillStyle='#9A643E';c.fill();
 },
 copier:function(c){ // 고정: 복합기
  shadow(c,17);rr(c,6,2,36,42,6);c.fillStyle=lin(c,6,0,42,0,[[0,'#F4F6F9'],[1,'#C9D2DE']]);c.fill();
  rr(c,4,-10,40,14,6);c.fillStyle=lin(c,0,-10,0,4,[[0,'#FFFFFF'],[1,'#DCE3EC']]);c.fill();
  rr(c,9,14,30,8,2);c.fillStyle='#E5EAF0';c.fill();rr(c,9,26,30,8,2);c.fill();
  rr(c,28,-7,12,6,2);c.fillStyle='#4C5668';c.fill();ell(c,31,-4,1.2,1.2);c.fillStyle='#7CE0A6';c.fill();
 },
 dispenser:function(c){ // 고정: 정수기
  shadow(c,13);rr(c,12,6,24,38,5);c.fillStyle=lin(c,12,0,36,0,[[0,'#FFFFFF'],[1,'#D6DEE8']]);c.fill();
  rr(c,16,14,16,10,3);c.fillStyle='#E5EAF0';c.fill();ell(c,20,18,1.6,1.6);c.fillStyle='#FF6B6B';c.fill();ell(c,28,18,1.6,1.6);c.fillStyle='#5AB6F0';c.fill();
  c.beginPath();c.moveTo(14,6);c.lineTo(14,-12);c.quadraticCurveTo(15,-20,24,-21);c.quadraticCurveTo(33,-20,34,-12);c.lineTo(34,6);c.closePath();c.fillStyle=lin(c,14,0,34,0,[[0,'rgba(180,225,250,.95)'],[1,'rgba(100,175,230,.95)']]);c.fill();
  rr(c,17,-16,3.5,18,1.7);c.fillStyle='rgba(255,255,255,.55)';c.fill();
 },
 stand:function(c){ // 3칸 매대 (부서짐, 칸마다 과일 한 종류)
  c.save();c.filter='blur(3px)';rr(c,6,14,136,34,10);c.fillStyle='rgba(60,40,30,.16)';c.fill();c.restore();
  rr(c,3,8,138,37,9);c.fillStyle=lin(c,0,20,0,45,[[0,'#C9955F'],[1,'#A87442']]);c.fill();
  c.fillStyle='rgba(255,230,190,.35)';c.fillRect(8,28,128,2);
  rr(c,3,-8,138,32,9);c.fillStyle=lin(c,0,-8,0,24,[[0,'#F3D7AE'],[1,'#E4BF8C']]);c.fill();
  [['#FF6B63','#D63A35'],['#FFB547','#E8861E'],['#A9DE8E','#5FAE52']].forEach(function(col,i){
   var x=10+i*45;rr(c,x,-4,38,24,6);c.fillStyle='rgba(150,100,55,.22)';c.fill();
   [[11,4],[25,4],[18,13],[8,14],[29,14]].forEach(function(q,k){if(i===2&&k>2)return;var r=i===2?8:6.2;ell(c,x+q[0]+(i===2?1:0),q[1]+(i===2?1:0),r,r*.92);c.fillStyle=rad(c,x+q[0],q[1],r+1,[[0,col[0]],[1,col[1]]],x+q[0]-2,q[1]-2);c.fill();});
   if(i===0){c.fillStyle='#5DBB63';[[11,4],[25,4],[18,13]].forEach(function(q){ell(c,x+q[0]+2.4,q[1]-5.4,2.4,1.2,-.5);c.fill()})}
  });
 },
 checkout:function(c){ // 고정: 계산대 (2칸)
  c.save();c.filter='blur(3px)';rr(c,6,14,88,34,10);c.fillStyle='rgba(60,40,30,.16)';c.fill();c.restore();
  rr(c,3,8,90,37,9);c.fillStyle=lin(c,0,20,0,45,[[0,'#FF9AA6'],[1,'#E06F7E']]);c.fill();
  rr(c,3,-6,90,30,9);c.fillStyle=lin(c,0,-6,0,24,[[0,'#F4F6F9'],[1,'#DCE3EC']]);c.fill();
  rr(c,8,0,46,16,4);c.fillStyle='#3E4656';c.fill();rr(c,10,2,42,12,3);c.fillStyle='#55606F';c.fill();
  rr(c,62,-22,26,18,4);c.fillStyle='#4C5668';c.fill();rr(c,64,-20,22,12,2);c.fillStyle='#9EE5C9';c.fill();rr(c,70,-4,10,8,2);c.fillStyle='#8A94A6';c.fill();
 },
 fridge:function(c){ // 고정: 음료 냉장고
  shadow(c,17);rr(c,5,-26,38,70,6);c.fillStyle=lin(c,5,0,43,0,[[0,'#FFFFFF'],[1,'#D3DCE6']]);c.fill();
  rr(c,9,-20,30,56,4);c.fillStyle='rgba(190,230,255,.75)';c.fill();
  [[-12,'#FF6B6B'],[2,'#7ED37A'],[16,'#FFC94A']].forEach(function(r){for(var i=0;i<4;i++){rr(c,12+i*6.6,r[0],4.6,10,1.6);c.fillStyle=r[1];c.fill()}c.fillStyle='rgba(255,255,255,.8)';c.fillRect(9,r[0]+11,30,1.5)});
  c.fillStyle='rgba(255,255,255,.35)';c.beginPath();c.moveTo(9,-20);c.lineTo(19,-20);c.lineTo(9,0);c.closePath();c.fill();
 },
 tree:function(c){ // 고정: 큰 트리 (3x3 칸에 TREE_TF로 배치), 나무 화분 받침
  c.save();c.filter='blur(4px)';ell(c,48,86,40,10);c.fillStyle='rgba(60,70,100,.2)';c.fill();c.restore();
  rr(c,26,64,44,26,7);c.fillStyle=lin(c,0,64,0,90,[[0,'#D9A066'],[1,'#B07A44']]);c.fill();rr(c,22,60,52,10,5);c.fillStyle='#E4B07A';c.fill();
  c.fillStyle='rgba(255,255,255,.25)';c.fillRect(28,76,40,2);
  [[60,44,20],[38,36,2],[16,27,-14]].forEach(function(t,i){var y=t[0],w=t[1],top=t[2];c.beginPath();c.moveTo(48,top);c.quadraticCurveTo(48+w*.5,y-8,48+w,y);c.quadraticCurveTo(48,y+9,48-w,y);c.quadraticCurveTo(48-w*.5,y-8,48,top);c.closePath();c.fillStyle=lin(c,0,top,0,y+8,[[0,'#7EDB94'],[1,'#2F9152']]);c.fill();c.fillStyle='rgba(255,255,255,.12)';ell(c,40,y-10,w*.35,4,-.3);c.fill()});
  c.strokeStyle='rgba(120,90,40,.55)';c.lineWidth=0.8;TREE_G.forEach(function(g){c.beginPath();c.moveTo(48-g[1],g[0]);c.quadraticCurveTo(48,g[0]+8,48+g[1],g[0]-4);c.stroke()}); // 전구 줄
  treeBulbs().forEach(function(b){ell(c,b.u,b.v,1.8,1.8);c.fillStyle=sh(b.c,-.15);c.fill()}); // 꺼진 상태 전구 (반짝임은 scene에서 위에 덧그림)
  [[30,54,'#F2484D'],[64,50,'#FFD45C'],[42,40,'#5AB6F0'],[58,30,'#F2484D'],[40,22,'#FFD45C']].forEach(function(o){ell(c,o[0],o[1],4,4);c.fillStyle=rad(c,o[0],o[1],4.5,[[0,'#FFFFFF'],[.35,o[2]],[1,sh(o[2],-.25)]],o[0]-1.4,o[1]-1.4);c.fill()});
  c.beginPath();for(var i=0;i<10;i++){var r=i%2?5:11,a=-Math.PI/2+i*Math.PI/5;c.lineTo(48+Math.cos(a)*r,-18+Math.sin(a)*r)}c.closePath();c.fillStyle=lin(c,0,-29,0,-8,[[0,'#FFF3A8'],[1,'#F5C23A']]);c.fill();
 },
 deer:function(c){ // 고정: 루돌프 조형물 (눈 받침대 위)
  c.save();c.filter='blur(3px)';ell(c,24,44,18,5);c.fillStyle='rgba(60,70,100,.2)';c.fill();c.restore();
  plat(c,4,30,40,12,'#FFFFFF','#CFE1F2');
  ell(c,24,26,12,9);c.fillStyle=rad(c,24,26,13,[[0,'#E6BC90'],[1,'#B98656']],20,21);c.fill();
  ell(c,17,33,3.4,2.4);c.fillStyle='#8A5A3C';c.fill();ell(c,31,33,3.4,2.4);c.fill();
  c.strokeStyle='#9A6A44';c.lineWidth=2.6;c.lineCap='round';
  c.beginPath();c.moveTo(19,0);c.quadraticCurveTo(13,-8,15,-15);c.moveTo(15,-7);c.lineTo(9,-9);c.stroke();
  c.beginPath();c.moveTo(29,0);c.quadraticCurveTo(35,-8,33,-15);c.moveTo(33,-7);c.lineTo(39,-9);c.stroke();
  ell(c,24,8,11,10);c.fillStyle=rad(c,24,8,12,[[0,'#EDC79E'],[1,'#BB8858']],21,4);c.fill();
  ell(c,13,3,3.6,2,-.5);c.fillStyle='#C99466';c.fill();ell(c,35,3,3.6,2,.5);c.fill();
  c.fillStyle='#3B2A22';ell(c,20,8,1.5,2);c.fill();ell(c,28,8,1.5,2);c.fill();
  ell(c,24,14,3.6,3.2);c.fillStyle=rad(c,24,14,4,[[0,'#FF7A7A'],[1,'#D92E3A']],23,13);c.fill();
  rr(c,13,17,22,4.5,2.2);c.fillStyle='#4FA35A';c.fill();rr(c,28,19,5,9,2);c.fill();
 },
 fireplace:function(c){ // 고정: 벽난로 (2칸)
  c.save();c.filter='blur(3px)';rr(c,6,14,88,34,10);c.fillStyle='rgba(60,40,30,.16)';c.fill();c.restore();
  rr(c,6,-18,84,62,7);c.fillStyle=lin(c,0,-18,0,44,[[0,'#E98C7A'],[1,'#C9604F']]);c.fill();
  c.strokeStyle='rgba(255,255,255,.22)';c.lineWidth=1;for(var y=-8;y<44;y+=9){c.beginPath();c.moveTo(6,y);c.lineTo(90,y);c.stroke()}
  rr(c,2,-24,92,9,4);c.fillStyle='#F4F6F9';c.fill();
  c.beginPath();c.moveTo(26,44);c.lineTo(26,12);c.quadraticCurveTo(48,-6,70,12);c.lineTo(70,44);c.closePath();c.fillStyle='#3B2A30';c.fill();
  c.beginPath();c.moveTo(38,42);c.quadraticCurveTo(36,28,44,20);c.quadraticCurveTo(46,30,50,24);c.quadraticCurveTo(60,32,58,42);c.closePath();c.fillStyle=lin(c,0,20,0,42,[[0,'#FFD45C'],[1,'#FF7A3A']]);c.fill();
  [[18,'#F2484D'],[78,'#4FA35A']].forEach(function(s){rr(c,s[0]-5,-16,10,16,3);c.fillStyle=s[1];c.fill();rr(c,s[0]-5,-18,10,5,2);c.fillStyle='#FFFFFF';c.fill()});
 },
 mixer2:function(c){ // 고정: 2칸 반죽기
  c.save();c.filter='blur(3px)';rr(c,6,14,88,34,10);c.fillStyle='rgba(60,40,30,.16)';c.fill();c.restore();
  rr(c,4,22,88,23,10);c.fillStyle=lin(c,0,22,0,45,[[0,'#8FD7C1'],[1,'#6BBFA6']]);c.fill();rr(c,4,14,88,16,9);c.fillStyle='#C4EEE1';c.fill();
  c.beginPath();c.moveTo(16,10);c.quadraticCurveTo(17,32,38,33);c.quadraticCurveTo(59,32,60,10);c.closePath();c.fillStyle=lin(c,16,0,60,0,[[0,'#FFFFFF'],[.5,'#E3E9F0'],[1,'#B9C4D3']]);c.fill();
  ell(c,38,10,22,7);c.fillStyle='#C9D2DE';c.fill();ell(c,38,10,19,5.6);c.fillStyle='#FFF4DE';c.fill();
  rr(c,66,-18,15,40,7);c.fillStyle=lin(c,66,0,81,0,[[0,'#B8EEDD'],[1,'#79C7AE']]);c.fill();
  rr(c,30,-24,51,14,7);c.fillStyle=lin(c,0,-24,0,-10,[[0,'#C8F3E6'],[1,'#83D1B8']]);c.fill();
  c.strokeStyle='#AEB9C8';c.lineWidth=2.6;c.lineCap='round';c.beginPath();c.moveTo(38,-10);c.lineTo(38,4);c.stroke();
 },
 oven:function(c){ // 고정: 오븐
  shadow(c,17);rr(c,4,-12,40,56,7);c.fillStyle=lin(c,4,0,44,0,[[0,'#F6DCCD'],[1,'#D9A28A']]);c.fill();
  rr(c,9,4,30,26,4);c.fillStyle='#5A3A2E';c.fill();rr(c,12,7,24,20,3);c.fillStyle=lin(c,0,7,0,27,[[0,'#FFC07A'],[1,'#FF8250']]);c.fill();
  rr(c,13,0,22,3,1.5);c.fillStyle='#EDE5DD';c.fill();ell(c,14,-6,2.6,2.6);c.fillStyle='#5A3A2E';c.fill();ell(c,22,-6,2.6,2.6);c.fill();
 },
 coffee:function(c){ // 고정: 커피머신
  shadow(c,15);rr(c,7,-8,34,52,7);c.fillStyle=lin(c,7,0,41,0,[[0,'#FF9AAE'],[1,'#DE6C84']]);c.fill();
  rr(c,11,-4,26,10,3);c.fillStyle='#4C5668';c.fill();ell(c,17,1,1.6,1.6);c.fillStyle='#9EE5C9';c.fill();
  rr(c,11,10,26,22,4);c.fillStyle='#3E3440';c.fill();c.fillStyle='#AEB9C8';c.fillRect(20,12,8,5);
  rr(c,18,22,12,9,3);c.fillStyle='#FFFFFF';c.fill();ell(c,24,22,5,1.6);c.fillStyle='#9A643E';c.fill();
  rr(c,9,34,30,6,2);c.fillStyle='#C9D2DE';c.fill();
 }
};
SPX.mixer1=function(c){ // 스탠드 반죽기 (1칸 그림, 2배로 키워 2x2에 사용)
  shadow(c,18);rr(c,5,32,38,12,6);c.fillStyle=lin(c,0,32,0,44,[[0,'#A9E8D6'],[1,'#6DBFA6']]);c.fill();
  c.beginPath();c.moveTo(7,14);c.quadraticCurveTo(8,34,22,35);c.quadraticCurveTo(36,34,37,14);c.closePath();c.fillStyle=lin(c,7,0,37,0,[[0,'#FFFFFF'],[.5,'#E3E9F0'],[1,'#B9C4D3']]);c.fill();
  ell(c,22,14,15,5);c.fillStyle='#C9D2DE';c.fill();ell(c,22,14,13,3.8);c.fillStyle='#FFF4DE';c.fill();
  rr(c,34,-8,9,46,4.5);c.fillStyle=lin(c,34,0,43,0,[[0,'#B8EEDD'],[1,'#79C7AE']]);c.fill();
  rr(c,13,-14,32,11,5.5);c.fillStyle=lin(c,0,-14,0,-3,[[0,'#C8F3E6'],[1,'#83D1B8']]);c.fill();
  c.strokeStyle='#AEB9C8';c.lineWidth=2;c.lineCap='round';c.beginPath();c.moveTo(22,-3);c.lineTo(22,9);c.stroke();
};
// ---- 2x2 장치 (2.5D: 윗면 + 앞면이 보이는 상자형 몸체) — 원점 = 2x2 칸 왼쪽 위, 크기 96x96
SPX.oven4=function(c){
  box25(c,4,10,88,84,26,40,'#F6DCCD','#D99A80',12);
  // 앞면 오븐 문
  var fy=10+84-26-40; rr(c,14,fy+6,68,30,6);c.fillStyle='#5A3A2E';c.fill();rr(c,19,fy+10,58,22,4);c.fillStyle=lin(c,0,fy+10,0,fy+32,[[0,'#FFC07A'],[1,'#FF7E4E']]);c.fill();
  rr(c,22,fy+3,52,3,1.5);c.fillStyle='#EFE7DF';c.fill();
  c.fillStyle='rgba(255,255,255,.25)';c.fillRect(21,fy+12,26,2.2);
  // 윗면: 철판 + 손잡이 다이얼
  rr(c,16,-10,64,40,8);c.fillStyle='rgba(120,70,50,.12)';c.fill();
  [[26,4],[40,4]].forEach(function(q){ell(c,q[0],q[1],5,4);c.fillStyle='#6A4638';c.fill();ell(c,q[0]-1,q[1]-1,2,1.6);c.fillStyle='rgba(255,255,255,.4)';c.fill()});
  rr(c,52,-2,24,12,3);c.fillStyle='#4C5668';c.fill();rr(c,55,1,18,6,2);c.fillStyle='#9EE5C9';c.fill();
};
SPX.coffee4=function(c){
  box25(c,6,10,84,84,30,44,'#FFB3C1','#E0708A',12);
  var fy=10+84-30-44;
  rr(c,18,fy+6,60,32,6);c.fillStyle='#3E3440';c.fill(); // 추출구 공간
  rr(c,40,fy+8,16,8,2);c.fillStyle='#AEB9C8';c.fill();
  rr(c,38,fy+22,20,14,4);c.fillStyle='#FFFFFF';c.fill();ell(c,48,fy+22,9,2.6);c.fillStyle='#9A643E';c.fill();
  rr(c,16,fy+38,64,5,2);c.fillStyle='#C9D2DE';c.fill();
  // 윗면: 원두 호퍼 + 화면
  ell(c,32,-6,14,8);c.fillStyle='rgba(80,40,50,.15)';c.fill();
  c.beginPath();c.moveTo(20,-6);c.lineTo(23,-30);c.lineTo(41,-30);c.lineTo(44,-6);c.closePath();c.fillStyle='rgba(225,240,250,.85)';c.fill();
  ell(c,32,-30,9,3.2);c.fillStyle='#C9D7E2';c.fill();
  [[27,-12],[33,-15],[37,-10],[30,-19]].forEach(function(q){ell(c,q[0],q[1],2.6,1.8,.5);c.fillStyle='#6E4732';c.fill()});
  rr(c,54,-14,24,14,3);c.fillStyle='#4C5668';c.fill();rr(c,57,-11,18,8,2);c.fillStyle='#9EE5C9';c.fill();
};
SPX.mixer4=function(c){
  box25(c,6,40,84,54,12,20,'#C4EEE1','#6FBFA6',12);
  // 볼 (윗면에 놓인 원통: 윗면 타원 + 몸통)
  var bx=40,by=48;
  c.save();c.filter='blur(3px)';ell(c,bx+4,by+12,26,8);c.fillStyle='rgba(40,70,60,.22)';c.fill();c.restore();
  c.beginPath();c.moveTo(bx-25,by-18);c.quadraticCurveTo(bx-24,by+12,bx,by+13);c.quadraticCurveTo(bx+24,by+12,bx+25,by-18);c.closePath();c.fillStyle=lin(c,bx-25,0,bx+25,0,[[0,'#FFFFFF'],[.45,'#E3E9F0'],[1,'#A9B6C6']]);c.fill();
  ell(c,bx,by-18,25,9);c.fillStyle='#C9D2DE';c.fill();ell(c,bx,by-17.5,22,7.5);c.fillStyle=rad(c,bx,by-17,22,[[0,'#FFF8E8'],[1,'#EFD9B4']],bx-6,by-21);c.fill();
  // 기둥 + 머리 (입체 원기둥)
  rr(c,70,-14,16,66,8);c.fillStyle=lin(c,70,0,86,0,[[0,'#C8F3E6'],[.5,'#9ADFC9'],[1,'#68B89E']]);c.fill();
  rr(c,28,-28,60,22,11);c.fillStyle=lin(c,0,-28,0,-6,[[0,'#D2F6EB'],[1,'#7FCDB5']]);c.fill();
  ell(c,40,-22,10,3);c.fillStyle='rgba(255,255,255,.4)';c.fill();
  c.strokeStyle='#AEB9C8';c.lineWidth=3;c.lineCap='round';c.beginPath();c.moveTo(bx,-6);c.lineTo(bx,by-24);c.quadraticCurveTo(bx+7,by-21,bx,by-18);c.stroke();
};
// ---- 크리스마스 추가 후보 (입체) ----
OB.ginger=function(c){shadow(c,13);c.save();c.translate(24,26);c.fillStyle=rad(c,0,-4,20,[[0,'#E3A867'],[1,'#B9743A']],-4,-8);
 ell(c,0,-13,7.5,7);c.fill();rr(c,-7,-7,14,18,5);c.fill();rr(c,-15,-6,30,7,3.5);c.fill();rr(c,-8,8,6,12,3);c.fill();rr(c,2,8,6,12,3);c.fill();
 c.strokeStyle='#FFFFFF';c.lineWidth=1.3;c.lineCap='round';[[-13,-2.5,-10,-2.5],[10,-2.5,13,-2.5],[-6,17,-4,17],[4,17,6,17]].forEach(function(l){c.beginPath();c.moveTo(l[0],l[1]);c.lineTo(l[2],l[3]);c.stroke()});
 c.fillStyle='#3B2A22';ell(c,-2.6,-14,1.2,1.4);c.fill();ell(c,2.6,-14,1.2,1.4);c.fill();
 c.fillStyle='#F2484D';ell(c,0,-3,1.6,1.6);c.fill();c.fillStyle='#7ED37A';ell(c,0,2,1.6,1.6);c.fill();c.restore()};
OB.cocoa=function(c){shadow(c,14);rr(c,11,14,26,28,7);c.fillStyle=lin(c,11,0,37,0,[[0,'#FF8A8A'],[1,'#D94650']]);c.fill();
 c.beginPath();c.arc(37,26,6,-1.3,1.3);c.strokeStyle='#D94650';c.lineWidth=3.4;c.stroke();
 ell(c,24,14,13,4.5);c.fillStyle='#F7D7D7';c.fill();ell(c,24,14,11,3.4);c.fillStyle='#7A4B30';c.fill();
 c.fillStyle='#FFFFFF';ell(c,20,12,4,2.6);c.fill();ell(c,27,12.5,3.6,2.4);c.fill();ell(c,23.5,9.6,3.4,2.4);c.fill();
 c.fillStyle='#FFFFFF';c.fillRect(11,26,26,3)};
OB.wreath=function(c){shadow(c,13);rr(c,21,30,6,12,2);c.fillStyle='#B07A44';c.fill();ell(c,24,42,9,2.6);c.fillStyle='#9A6838';c.fill();
 c.save();c.translate(24,18);for(var i=0;i<14;i++){var a=i/14*6.283;ell(c,Math.cos(a)*11,Math.sin(a)*11,5.5,4.5,a);c.fillStyle=i%2?'#3E9A5A':'#57B871';c.fill()}
 [[0.6,'#F2484D'],[2.2,'#FFD45C'],[3.8,'#F2484D'],[5.2,'#FFD45C']].forEach(function(q){ell(c,Math.cos(q[0])*11,Math.sin(q[0])*11,2,2);c.fillStyle=q[1];c.fill()});
 c.restore();c.fillStyle='#F2484D';ell(c,20,30,4,2.8,-.5);c.fill();ell(c,28,30,4,2.8,.5);c.fill();ell(c,24,30,2,2);c.fill()};
OB.canes=function(c){shadow(c,13);[-6,0,6].forEach(function(dx,i){c.save();c.translate(24+dx,0);c.rotate((i-1)*0.12);c.lineWidth=4;c.lineCap='round';c.strokeStyle='#FFFFFF';c.beginPath();c.moveTo(0,30);c.lineTo(0,4);c.arc(4,4,4,Math.PI,0);c.stroke();c.setLineDash([3,3]);c.strokeStyle='#F2484D';c.stroke();c.setLineDash([]);c.restore()});
 rr(c,12,24,24,18,5);c.fillStyle=lin(c,12,0,36,0,[[0,'#9EDBA8'],[1,'#5DB06E']]);c.fill();ell(c,24,24,12,3.4);c.fillStyle='#BFEAC6';c.fill()};
OB.globe=function(c){shadow(c,14);rr(c,13,34,22,9,3);c.fillStyle=lin(c,0,34,0,43,[[0,'#C98A4C'],[1,'#8E5A30']]);c.fill();
 ell(c,24,20,14,14);c.fillStyle='rgba(210,235,255,.55)';c.fill();
 c.save();ell(c,24,20,14,14);c.clip();ell(c,24,32,14,6);c.fillStyle='#FFFFFF';c.fill();c.beginPath();c.moveTo(24,10);c.lineTo(30,26);c.lineTo(18,26);c.closePath();c.fillStyle='#4FA35A';c.fill();
 c.fillStyle='#FFFFFF';[[16,14],[30,12],[20,20],[32,22],[26,8]].forEach(function(q){ell(c,q[0],q[1],1,1);c.fill()});c.restore();
 ell(c,24,20,14,14);c.strokeStyle='rgba(255,255,255,.8)';c.lineWidth=1.2;c.stroke();ell(c,18,13,3,5,-.5);c.fillStyle='rgba(255,255,255,.55)';c.fill()};
// 선물 상자 (2.5D 상자 + 리본: 윗면 십자 + 앞면 세로 띠 + 나비 리본)
function gift(c,top,front,rib){cube(c,top,front);
 var y0=-8,yF=47.4-15-8; // 윗면 위쪽 ~ 앞면 시작
 c.fillStyle=rib;c.fillRect(21.5,y0+1,5,yF-y0-1);c.fillRect(1,y0+(yF-y0)/2-2.5,46,5);
 c.fillStyle=sh(rib,-.18);c.fillRect(21.5,yF,5,15);
 c.fillStyle='rgba(255,255,255,.35)';c.fillRect(22,y0+1,1.4,yF-y0-1);
 c.fillStyle=rib;ell(c,18.5,y0+(yF-y0)/2-5,6,4,-.5);c.fill();ell(c,29.5,y0+(yF-y0)/2-5,6,4,.5);c.fill();
 c.fillStyle=sh(rib,-.2);ell(c,24,y0+(yF-y0)/2-3,2.8,2.8);c.fill();
 c.strokeStyle=sh(rib,-.25);c.lineWidth=.8;ell(c,18.5,y0+(yF-y0)/2-5,6,4,-.5);c.stroke();ell(c,29.5,y0+(yF-y0)/2-5,6,4,.5);c.stroke();}

// ===== 세 맵 추가 그림 (2.5D: 윗면+앞면, 빛 왼쪽 위, 그림자 오른쪽 아래) =====
// ---- 입체 물건 후보 ----
OB.mug=function(c){shadow(c,12);rr(c,13,16,22,26,6);c.fillStyle=lin(c,13,0,35,0,[[0,'#FFFFFF'],[1,'#D9E2EC']]);c.fill();
 c.beginPath();c.arc(35,28,6,-1.3,1.3);c.strokeStyle='#D9E2EC';c.lineWidth=3.4;c.stroke();
 ell(c,24,16,11,3.8);c.fillStyle='#E8EEF4';c.fill();ell(c,24,16,9,2.8);c.fillStyle='#8A5A3C';c.fill();
 rr(c,17,26,14,6,3);c.fillStyle='#7FB8FF';c.fill()};
OB.calendar=function(c){shadow(c,14);c.beginPath();c.moveTo(9,42);c.lineTo(15,6);c.lineTo(33,6);c.lineTo(39,42);c.closePath();c.fillStyle=lin(c,0,6,0,42,[[0,'#9AA6B8'],[1,'#6E7B90']]);c.fill();
 rr(c,13,10,22,28,3);c.fillStyle='#FFFFFF';c.fill();rr(c,13,10,22,8,3);c.fillStyle='#FF7A7A';c.fill();
 c.fillStyle='#C9D2DE';for(var r=0;r<3;r++)for(var k=0;k<4;k++){rr(c,15.5+k*4.6,21+r*5,3.2,3.2,.8);c.fill()}
 c.fillStyle='#FF7A7A';rr(c,20.1,26,3.2,3.2,.8);c.fill();[17,31].forEach(function(x){rr(c,x-1.2,7,2.4,5,1.2);c.fillStyle='#4C5668';c.fill()})};
OB.trash=function(c){shadow(c,13);c.beginPath();c.moveTo(11,12);c.lineTo(37,12);c.lineTo(34,42);c.quadraticCurveTo(24,44.5,14,42);c.closePath();c.fillStyle=lin(c,11,0,37,0,[[0,'#BEE8C8'],[1,'#72BE86']]);c.fill();
 c.fillStyle='rgba(255,255,255,.3)';[18,24,30].forEach(function(x){c.fillRect(x-1,16,2,24)});
 ell(c,24,12,13,4.4);c.fillStyle='#8ED09E';c.fill();ell(c,24,12,11,3.2);c.fillStyle='#3E6A4C';c.fill();
 c.save();c.translate(26,8);c.rotate(.3);rr(c,-6,-5,12,9,2);c.fillStyle='#FFFFFF';c.fill();c.restore()};
OB.lamp=function(c){shadow(c,12);ell(c,22,40,10,3.6);c.fillStyle='#4C5668';c.fill();ell(c,22,39,10,3.2);c.fillStyle='#69758A';c.fill();
 c.strokeStyle='#5A6478';c.lineWidth=2.6;c.lineCap='round';c.beginPath();c.moveTo(22,38);c.lineTo(17,20);c.lineTo(28,8);c.stroke();
 c.save();c.translate(31,10);c.rotate(.6);c.beginPath();c.moveTo(-8,-3);c.lineTo(8,-3);c.lineTo(5,7);c.lineTo(-5,7);c.closePath();c.fillStyle=lin(c,-8,0,8,0,[[0,'#FFE38A'],[1,'#F2B53A']]);c.fill();c.restore();
 c.save();c.globalAlpha=.25;c.beginPath();c.moveTo(30,16);c.lineTo(44,38);c.lineTo(26,40);c.closePath();c.fillStyle='#FFF3B0';c.fill();c.restore()};
OB.banana=function(c){shadow(c,15);[[-7,.5],[0,0],[7,-.5]].forEach(function(q,i){c.save();c.translate(24+q[0],28);c.rotate(q[1]);c.beginPath();c.moveTo(0,-20);c.quadraticCurveTo(10,-4,2,14);c.quadraticCurveTo(-1,15,-3,13);c.quadraticCurveTo(4,-2,-3,-19);c.closePath();c.fillStyle=lin(c,-4,0,8,0,[[0,'#FFF0A0'],[1,'#F2C53D']]);c.fill();c.restore()});
 rr(c,21,4,6,7,2);c.fillStyle='#7A8F3C';c.fill()};
OB.pineapple=function(c){shadow(c,13);ell(c,24,29,11,14);c.fillStyle=rad(c,24,29,15,[[0,'#FFD966'],[1,'#E09A2A']],20,24);c.fill();
 c.save();ell(c,24,29,11,14);c.clip();c.strokeStyle='rgba(160,95,20,.45)';c.lineWidth=1.1;for(var i=-3;i<=3;i++){c.beginPath();c.moveTo(13+i*6,15);c.lineTo(35+i*6,43);c.stroke();c.beginPath();c.moveTo(35-i*6,15);c.lineTo(13-i*6,43);c.stroke()}c.restore();
 [[-7,-.6],[0,0],[7,.6],[-3.5,-.3],[3.5,.3]].forEach(function(q){c.save();c.translate(24,16);c.rotate(q[1]);ell(c,0,-8,2.6,9);c.fillStyle='#4FA35A';c.fill();c.restore()})};
OB.chips=function(c){shadow(c,14);c.beginPath();c.moveTo(11,8);c.lineTo(37,8);c.quadraticCurveTo(40,25,37,42);c.lineTo(11,42);c.quadraticCurveTo(8,25,11,8);c.closePath();c.fillStyle=lin(c,10,0,38,0,[[0,'#8FD0FF'],[1,'#4E9FE0']]);c.fill();
 c.fillStyle='rgba(255,255,255,.85)';for(var i=0;i<7;i++){c.fillRect(11.5+i*3.7,6,1.8,4)}
 ell(c,24,25,8,7);c.fillStyle='#FFD45C';c.fill();ell(c,22,23,3,2,-.4);c.fillStyle='rgba(255,255,255,.5)';c.fill();
 c.fillStyle='rgba(255,255,255,.25)';c.fillRect(14,10,3,30)};
OB.croissant=function(c){shadow(c,17);ell(c,24,36,18,6);c.fillStyle='#FFFFFF';c.fill();
 c.beginPath();c.moveTo(6,30);c.quadraticCurveTo(10,10,24,10);c.quadraticCurveTo(38,10,42,30);c.quadraticCurveTo(34,24,24,25);c.quadraticCurveTo(14,24,6,30);c.closePath();
 c.fillStyle=rad(c,24,18,20,[[0,'#F9D08C'],[.7,'#E09C52'],[1,'#B8702F']],20,14);c.fill();
 c.strokeStyle='rgba(255,235,190,.85)';c.lineWidth=1.6;[14,20,28,34].forEach(function(x){c.beginPath();c.moveTo(x-2,13);c.quadraticCurveTo(x+1,19,x-1,25);c.stroke()})};
OB.teapot=function(c){shadow(c,15);ell(c,22,28,14,13);c.fillStyle=rad(c,22,28,15,[[0,'#FFFFFF'],[1,'#BFDDF0']],18,22);c.fill();
 c.beginPath();c.moveTo(34,28);c.quadraticCurveTo(42,24,44,14);c.lineTo(41,14);c.quadraticCurveTo(39,22,33,24);c.closePath();c.fillStyle='#BFDDF0';c.fill();
 c.beginPath();c.arc(8,27,6,1.6,4.7);c.strokeStyle='#BFDDF0';c.lineWidth=3;c.stroke();
 ell(c,22,16,8,3);c.fillStyle='#A9CDE6';c.fill();ell(c,22,12,3,2.4);c.fillStyle='#FF9AAE';c.fill();
 c.fillStyle='#FF9AAE';ell(c,22,30,4,3.4);c.fill()};
OB.donut=function(c){shadow(c,16);ell(c,24,36,18,6);c.fillStyle='#FFFFFF';c.fill();
 ell(c,24,28,16,9);c.fillStyle=lin(c,0,19,0,37,[[0,'#F2C489'],[1,'#C98A4C']]);c.fill();
 ell(c,24,25,15,8);c.fillStyle=rad(c,24,25,15,[[0,'#C99A7A'],[1,'#7A4B30']],20,21);c.fill();
 ell(c,24,25,5,2.6);c.fillStyle='#E2B17A';c.fill();ell(c,24,26,4,1.8);c.fillStyle='#FFFFFF';c.fill();
 [['#FFFFFF',15,23,.4],['#FFE066',32,22,-.6],['#FF9AAE',19,29,1.1],['#8FD3FF',30,29,.2]].forEach(function(q){c.save();c.translate(q[1],q[2]);c.rotate(q[3]);rr(c,-2.2,-.8,4.4,1.6,.8);c.fillStyle=q[0];c.fill();c.restore()})};

// ---- 2x2 장치 (원점 = 2x2 왼쪽 위, 96x96, 바닥 = 94 근처) ----
SPX.copier4=function(c){box25(c,4,44,88,74,24,36,'#F4F6F9','#AAB6C6',12); // 몸체 top 20..58, front 58..94
 var fy=58;[fy+6,fy+19].forEach(function(y){rr(c,12,y,72,10,3);c.fillStyle='#E5EAF0';c.fill();rr(c,40,y+3,16,3,1.5);c.fillStyle='#9AA6B8';c.fill()});
 rr(c,10,2,76,26,9);c.fillStyle=lin(c,0,2,0,28,[[0,'#FFFFFF'],[1,'#DCE3EC']]);c.fill(); // 스캐너 덮개
 rr(c,14,30,40,6,2);c.fillStyle='#C9D2DE';c.fill();
 rr(c,58,30,26,16,4);c.fillStyle='#4C5668';c.fill();rr(c,61,33,20,8,2);c.fillStyle='#9EE5C9';c.fill();
 rr(c,16,40,30,10,2);c.fillStyle='#FFFFFF';c.fill()};
SPX.dispenser4=function(c){box25(c,14,50,68,68,14,40,'#FFFFFF','#B9C7D8',12); // 몸체 top 36..64, front 64..94?
 var fy=50+68-14-40;rr(c,26,fy+6,44,20,5);c.fillStyle='#E5EAF0';c.fill();
 ell(c,38,fy+12,3,3);c.fillStyle='#FF6B6B';c.fill();ell(c,58,fy+12,3,3);c.fillStyle='#5AB6F0';c.fill();rr(c,34,fy+20,28,4,2);c.fillStyle='#C9D2DE';c.fill();
 // 큰 생수통
 c.beginPath();c.moveTo(24,46);c.lineTo(24,4);c.quadraticCurveTo(26,-10,48,-11);c.quadraticCurveTo(70,-10,72,4);c.lineTo(72,46);c.closePath();
 c.fillStyle=lin(c,24,0,72,0,[[0,'rgba(190,230,252,.97)'],[1,'rgba(95,170,230,.97)']]);c.fill();
 c.fillStyle='rgba(255,255,255,.35)';[8,22,36].forEach(function(y){c.fillRect(24,y,48,2.4)});
 rr(c,30,-4,7,46,3.5);c.fillStyle='rgba(255,255,255,.55)';c.fill();ell(c,48,-10,14,4);c.fillStyle='rgba(150,205,240,1)';c.fill()};
SPX.plant4=function(c){c.save();c.filter='blur(4px)';ell(c,54,90,34,9);c.fillStyle='rgba(40,60,40,.22)';c.fill();c.restore();
 box25(c,18,56,60,44,10,22,'#FFC1A9','#D97C60',12);ell(c,48,52,24,7);c.fillStyle='#8A5A3C';c.fill();
 [[-24,30,-.8,'#5FBF74'],[24,30,.8,'#4FAF68'],[-14,14,-.4,'#6CCB80'],[14,14,.4,'#5FBF74'],[0,4,0,'#7ED891'],[-28,48,-1.1,'#4FAF68'],[28,48,1.1,'#5FBF74']].forEach(function(q){c.save();c.translate(48+q[0]*.5,52);c.rotate(q[2]);ell(c,0,-q[1]*.5-16,11,22);c.fillStyle=lin(c,0,-60,0,0,[[0,'#A3E4A8'],[1,q[3]]]);c.fill();c.strokeStyle='rgba(255,255,255,.35)';c.lineWidth=1.2;c.beginPath();c.moveTo(0,-q[1]*.5+4);c.lineTo(0,-q[1]*.5-34);c.stroke();c.restore()})};
SPX.fridge4=function(c){box25(c,6,62,84,74,40,48,'#FFFFFF','#B9C7D8',12); // 키 큰 냉장고: top -?
 var y0=62-40,fy=62+74-40-48;
 rr(c,12,fy+3,72,42,5);c.fillStyle='rgba(185,228,255,.85)';c.fill();
 [[fy+8,'#FF6B6B'],[fy+20,'#7ED37A'],[fy+32,'#FFC94A']].forEach(function(r){for(var i=0;i<8;i++){rr(c,16+i*8.4,r[0],6,10,2);c.fillStyle=r[1];c.fill()}c.fillStyle='rgba(255,255,255,.85)';c.fillRect(12,r[0]+11,72,1.5)});
 c.fillStyle='rgba(255,255,255,.35)';c.beginPath();c.moveTo(12,fy+3);c.lineTo(30,fy+3);c.lineTo(12,fy+30);c.closePath();c.fill();
 rr(c,16,y0+6,64,10,4);c.fillStyle='#7FC6F2';c.fill();ell(c,48,y0+11,10,3);c.fillStyle='rgba(255,255,255,.8)';c.fill()};
SPX.soda4=function(c){box25(c,10,58,76,70,34,48,'#FF9AA6','#D95B6C',12);
 var y0=58-34,fy=58+70-34-48;
 rr(c,18,fy+5,44,30,5);c.fillStyle='#3E3440';c.fill();[0,1,2].forEach(function(i){rr(c,22+i*13,fy+9,9,20,3);c.fillStyle=['#7ED37A','#5AB6F0','#FFC94A'][i];c.fill();ell(c,26.5+i*13,fy+9,4.5,1.6);c.fillStyle='#E6EBF0';c.fill()});
 rr(c,66,fy+8,14,22,3);c.fillStyle='#4C5668';c.fill();rr(c,69,fy+11,8,5,1.5);c.fillStyle='#9EE5C9';c.fill();rr(c,70,fy+20,6,6,1.5);c.fillStyle='#C9D2DE';c.fill();
 ell(c,48,y0+12,20,6);c.fillStyle='rgba(255,255,255,.35)';c.fill();
 c.beginPath();c.arc(48,y0+6,10,Math.PI,0);c.fillStyle='rgba(255,255,255,.9)';c.fill();ell(c,48,y0+6,10,3);c.fillStyle='#FFD3D9';c.fill()};
SPX.checkout4=function(c){box25(c,4,52,88,62,14,30,'#F4F6F9','#E06F7E',12);
 var y0=52-14;rr(c,10,y0+4,46,20,4);c.fillStyle='#3E4656';c.fill();c.fillStyle='#55606F';[0,1,2].forEach(function(i){c.fillRect(12,y0+8+i*5,42,2)});
 rr(c,62,y0-18,26,20,4);c.fillStyle='#4C5668';c.fill();rr(c,64.5,y0-15.5,21,12,2);c.fillStyle='#9EE5C9';c.fill();rr(c,70,y0+2,10,8,2);c.fillStyle='#8A94A6';c.fill();
 rr(c,64,y0+12,22,10,3);c.fillStyle='#FFFFFF';c.fill()};

// ---- 가운데 3x3 조형물 (원점 = 3x3 왼쪽 위, 144x144) ----
SPX.meeting=function(c){c.save();c.filter='blur(5px)';rr(c,18,96,116,34,16);c.fillStyle='rgba(40,50,70,.22)';c.fill();c.restore();
 // 의자 (뒤쪽)
 [[40,20],[72,16],[104,20]].forEach(function(q){rr(c,q[0]-12,q[1],24,26,8);c.fillStyle=lin(c,0,q[1],0,q[1]+26,[[0,'#B7A3EC'],[1,'#8A72CF']]);c.fill()});
 box25(c,12,48,120,80,14,22,'#F3DDBF','#B98A5C',26); // 타원형 회의 테이블 (윗면 34..92, 앞면 92..114)
 rr(c,46,56,52,26,8);c.fillStyle='#E9CFAA';c.fill();
 rr(c,56,52,32,22,3);c.fillStyle='#4C5668';c.fill();rr(c,58,54,28,15,2);c.fillStyle='#9FE0FF';c.fill(); // 노트북
 [[30,60],[112,62]].forEach(function(q){ell(c,q[0],q[1],7,4.4);c.fillStyle='#FFFFFF';c.fill();ell(c,q[0],q[1]-.6,5,2.8);c.fillStyle='#9A643E';c.fill()});
 rr(c,94,72,22,14,2);c.fillStyle='#FFFFFF';c.fill();rr(c,28,74,20,13,2);c.fillStyle='#FFE7A6';c.fill();
 // 앞쪽 의자
 [[44,112],[100,112]].forEach(function(q){rr(c,q[0]-13,q[1],26,22,8);c.fillStyle=lin(c,0,q[1],0,q[1]+22,[[0,'#A28CE0'],[1,'#7C64C2']]);c.fill();rr(c,q[0]-13,q[1]+16,26,10,5);c.fillStyle='#6E58B3';c.fill()})};
SPX.island=function(c){c.save();c.filter='blur(5px)';rr(c,16,100,120,32,16);c.fillStyle='rgba(60,40,20,.22)';c.fill();c.restore();
 box25(c,10,46,124,90,10,30,'#F3D7AE','#A87442',20); // 윗면 36..96, 앞면 96..126
 c.fillStyle='rgba(255,230,190,.35)';c.fillRect(16,110,112,2);
 // 칸마다 과일 무더기 (2x2 구역) — 사과/오렌지/수박/포도
 var piles=[[38,52,'#FF6B63','#D63A35',7],[106,52,'#FFB547','#E8861E',7],[38,82,'#8EDB79','#3E9A45',10],[106,82,'#B58CE8','#7E57C2',5]];
 piles.forEach(function(p){rr(c,p[0]-26,p[1]-14,52,26,8);c.fillStyle='rgba(150,100,55,.2)';c.fill();
  var pts=p[4]>9?[[-10,0],[10,0]]:p[4]<6?[[-12,2],[-6,-4],[0,2],[6,-4],[12,2],[-3,-9],[3,-9]]:[[-14,3],[-4,3],[6,3],[16,3],[-9,-5],[1,-5],[11,-5]];
  pts.forEach(function(q){ell(c,p[0]+q[0],p[1]+q[1],p[4],p[4]*.92);c.fillStyle=rad(c,p[0]+q[0],p[1]+q[1],p[4]+1,[[0,p[2]],[1,p[3]]],p[0]+q[0]-2,p[1]+q[1]-2);c.fill()})});
 // 가운데 기둥 + 둥근 차양
 rr(c,68,-4,8,50,3);c.fillStyle='#C99B6E';c.fill();
 c.beginPath();c.moveTo(72,-34);c.quadraticCurveTo(118,-20,124,2);c.lineTo(20,2);c.quadraticCurveTo(26,-20,72,-34);c.closePath();c.fillStyle='#FFFFFF';c.fill();
 c.save();c.clip();for(var i=0;i<8;i++){c.beginPath();c.moveTo(72,-34);c.lineTo(20+i*13,2);c.lineTo(20+i*13+6.5,2);c.closePath();c.fillStyle='#7ED37A';c.fill()}c.restore();
 for(i=0;i<8;i++){c.beginPath();c.arc(23.25+i*13,2,6.5,0,Math.PI);c.fillStyle=i%2?'#FFFFFF':'#7ED37A';c.fill()}};
SPX.bigcup=function(c){BIG(c)};
function BIG(c){c.save();c.filter='blur(4px)';ell(c,72,136,58,12);c.fillStyle='rgba(60,40,30,.2)';c.fill();c.restore();rr(c,20,112,104,28,10);c.fillStyle='#C99B6E';c.fill();rr(c,16,104,112,16,8);c.fillStyle='#F2D6AE';c.fill();c.beginPath();c.moveTo(34,40);c.lineTo(110,40);c.lineTo(102,108);c.quadraticCurveTo(72,116,42,108);c.closePath();c.fillStyle=lin(c,34,0,110,0,[[0,'#FFFFFF'],[1,'#E9DDD3']]);c.fill();c.beginPath();c.arc(112,70,16,-1.2,1.2);c.strokeStyle='#F0E6DD';c.lineWidth=8;c.stroke();ell(c,72,40,38,10);c.fillStyle='#F4ECE4';c.fill();ell(c,72,41,32,7.5);c.fillStyle='#A86D45';c.fill();c.beginPath();c.moveTo(72,46);c.bezierCurveTo(60,36,64,32,72,38);c.bezierCurveTo(80,32,84,36,72,46);c.fillStyle='#F6E3CC';c.fill();c.strokeStyle='rgba(255,255,255,.7)';c.lineWidth=3;c.lineCap='round';[[58,20],[72,12],[86,20]].forEach(function(q){c.beginPath();c.moveTo(q[0],32);c.quadraticCurveTo(q[0]-6,q[1]+8,q[0],q[1]);c.stroke()});ell(c,48,70,4,16,.1);c.fillStyle='rgba(255,255,255,.6)';c.fill()}
SPX.whiteboard=function(c){ // 2칸 화이트보드 (바퀴 달린 스탠드, 판은 정면 + 윗 테두리 두께)
 c.save();c.filter='blur(3px)';rr(c,10,38,84,10,5);c.fillStyle='rgba(40,50,70,.2)';c.fill();c.restore();
 c.strokeStyle='#8FA0B5';c.lineWidth=3;c.lineCap='round';[[14,8,10,40],[82,8,86,40]].forEach(function(l){c.beginPath();c.moveTo(l[0],l[1]);c.lineTo(l[2],l[3]);c.stroke()});
 c.beginPath();c.moveTo(6,40);c.lineTo(18,40);c.moveTo(78,40);c.lineTo(90,40);c.stroke();
 [[7,42],[17,42],[79,42],[89,42]].forEach(function(q){ell(c,q[0],q[1],2.6,2.6);c.fillStyle='#4A5468';c.fill()});
 rr(c,4,-22,88,4,2);c.fillStyle='#C9D2DE';c.fill(); // 윗 테두리(두께)
 rr(c,4,-20,88,44,4);c.fillStyle='#AAB6C6';c.fill();rr(c,7,-17,82,38,2.5);c.fillStyle=lin(c,7,-17,60,21,[[0,'#FFFFFF'],[1,'#EEF2F6']]);c.fill();
 c.lineWidth=2;c.strokeStyle='#5DA5EE';c.beginPath();c.moveTo(14,-8);c.quadraticCurveTo(24,-14,34,-8);c.quadraticCurveTo(44,-2,52,-8);c.stroke();
 c.strokeStyle='#F2484D';c.beginPath();c.moveTo(14,4);c.lineTo(28,4);c.moveTo(14,10);c.lineTo(36,10);c.stroke();
 c.strokeStyle='#54AA64';c.beginPath();c.arc(44,6,5,0,6.283);c.stroke();
 c.save();c.translate(70,-4);c.rotate(.06);rr(c,-8,-8,16,15,1.5);c.fillStyle='#FFE680';c.fill();c.restore();
 rr(c,10,21,76,4,2);c.fillStyle='#C9D2DE';c.fill();[[24,'#F2484D'],[32,'#5DA5EE'],[40,'#3B4250']].forEach(function(m){rr(c,m[0],19,7,2.4,1.2);c.fillStyle=m[1];c.fill()});
};
OB.ctable=function(c){ // 카페 원형 테이블 (대리석 상판 + 금색 다리 + 작은 꽃병)
 shadow(c,13);ell(c,24,42,9,2.8);c.fillStyle='#C9A24A';c.fill();rr(c,22.5,22,3,20,1.5);c.fillStyle=lin(c,22,0,26,0,[[0,'#F2D27A'],[1,'#B88A2E']]);c.fill();
 ell(c,24,22,17,6.4);c.fillStyle='#D9CFC6';c.fill();ell(c,24,20.6,17,6.2);c.fillStyle=rad(c,24,20,17,[[0,'#FFFFFF'],[1,'#EFE9E4']],18,17);c.fill();
 c.strokeStyle='rgba(190,175,165,.5)';c.lineWidth=.7;c.beginPath();c.moveTo(12,20);c.quadraticCurveTo(20,18,26,22);c.stroke();
 rr(c,26,10,6,9,2.5);c.fillStyle='rgba(190,225,245,.9)';c.fill();c.strokeStyle='#5DA05A';c.lineWidth=1.2;c.beginPath();c.moveTo(29,10);c.lineTo(28,2);c.stroke();
 ell(c,28,1,3,2.6);c.fillStyle='#FF9AAE';c.fill();ell(c,16,19,4,2);c.fillStyle='#FFFFFF';c.fill();ell(c,16,18.6,2.6,1.2);c.fillStyle='#9A643E';c.fill()};
OB.cchair=function(c){ // 카페 의자 (민트 비스트로 의자)
 shadow(c,12);c.strokeStyle='#7FBFAE';c.lineWidth=2.2;c.lineCap='round';
 [[14,30,12,43],[34,30,36,43],[18,32,19,41],[30,32,29,41]].forEach(function(l){c.beginPath();c.moveTo(l[0],l[1]);c.lineTo(l[2],l[3]);c.stroke()});
 ell(c,24,30,12,4.6);c.fillStyle='#7FC9B4';c.fill();ell(c,24,28.6,12,4.4);c.fillStyle=rad(c,24,28,12,[[0,'#D3F4EA'],[1,'#9EDCCB']],20,26);c.fill();
 c.lineWidth=2.4;c.strokeStyle='#8ED3C0';c.beginPath();c.moveTo(14,28);c.quadraticCurveTo(13,8,24,6);c.quadraticCurveTo(35,8,34,28);c.stroke();
 c.lineWidth=1.6;[19,24,29].forEach(function(x){c.beginPath();c.moveTo(x,27);c.lineTo(x,8+(x===24?0:1.5));c.stroke()})};

  // ---------------- 등록표: 게임 종류 이름 → 그리기 함수 ----------------
  // 입체 물건: 1.3배 + 옆으로 조금 더 넓게(통실통실, 높이는 그대로) — PROP_SX
  var PROP_SX = (function () { try { var q = typeof location !== 'undefined' ? location.search : ''; if (/[?&]plump=0/.test(q)) return 1; var m = /[?&]sx=([\d.]+)/.exec(q); return m ? +m[1] : 1.1; } catch (e) { return 1.1; } })();
  function big(f, kx) { return function (c) { c.save(); c.translate(24, 46); c.scale(1.3 * PROP_SX * (kx || 1), 1.3); c.translate(-24, -46); f(c); c.restore(); }; } // kx: 주둥이·손잡이로 옆 칸까지 넘치는 물건만 살짝 좁게
  function boxOf(top, front) { return function (c) { cube(c, top, front); }; }
  function giftOf(top, front, rib) { return function (c) { gift(c, top, front, rib); }; }
  var BLOCKS = {
    // 상자 (그림 없음)
    box_white: boxOf('#FFFFFF', '#B7C3D2'), box_kraft: boxOf('#E3BD8C', '#B08050'), box_blue: boxOf('#A9CBF2', '#6F9FD8'), box_yellow: boxOf('#FFE7A6', '#E2B653'),
    box_yellow2: boxOf('#FFE08A', '#E3A93E'), box_kraft2: boxOf('#E9C496', '#B38352'), box_green: boxOf('#CDEBB8', '#82BE6E'), box_cream: boxOf('#FFF6E2', '#DCC59E'),
    box_pink: boxOf('#FFD3DE', '#E89AB0'), box_wood: boxOf('#F2D6AE', '#C2935F'), box_lilac: boxOf('#E5DAF5', '#AE96D6'), box_brown: boxOf('#DDBB94', '#A0703F'),
    xm_snowbox: boxOf('#FFFFFF', '#B3CCE6'),
    xm_gift_red: giftOf('#FF8F96', '#DE5A64', '#FFE07A'), xm_gift_green: giftOf('#9EDBA8', '#5DB06E', '#FFFFFF'), xm_gift_blue: giftOf('#A9D3F0', '#6FA8D6', '#FF8FA8'),
    // 부서지는 입체 물건
    of_monitor: big(OB.monitor), of_jug: big(OB.jug), of_plant: big(OB.plant), of_binder: big(OB.binder),
    of_mug: big(OB.mug), of_calendar: big(OB.calendar), of_trash: big(OB.trash), of_lamp: big(OB.lamp),
    mt_melon: big(OB.melon), mt_cans: big(OB.soda), mt_carton: big(OB.carton), mt_bread: big(OB.loafbag),
    mt_banana: big(OB.banana), mt_pineapple: big(OB.pineapple), mt_chips: big(OB.chips),
    cf_cake: big(OB.cake), cf_latte: big(OB.latte), cf_cream: big(OB.cream), cf_cupcake: big(OB.cupcake),
    cf_macaron: big(OB.macaron), cf_croissant: big(OB.croissant), cf_teapot: big(OB.teapot, 0.86), cf_donut: big(OB.donut),
    xm_house: big(OB.house), xm_ornament: big(OB.orn), xm_bell: big(OB.bell), xm_candle: big(OB.candle),
    xm_ginger: big(OB.ginger), xm_cocoa: big(OB.cocoa, 0.92), xm_wreath: big(OB.wreath), xm_globe: big(OB.globe),
    // 밀 수 있는 물건
    officechair: big(OB.chair), drawer: big(OB.drawer), mt_rice: big(OB.rice), mt_basket: big(OB.basket),
    cf_flour: big(OB.flour), cf_milkcan: big(OB.milk), cf_chair: big(OB.cchair), xm_snowman: big(OB.snowman), xm_sack: big(OB.sack),
    // 고정 1칸
    xm_reindeer: big(SPX.deer)
  };
  // 크리스마스 트리 배치: 원본 그림(가지 폭 x 4~92, 화분 바닥 y 90)을 비율 유지 1.65배 → 3칸 폭(144px)을 꽉 채우고 가운데 정렬,
  // 화분 바닥은 3x3 그림 칸(144px)의 바닥에 맞춤. 별은 위로 약 1칸 솟음
  var TREE_TF = { sx: 1.65, sy: 1.65, tx: 72 - 48 * 1.65, ty: 141 - 90 * 1.65 };
  // 고정 가구 (원점 = 차지하는 칸들의 왼쪽 위). off: 그림을 아래로 내리는 양, h: 위로 솟는 높이(여유 공간)
  var FURN = {
    of_copier: { fn: SPX.copier4, off: 0, h: 20 }, of_dispenser: { fn: SPX.dispenser4, off: 0, h: 30 }, of_bigplant: { fn: SPX.plant4, off: 0, h: 50 },
    of_meeting: { fn: SPX.meeting, off: 0, h: 20 },
    mt_fridge: { fn: SPX.fridge4, off: 0, h: 20 }, mt_soda: { fn: SPX.soda4, off: 0, h: 20 }, mt_checkout: { fn: SPX.checkout4, off: 0, h: 20 },
    mt_island: { fn: SPX.island, off: 0, h: 50 },
    cf_mixer: { fn: SPX.mixer4, off: 12, h: 30 }, cf_oven: { fn: SPX.oven4, off: 25, h: 20 }, cf_coffee: { fn: SPX.coffee4, off: 30, h: 20 },
    cf_bigcup: { fn: SPX.bigcup, off: 0, h: 20 },
    xm_fireplace: { fn: SPX.fireplace, off: 40, h: 20 },
    xm_tree: { fn: function (c) { c.translate(TREE_TF.tx, TREE_TF.ty); c.scale(TREE_TF.sx, TREE_TF.sy); SPX.tree(c); }, off: 0, h: 70 },
    xm_reindeer: { fn: big(SPX.deer), off: 0, h: 30 }
  };
  // 여러 칸 위치 고정 구조물: 전체를 한 번에 그려 칸별로 잘라 씀 (칸마다 따로 부서짐)
  var CLUSTERS = {
    of_desk: { len: 2, fn: SPX.desk }, of_whiteboard: { len: 2, fn: SPX.whiteboard },
    mt_stand: { len: 3, fn: SPX.stand }, cf_table: { len: 1, fn: big(OB.ctable) }
  };
  // 바닥: 은은한 체크 + 가운데 5x5 깔개 (가운데 3x3 조형물 아래)
  var FLOOR = {
    office: { base: '#D5DEE6', rug: ['#B9C6E8', '#9AA9D6', '#DDE3F5'] },
    mart: { base: '#FFF1CC', rug: ['#BFE3A8', '#9CCB85', '#E6F4DA'] },
    cafe: { base: '#EED6B8', rug: ['#E9A9A0', '#D98C82', '#F7D9D2'] },
    xmas: { base: '#DCE9F6', rug: ['#E6828A', '#C95560', '#FFE07A'] }
  };
  function floor(c, mapId, W, H, T) {
    var F = FLOOR[mapId] || FLOOR.office;
    c.fillStyle = F.base; c.fillRect(0, 0, W * T, H * T);
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) { c.fillStyle = (x + y) % 2 ? 'rgba(255,255,255,.18)' : 'rgba(0,0,0,.03)'; c.fillRect(x * T, y * T, T, T); }
    var rx = (W - 5) / 2 * T - 6, ry = (H - 5) / 2 * T - 6, rw = 5 * T + 12, rh = 5 * T + 12; // 가운데 5x5
    rr(c, rx, ry, rw, rh, 28); c.fillStyle = F.rug[0]; c.fill();
    rr(c, rx + 8, ry + 8, rw - 16, rh - 16, 22); c.strokeStyle = F.rug[2]; c.lineWidth = 3; c.setLineDash([8, 6]); c.stroke(); c.setLineDash([]);
    c.save(); rr(c, rx + 16, ry + 16, rw - 32, rh - 32, 18); c.fillStyle = F.rug[1]; c.globalAlpha = 0.35; c.fill(); c.restore();
  }
  // 크리스마스 트리 전구: 트리 그림 좌표(u,v) 기준, 전구마다 2~3초 주기로 천천히 밝아졌다 어두워짐
  function treeBulbs() {
    var out = [], cols = ['#FF6B6B', '#FFD45C', '#7FD0F5', '#8EE59B'], k = 0, s = 7;
    var rnd = function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    TREE_G.forEach(function (g, gi) {
      var n = [6, 5, 3][gi], x0 = 48 - g[1], y0 = g[0], cx = 48, cy = g[0] + 8, x1 = 48 + g[1], y1 = g[0] - 4;
      for (var j = 0; j < n; j++) { var t = (j + 0.5) / n; out.push({ u: (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1, v: (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1 + 1.5, c: cols[k++ % 4], p: rnd() * 6.28, f: 2 * Math.PI / (2000 + rnd() * 1000) }); }
    });
    return out;
  }
  return { BLOCKS: BLOCKS, FURN: FURN, CLUSTERS: CLUSTERS, floor: floor, treeBulbs: treeBulbs, TREE_TF: TREE_TF, OB: OB, SPX: SPX, cube: cube, gift: gift, box25: box25 };
});
