import { WORLD_LANDMARKS, WORLD_REGIONS, WORLD_RIVER_POINTS, WORLD_MOUNTAIN_RIDGE, WORLD_ROUTES, WORLD_SIZE } from "./world-layout.js";
import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";

const REGION_COLORS = Object.freeze({
  "ancient-forest": [83,112,67], highlands: [126,133,126],
  "forgotten-kingdom": [153,132,91], "eclipse-sanctuary": [112,105,133]
});
function projectPoint(x,z,r){return{x:r.x+(x-WORLD_SIZE.minX)/WORLD_SIZE.width*r.width,y:r.y+(z-WORLD_SIZE.minZ)/WORLD_SIZE.depth*r.height};}
function pointInPolygon(x,z,p){let inside=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const[xi,zi]=p[i],[xj,zj]=p[j];if(((zi>z)!==(zj>z))&&(x<(xj-xi)*(z-zi)/((zj-zi)||1e-9)+xi))inside=!inside;}return inside;}
function regionAt(x,z){return WORLD_REGIONS.find(r=>!r.underground&&pointInPolygon(x,z,r.outline))||null;}
function line(ctx,pts,r,color,width,dash=[]){if(!pts.length)return;ctx.beginPath();pts.forEach(([x,z],i)=>{const p=projectPoint(x,z,r);i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y);});ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.stroke();ctx.setLineDash([]);}
let cachedReliefCanvas = null;
function drawRelief(ctx,rect){
 if (!cachedReliefCanvas) {
 const n=512,c=document.createElement("canvas");c.width=n;c.height=n;const g=c.getContext("2d"),im=g.createImageData(n,n);
 const heights=new Float32Array(n*n),regionIds=new Array(n*n);let minHeight=Infinity,maxHeight=-Infinity;
 for(let py=0;py<n;py++){const z=WORLD_SIZE.minZ+py/(n-1)*WORLD_SIZE.depth;for(let px=0;px<n;px++){const x=WORLD_SIZE.minX+px/(n-1)*WORLD_SIZE.width,index=py*n+px,sample=sampleFixedTerrainAt(x,z);if(!sample||!Number.isFinite(sample.terrainHeight))continue;heights[index]=sample.terrainHeight;regionIds[index]=sample.regionId;minHeight=Math.min(minHeight,sample.terrainHeight);maxHeight=Math.max(maxHeight,sample.terrainHeight);}}
 const heightRange=Math.max(1,maxHeight-minHeight);
 for(let py=0;py<n;py++){for(let px=0;px<n;px++){const index=py*n+px,i=index*4,regionId=regionIds[index];if(!regionId){im.data[i]=190;im.data[i+1]=194;im.data[i+2]=177;im.data[i+3]=255;continue;}
 const h=heights[index],left=heights[py*n+Math.max(0,px-1)]||h,right=heights[py*n+Math.min(n-1,px+1)]||h,north=heights[Math.max(0,py-1)*n+px]||h,south=heights[Math.min(n-1,py+1)*n+px]||h;
 const shade=Math.max(-.32,Math.min(.32,-(right-left)*.012-(south-north)*.009)),norm=Math.max(0,Math.min(1,(h-minHeight)/heightRange)),base=REGION_COLORS[regionId]||[110,116,93],tint=norm*18,contour=Math.abs((h%35)-17.5)<1.15,factor=.86+shade+norm*.12;
 for(let k=0;k<3;k++){let v=base[k]*factor;if(k===0)v+=tint*.65;if(k===1)v+=tint*.8;if(k===2)v+=tint*.35;if(contour)v*=.78;im.data[i+k]=Math.max(0,Math.min(255,v));}im.data[i+3]=255;}}
 g.putImageData(im,0,0);cachedReliefCanvas=c;
 }
 ctx.save();ctx.beginPath();for(const r of WORLD_REGIONS){if(r.underground)continue;r.outline.forEach(([x,z],i)=>{const p=projectPoint(x,z,rect);i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y);});ctx.closePath();}ctx.clip();ctx.imageSmoothingEnabled=true;ctx.drawImage(cachedReliefCanvas,rect.x,rect.y,rect.width,rect.height);ctx.restore();
}
function drawCanopy(ctx,rect){
 let seed=734921;const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296),forest=WORLD_REGIONS.find(r=>r.id==="ancient-forest");
 const groves=[[-1510,120,300,440],[-1120,-170,350,270],[-780,650,280,420],[-1510,900,260,250]];
 ctx.save();ctx.beginPath();forest.outline.forEach(([x,z],i)=>{const p=projectPoint(x,z,rect);i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y);});ctx.closePath();ctx.clip();
 for(const [gx,gz,rx,rz] of groves)for(let i=0;i<190;i++){const a=random()*Math.PI*2,d=Math.sqrt(random()),p=projectPoint(gx+Math.cos(a)*d*rx,gz+Math.sin(a)*d*rz,rect),r=1+random()*1.65;ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fillStyle=random()>.5?"rgba(30,65,42,.42)":"rgba(171,177,111,.36)";ctx.fill();ctx.beginPath();ctx.arc(p.x-r*.25,p.y-r*.3,r*.35,0,Math.PI*2);ctx.fillStyle="rgba(214,211,156,.22)";ctx.fill();}
 ctx.restore();
}
function drawLandmark(ctx,m,rect,small=false){
 const p=projectPoint(m.x,m.z,rect),styles={"starting-area":["#f1d48a","✦"],"giant-tree":["#244d35","♣"],waterfall:["#d9f0e8","≈"],wetland:["#759d91","≋"],mountain:["#f0eee4","▲"],"mountain-pass":["#f0e4c5","⌁"],bridge:["#f2dfaa","╫"],ruins:["#ead5a5","▦"],castle:["#f4e6c4","♜"],"ancient-structure":["#e7d5f0","✧"],shrine:["#f4e8c9","◇"],"underground-landmark":["#9ed2d9","◆"]},s=styles[m.type]||["#f1e8cf","•"];
 ctx.save();ctx.textAlign="center";ctx.textBaseline="middle";ctx.font=small?"bold 6px Georgia":m.type==="starting-area"?"bold 17px Georgia":"bold 13px Georgia";ctx.lineWidth=3;ctx.strokeStyle="rgba(31,43,35,.8)";ctx.strokeText(s[1],p.x,p.y);ctx.fillStyle=s[0];ctx.fillText(s[1],p.x,p.y);ctx.restore();
}
export function createWorldMapView(container){
 if(!container?.append)throw new Error("World map requires a DOM container.");
 const toggle=document.createElement("button");toggle.type="button";toggle.className="world-map-toggle";toggle.textContent="M · WORLD MAP";toggle.setAttribute("aria-haspopup","dialog");toggle.setAttribute("aria-expanded","false");
 const overlay=document.createElement("section");overlay.className="world-map-overlay hidden";overlay.setAttribute("role","dialog");overlay.setAttribute("aria-modal","true");overlay.setAttribute("aria-label","ECLIPSE illustrated world map");
 const panel=document.createElement("div");panel.className="world-map-panel";const header=document.createElement("header");header.className="world-map-header";const title=document.createElement("div");title.innerHTML='<strong>THE LANDS OF ECLIPSE</strong><span>Illustrated relief · 4,000 metres across</span>';
 const close=document.createElement("button");close.type="button";close.className="world-map-close";close.textContent="CLOSE";close.setAttribute("aria-label","Close world map");header.append(title,close);
 const canvas=document.createElement("canvas");canvas.className="world-map-canvas";canvas.setAttribute("aria-label","Illustrated map with shaded elevation, forests, rivers, mountain ridges and landmarks");
 const legend=document.createElement("div");legend.className="world-map-legend";legend.textContent="♣ Ancient Forest  ▲ Highlands  ▦ Forgotten Kingdom  ✧ Eclipse Sanctuary  ◆ Deep Below";panel.append(header,canvas,legend);overlay.append(panel);const miniMap=document.createElement("canvas");miniMap.className="world-map-minimap";miniMap.setAttribute("aria-label","Live minimap showing your position and facing direction");container.append(miniMap,toggle,overlay);
 let ctx=canvas.getContext("2d");let visible=false,playerWorldPosition=null,lastRenderedPlayerPosition=null,playerHeading=0,lastRenderedHeading=null;
 function render(target=canvas){if(target===canvas&&!visible)return;const b=target.getBoundingClientRect();if(!b.width||!b.height)return;ctx=target.getContext("2d");const dpr=Math.min(window.devicePixelRatio||1,1.5);target.width=Math.round(b.width*dpr);target.height=Math.round(b.height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);const w=b.width,h=b.height;ctx.clearRect(0,0,w,h);ctx.fillStyle="#d8d0b5";ctx.fillRect(0,0,w,h);
 let grain=9137;for(let i=0;i<1800;i++){grain=(grain*1103515245+12345)&0x7fffffff;ctx.fillStyle=i%2?"rgba(70,65,48,.045)":"rgba(255,255,235,.09)";ctx.fillRect((grain%100000)/100000*w,((grain>>>8)%100000)/100000*h,1.2,1.2);}
 const pad=Math.max(24,Math.min(w,h)*.055),r={x:pad,y:pad,width:w-pad*2,height:h-pad*2},detailScale=target===miniMap?0.42:1;drawRelief(ctx,r);drawCanopy(ctx,r);
 for(let i=0;i<WORLD_MOUNTAIN_RIDGE.length-1;i++){const[aX,aZ]=WORLD_MOUNTAIN_RIDGE[i],[bX,bZ]=WORLD_MOUNTAIN_RIDGE[i+1];for(let j=0;j<=8;j++){const t=j/8,p=projectPoint(aX+(bX-aX)*t,aZ+(bZ-aZ)*t,r),a=Math.atan2(bZ-aZ,bX-aX)+Math.PI/2;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x+Math.cos(a)*8*detailScale,p.y+Math.sin(a)*8*detailScale);ctx.strokeStyle="rgba(46,54,49,.48)";ctx.lineWidth=detailScale;ctx.stroke();}}
 line(ctx,WORLD_RIVER_POINTS,r,"rgba(35,69,64,.48)",8*detailScale);line(ctx,WORLD_RIVER_POINTS,r,"#78b7c0",4.5*detailScale);line(ctx,WORLD_RIVER_POINTS,r,"rgba(225,242,220,.7)",1.1*detailScale);
 const byId=new Map(WORLD_LANDMARKS.map(m=>[m.id,m]));for(const[a,b]of WORLD_ROUTES){const x=byId.get(a),y=byId.get(b);if(x&&y)line(ctx,[[x.x,x.z],[y.x,y.z]],r,"rgba(247,226,177,.92)",1.8*detailScale,[3,4]);}
 for(const region of WORLD_REGIONS){if(region.underground)continue;ctx.beginPath();region.outline.forEach(([x,z],i)=>{const p=projectPoint(x,z,r);i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y);});ctx.closePath();ctx.strokeStyle="rgba(51,61,48,.8)";ctx.lineWidth=1.5*detailScale;ctx.stroke();const cx=region.outline.reduce((s,p)=>s+p[0],0)/region.outline.length,cz=region.outline.reduce((s,p)=>s+p[1],0)/region.outline.length,p=projectPoint(cx,cz,r);ctx.font=`bold ${10*detailScale}px Georgia`;ctx.textAlign="center";ctx.fillStyle="rgba(244,235,207,.9)";ctx.strokeStyle="rgba(39,48,39,.65)";ctx.lineWidth=3;ctx.strokeText(region.name.toUpperCase(),p.x,p.y);ctx.fillText(region.name.toUpperCase(),p.x,p.y);}
 for(const e of WORLD_REGIONS.find(x=>x.id==="deep-below").surfaceEntrances){const p=projectPoint(e.x,e.z,r);ctx.beginPath();ctx.arc(p.x,p.y,5.5,0,Math.PI*2);ctx.fillStyle="#75c7d0";ctx.fill();ctx.strokeStyle="#263f40";ctx.lineWidth=1.5;ctx.stroke();}
 for(const m of WORLD_LANDMARKS)drawLandmark(ctx,m,r,target===miniMap);
 if(playerWorldPosition){const p=projectPoint(playerWorldPosition.x,playerWorldPosition.z,r),tip=projectPoint(playerWorldPosition.x+Math.sin(playerHeading)*95,playerWorldPosition.z+Math.cos(playerHeading)*95,r),angle=Math.atan2(tip.y-p.y,tip.x-p.x),size=target===miniMap?7:11;ctx.save();ctx.translate(p.x,p.y);ctx.rotate(angle);ctx.beginPath();ctx.moveTo(size+3,0);ctx.lineTo(-size*.72,-size*.72);ctx.lineTo(-size*.42,0);ctx.lineTo(-size*.72,size*.72);ctx.closePath();ctx.fillStyle="#e6a83e";ctx.fill();ctx.strokeStyle="#fff8df";ctx.lineWidth=2;ctx.stroke();ctx.restore();if(target!==miniMap){ctx.font="bold 10px Georgia";ctx.fillStyle="#29372c";ctx.textAlign="left";ctx.fillText("YOU",p.x+13,p.y+4);}}
 ctx.strokeStyle="rgba(48,57,45,.8)";ctx.lineWidth=1.4;ctx.strokeRect(r.x,r.y,r.width,r.height);ctx.font="bold 10px Georgia";ctx.fillStyle="#354239";ctx.textAlign="left";ctx.fillText("N",r.x+4,r.y-8);ctx.beginPath();ctx.moveTo(r.x+11,r.y+13);ctx.lineTo(r.x+11,r.y+3);ctx.lineTo(r.x+7,r.y+8);ctx.moveTo(r.x+11,r.y+3);ctx.lineTo(r.x+15,r.y+8);ctx.stroke();}
 function setVisible(next){visible=Boolean(next);overlay.classList.toggle("hidden",!visible);toggle.setAttribute("aria-expanded",String(visible));if(visible){render();close.focus();}else toggle.focus();}
 const onKeyDown=e=>{const tag=document.activeElement?.tagName;if(e.key.toLowerCase()==="m"&&!e.repeat&&tag!=="INPUT"&&tag!=="TEXTAREA"){e.preventDefault();setVisible(!visible);}else if(e.key==="Escape"&&visible)setVisible(false);};toggle.addEventListener("click",()=>setVisible(!visible));close.addEventListener("click",()=>setVisible(false));overlay.addEventListener("click",e=>{if(e.target===overlay)setVisible(false);});window.addEventListener("keydown",onKeyDown);const onResize=()=>{render(miniMap);render(canvas);};window.addEventListener("resize",onResize);render(miniMap);
 return Object.freeze({update(x,z,heading=0){const next=Number.isFinite(x)&&Number.isFinite(z)?{x,z}:null,moved=!next||!lastRenderedPlayerPosition||Math.hypot(next.x-lastRenderedPlayerPosition.x,next.z-lastRenderedPlayerPosition.z)>=3,turned=!Number.isFinite(lastRenderedHeading)||Math.abs(Math.atan2(Math.sin(heading-lastRenderedHeading),Math.cos(heading-lastRenderedHeading)))>=0.12;playerWorldPosition=next;playerHeading=Number.isFinite(heading)?heading:0;if(moved||turned){lastRenderedPlayerPosition=next?{...next}:null;lastRenderedHeading=playerHeading;render(miniMap);if(visible)render(canvas);}},open(){setVisible(true);},close(){setVisible(false);},dispose(){window.removeEventListener("keydown",onKeyDown);window.removeEventListener("resize",onResize);miniMap.remove();toggle.remove();overlay.remove();}});
}
