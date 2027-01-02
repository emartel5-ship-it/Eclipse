import {
  BoxGeometry, BufferGeometry, CircleGeometry, ConeGeometry, CylinderGeometry,
  Group, Mesh, MeshStandardMaterial, RingGeometry, SphereGeometry, Vector3
} from "three";
import { WORLD_SIZE } from "../terrain/world-layout.js";

function hash(x, z, salt = 0) {
  const value = Math.sin(x * 127.1 + z * 311.7 + salt * 74.7) * 43758.5453;
  return value - Math.floor(value);
}

function sampleHeight(sampleSurface, x, z) {
  const sample = sampleSurface(x, z);
  return sample?.surfaceType === "terrain" && Number.isFinite(sample.surfaceHeight)
    ? sample.surfaceHeight : null;
}

function estimateFlatness(sampleSurface, x, z, radius = 12) {
  const offsets = [[0,0], [radius,0], [-radius,0], [0,radius], [0,-radius],
    [radius*.7,radius*.7], [-radius*.7,radius*.7], [radius*.7,-radius*.7], [-radius*.7,-radius*.7]];
  const heights = offsets.map(([dx,dz]) => sampleHeight(sampleSurface,x+dx,z+dz));
  if (heights.some(value => value === null)) return null;
  return { center: heights[0], relief: Math.max(...heights)-Math.min(...heights) };
}

function chooseLandmarkSites(sampleSurface) {
  const candidates = [];
  for (let z = WORLD_SIZE.minZ + 150; z <= WORLD_SIZE.maxZ - 150; z += 190) {
    for (let x = WORLD_SIZE.minX + 150; x <= WORLD_SIZE.maxX - 150; x += 190) {
      const site = estimateFlatness(sampleSurface,x,z,11);
      if (!site || site.relief > 2.8 || site.center < 8 || site.center > 760) continue;
      const north = sampleHeight(sampleSurface,x,z-32);
      const south = sampleHeight(sampleSurface,x,z+32);
      const east = sampleHeight(sampleSurface,x+32,z);
      const west = sampleHeight(sampleSurface,x-32,z);
      if ([north,south,east,west].some(v=>v===null)) continue;
      const prominence = site.center - Math.min(north,south,east,west);
      candidates.push({x,z,height:site.center,relief:site.relief,prominence,score: 1/(1+site.relief)+Math.max(0,prominence)*0.012+hash(x,z,4)*0.08});
    }
  }
  candidates.sort((a,b)=>b.score-a.score);
  const selected=[];
  for(const candidate of candidates){
    if(selected.every(site=>Math.hypot(site.x-candidate.x,site.z-candidate.z)>=470)){
      selected.push(candidate);
      if(selected.length===7) break;
    }
  }
  return selected;
}

function findLakeBasins(sampleSurface) {
  const candidates=[];
  for(let z=WORLD_SIZE.minZ+110;z<=WORLD_SIZE.maxZ-110;z+=145){
    for(let x=WORLD_SIZE.minX+110;x<=WORLD_SIZE.maxX-110;x+=145){
      const center=sampleHeight(sampleSurface,x,z);
      if(center===null||center<0||center>310) continue;
      const ring=[];
      for(let i=0;i<12;i++){
        const angle=i*Math.PI/6;
        const h=sampleHeight(sampleSurface,x+Math.cos(angle)*48,z+Math.sin(angle)*48);
        if(h===null){ring.length=0;break;}
        ring.push(h);
      }
      if(ring.length!==12) continue;
      const rim=Math.min(...ring);
      const relief= Math.max(...ring)-rim;
      const depth=rim-center;
      if(depth<3.2||depth>26||relief>18) continue;
      candidates.push({x,z,level:center+Math.min(1.1,depth*.18),depth,score:depth-relief*.35+hash(x,z,8)*1.2});
    }
  }
  candidates.sort((a,b)=>b.score-a.score);
  const selected=[];
  for(const lake of candidates){
    if(selected.every(other=>Math.hypot(other.x-lake.x,other.z-lake.z)>260)){
      selected.push(lake);
      if(selected.length===3) break;
    }
  }
  return selected;
}

function makeCabin(group, site, y) {
  const wood=new MeshStandardMaterial({color:0x65452e,roughness:.94});
  const roof=new MeshStandardMaterial({color:0x343b3b,roughness:.9});
  const glow=new MeshStandardMaterial({color:0xffbd62,emissive:0xff8a2b,emissiveIntensity:1.15,roughness:.45});
  const body=new Mesh(new BoxGeometry(7,4.1,5.5),wood); body.position.set(site.x,y+2.05,site.z); group.add(body);
  const cap=new Mesh(new ConeGeometry(5.2,2.8,4),roof); cap.rotation.y=Math.PI/4; cap.position.set(site.x,y+5.45,site.z); group.add(cap);
  for(const side of [-1,1]){
    const window=new Mesh(new BoxGeometry(.62,.85,.08),glow);
    window.position.set(site.x+side*1.65,y+2.65,site.z+2.79); group.add(window);
  }
}

function makeTower(group,site,y){
  const stone=new MeshStandardMaterial({color:0x777a76,roughness:1});
  const top=new Mesh(new ConeGeometry(3.1,3.4,6),new MeshStandardMaterial({color:0x414847,roughness:.9}));
  const shaft=new Mesh(new CylinderGeometry(2.1,2.8,12,7),stone); shaft.position.set(site.x,y+6,site.z); group.add(shaft);
  top.position.set(site.x,y+13.6,site.z); group.add(top);
  const slit=new Mesh(new BoxGeometry(.32,1.25,.08),new MeshStandardMaterial({color:0x292f30,roughness:1}));
  slit.position.set(site.x,y+7,site.z+2.12); group.add(slit);
}

function makeRuins(group,site,y){
  const stone=new MeshStandardMaterial({color:0x77786c,roughness:1});
  for(let i=0;i<5;i++){
    const angle=i*Math.PI*.48;
    const x=site.x+Math.cos(angle)*5.2,z=site.z+Math.sin(angle)*5.2;
    const pillar=new Mesh(new CylinderGeometry(.55,.7,3.5+(i%2)*.8,6),stone);
    pillar.position.set(x,y+1.8,z); pillar.rotation.z=(hash(i,site.x,2)-.5)*.12; group.add(pillar);
  }
  const lintel=new Mesh(new BoxGeometry(10.5,.65,1.1),stone);
  lintel.position.set(site.x,y+4.0,site.z-4.5); group.add(lintel);
}

function makeDock(group,site,y){
  const wood=new MeshStandardMaterial({color:0x75563b,roughness:1});
  const deck=new Mesh(new BoxGeometry(3.2,.3,11),wood); deck.position.set(site.x,y+.25,site.z); group.add(deck);
  for(const dx of [-1.25,1.25]) for(const dz of [-4.5,4.5]){
    const post=new Mesh(new CylinderGeometry(.16,.2,1.4,5),wood);
    post.position.set(site.x+dx,y-.25,site.z+dz); group.add(post);
  }
}

function makeLake(group,lake,worldToScene,worldHeightToSceneHeight){
  const point=worldToScene(lake.x,lake.z);
  const water=new Mesh(new CircleGeometry(31,48),new MeshStandardMaterial({
    color:0x5f9eaa,roughness:.18,metalness:.12,transparent:true,opacity:.76,
    depthWrite:false
  }));
  water.name="ECLIPSE basin-selected alpine lake";
  water.rotation.x=-Math.PI/2;
  water.position.set(point.x,worldHeightToSceneHeight(lake.level),point.z);
  group.add(water);
  const shore=new Mesh(new RingGeometry(31,35,48),new MeshStandardMaterial({color:0x9b9279,roughness:1,side:2}));
  shore.rotation.x=-Math.PI/2;
  shore.position.set(point.x,worldHeightToSceneHeight(lake.level)-.16,point.z);
  group.add(shore);
}

export function createWorldPoiAndLakeRuntime(scene,{
  sampleSurface,worldToScene,worldHeightToSceneHeight
}={}){
  if(!scene?.isObject3D||typeof sampleSurface!=="function"||
     typeof worldToScene!=="function"||typeof worldHeightToSceneHeight!=="function"){
    throw new Error("World POI runtime requires scene and fixed-world terrain samplers.");
  }
  const group=new Group(); group.name="ECLIPSE authored terrain POIs and selected alpine basins";
  const sites=chooseLandmarkSites(sampleSurface);
  const lakes=findLakeBasins(sampleSurface);
  const types=["cabin","tower","ruins","cabin","tower","ruins","cabin"];
  const builders={cabin:makeCabin,tower:makeTower,ruins:makeRuins};
  for(let i=0;i<sites.length;i++){
    const site=sites[i],point=worldToScene(site.x,site.z),base=worldHeightToSceneHeight(site.height);
    const landmark=new Group(); landmark.name="ECLIPSE landmark "+(i+1)+" "+types[i];
    const pad=new Mesh(new CylinderGeometry(6.3,6.3,.32,12),new MeshStandardMaterial({color:0x766f60,roughness:1}));
    pad.position.set(point.x,base-.12,point.z); landmark.add(pad);
    const local={...site,x:point.x,z:point.z};
    builders[types[i]](landmark,local,base+.04);
    landmark.position.set(0,0,0); group.add(landmark);
  }
  for(const lake of lakes) makeLake(group,lake,worldToScene,worldHeightToSceneHeight);
  scene.add(group);
  return Object.freeze({
    getStats:()=>Object.freeze({landmarkCount:sites.length,lakeCount:lakes.length,
      landmarkSites:sites.map(({x,z,height,relief})=>({x,z,height,relief})),
      lakeBasins:lakes.map(({x,z,level,depth})=>({x,z,level,depth}))}),
    dispose:()=>{scene.remove(group);group.traverse(object=>{if(object.geometry)object.geometry.dispose();if(object.material){for(const material of (Array.isArray(object.material)?object.material:[object.material]))material.dispose();}});}
  });
}
