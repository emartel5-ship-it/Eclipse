import { buildHighlandsApproachSurfaceData } from "./highlands-approach-surface.js";

/** Repeated timber deck boards for the Mossfall ravine bridge. */
export const HIGHLANDS_BRIDGE_DECK = Object.freeze({
  plankSpacing: 0.42,
  plankLength: 0.34,
  plankThickness: 0.08,
  plankEndInset: 0.04
});

function normalsFor(vertices, indices) {
  const normals = new Array(vertices.length).fill(0);
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3;
    const b = indices[i + 1] * 3;
    const c = indices[i + 2] * 3;
    const ab = [vertices[b]-vertices[a],vertices[b+1]-vertices[a+1],vertices[b+2]-vertices[a+2]];
    const ac = [vertices[c]-vertices[a],vertices[c+1]-vertices[a+1],vertices[c+2]-vertices[a+2]];
    const n = [ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]];
    for (const v of [a,b,c]) { normals[v]+=n[0]; normals[v+1]+=n[1]; normals[v+2]+=n[2]; }
  }
  for (let i=0;i<normals.length;i+=3) {
    const length=Math.hypot(normals[i],normals[i+1],normals[i+2]);
    if (length>1e-12) { normals[i]/=length; normals[i+1]/=length; normals[i+2]/=length; }
    else normals[i+1]=1;
  }
  return Object.freeze(normals);
}


function makeFastener(plank, u, v) {
  const top=plank.vertices;
  const lerp=(a,b,t)=>a+(b-a)*t;
  const startLeft=[top[0],top[1],top[2]], startRight=[top[3],top[4],top[5]];
  const endRight=[top[6],top[7],top[8]], endLeft=[top[9],top[10],top[11]];
  const acrossStart=startLeft.map((value,i)=>lerp(value,startRight[i],v));
  const acrossEnd=endLeft.map((value,i)=>lerp(value,endRight[i],v));
  const center=acrossStart.map((value,i)=>lerp(value,acrossEnd[i],u));
  const segments=8, radius=0.025, height=0.012, vertices=[];
  for(const offset of [0,height]) for(let i=0;i<segments;i++) {
    const angle=i/segments*Math.PI*2;
    vertices.push(center[0]+Math.cos(angle)*radius,center[1]+offset,center[2]+Math.sin(angle)*radius);
  }
  const bottomCenter=vertices.length/3;
  vertices.push(center[0],center[1],center[2]);
  const topCenter=vertices.length/3;
  vertices.push(center[0],center[1]+height,center[2]);
  const indices=[];
  for(let i=0;i<segments;i++) {
    const next=(i+1)%segments;
    indices.push(i,next,segments+next,i,segments+next,segments+i);
    indices.push(bottomCenter,next,i);
    indices.push(topCenter,segments+i,segments+next);
  }
  return Object.freeze({
    vertices:Object.freeze(vertices),indices:Object.freeze(indices),
    normals:normalsFor(vertices,indices),vertexCount:vertices.length/3,
    triangleCount:indices.length/3,center:Object.freeze([center[0],center[1]+height,center[2]]),
    radius,height
  });
}

function makeWoodMaterial(plankIndex) {
  const seed=(plankIndex+1)*1597334677>>>0;
  const unit=(value)=>(Math.imul(value^value>>>15,1|value)>>>0)/4294967295;
  const variation=unit(seed+1013904223);
  const weathering=unit(seed+1664525);
  const color=Object.freeze([
    0.24+variation*0.12,
    0.105+variation*0.065,
    0.045+variation*0.035
  ]);
  const endGrainColor=Object.freeze([
    color[0]*0.78,
    color[1]*0.76,
    color[2]*0.72
  ]);
  return Object.freeze({
    materialId:"weathered-bridge-oak",
    color,
    endGrainColor,
    roughness:0.82+unit(seed+22695477)*0.13,
    grainScale:3.5+unit(seed+1103515245)*2,
    weathering:0.12+weathering*0.28
  });
}

function makeWoodGrain(plankIndex) {
  const seed=(plankIndex+1)*2246822519>>>0;
  const unit=(value)=>(Math.imul(value^value>>>15,1|value)>>>0)/4294967295;
  const lines=[];
  for(let line=0;line<3;line++) {
    const base=unit(seed+line*3266489917);
    const bend=0.018+unit(seed+line*668265263)*0.045;
    const points=[];
    for(let step=0;step<5;step++) {
      const u=0.08+step*0.21;
      const v=Math.max(0.08,Math.min(0.92,base+Math.sin((u*2.4+line)*Math.PI)*bend));
      points.push(Object.freeze([u,v]));
    }
    lines.push(Object.freeze({
      points:Object.freeze(points),
      width:0.004+unit(seed+line*374761393)*0.006,
      contrast:0.06+unit(seed+line*1274126177)*0.10
    }));
  }
  return Object.freeze(lines);
}

function makePlank(sectionA, sectionB, t, config, plankIndex) {
  const lerp=(a,b)=>a+(b-a)*t;
  const point=(side)=>({
    x:lerp(sectionA[side].x,sectionB[side].x),
    y:lerp(sectionA[side].y,sectionB[side].y),
    z:lerp(sectionA[side].z,sectionB[side].z)
  });
  const left=point("left"), right=point("right");
  const center=point("center");
  const dx=sectionB.center.x-sectionA.center.x;
  const dz=sectionB.center.z-sectionA.center.z;
  const length=Math.hypot(dx,dz);
  if (!(length>1e-9)) return null;
  const tx=dx/length, tz=dz/length;
  const half=config.plankLength/2;
  const start={x:center.x-tx*half,y:center.y,z:center.z-tz*half};
  const end={x:center.x+tx*half,y:center.y,z:center.z+tz*half};
  const bottom=config.plankThickness;
  const vertices=[
    start.x+(left.x-center.x),left.y,start.z+(left.z-center.z),
    start.x+(right.x-center.x),right.y,start.z+(right.z-center.z),
    end.x+(right.x-center.x),right.y,end.z+(right.z-center.z),
    end.x+(left.x-center.x),left.y,end.z+(left.z-center.z)
  ];
  const top=vertices.slice();
  const lower=[];
  for(let i=0;i<top.length;i+=3) lower.push(top[i],top[i+1]-bottom,top[i+2]);
  const all=[...top,...lower];
  // Top faces must wind upward for normal lighting and downward raycasts;
  // bottom faces wind the opposite way.
  const indices=[
    0,2,1,0,3,2, 4,5,6,4,6,7,
    0,4,5,0,5,1, 1,5,6,1,6,2,
    2,6,7,2,7,3, 3,7,4,3,4,0
  ];
  const plankWidth=Math.hypot(right.x-left.x,right.z-left.z);
  const uvs=[
    0,0, 0,plankWidth, config.plankLength,plankWidth, config.plankLength,0,
    0,0, 0,plankWidth, config.plankLength,plankWidth, config.plankLength,0
  ];
  const plank={
    vertices:Object.freeze(all),indices:Object.freeze(indices),
    normals:normalsFor(all,indices),uvs:Object.freeze(uvs),
    vertexCount:8,triangleCount:12,
    center:Object.freeze(center),width:plankWidth
  };
  plank.material=makeWoodMaterial(plankIndex);
  plank.grainLines=makeWoodGrain(plankIndex);
  plank.fasteners=Object.freeze([makeFastener(plank,0.5,0.12),makeFastener(plank,0.5,0.88)]);
  plank.fastenerCount=plank.fasteners.length;
  return Object.freeze(plank);
}

/**
 * Builds separate, evenly spaced board meshes only across consecutive bridge sections.
 * Geometry is renderer-independent; it is not attached to the live scene.
 */
export function buildHighlandsBridgeDeckData(surfaceData=buildHighlandsApproachSurfaceData()) {
  if(!surfaceData||!Array.isArray(surfaceData.sections)) return null;
  const sections=surfaceData.sections.filter(section=>section.surface==="bridge");
  if(sections.length<2) return null;
  const config=HIGHLANDS_BRIDGE_DECK;
  const planks=[];
  let distance=0;
  let plankIndex=0;
  for(let i=1;i<sections.length;i++) {
    const a=sections[i-1],b=sections[i];
    const segment=Math.hypot(b.center.x-a.center.x,b.center.z-a.center.z);
    if(!(segment>1e-9)) return null;
    const first=distance;
    const last=distance+segment;
    let target=Math.ceil((first+1e-9)/config.plankSpacing)*config.plankSpacing;
    while(target<=last+1e-9) {
      const t=(target-first)/segment;
      const plank=makePlank(a,b,t,config,plankIndex++);
      if(!plank) return null;
      planks.push(plank);
      target+=config.plankSpacing;
    }
    distance=last;
  }
  if(planks.length===0) return null;
  return Object.freeze({
    routeId:surfaceData.routeId,
    planks:Object.freeze(planks),
    plankCount:planks.length,
    totalLength:distance
  });
}
