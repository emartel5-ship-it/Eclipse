import {
  BufferAttribute, BufferGeometry, Group, Mesh, MeshBasicMaterial,
  Points, PointsMaterial, SphereGeometry, Vector3
} from "three";

function makeCloudLayer(material, radius, scale, y) {
  const geometry=new SphereGeometry(radius,12,6);
  const mesh=new Mesh(geometry,material);
  mesh.name="ECLIPSE drifting mist layer";
  mesh.scale.set(scale,0.055,0.48);
  mesh.position.y=y;
  mesh.castShadow=false; mesh.receiveShadow=false;
  return mesh;
}

export function createWorldAmbientRuntime(scene,{
  worldToScene,worldHeightToSceneHeight,particleCount=150,snowCount=90
}={}){
  if(!scene?.isObject3D||typeof worldToScene!=="function"||
     typeof worldHeightToSceneHeight!=="function"||
     !Number.isInteger(particleCount)||particleCount<1||
     !Number.isInteger(snowCount)||snowCount<1){
    throw new Error("World ambient runtime requires a scene, coordinate transforms and valid particle budgets.");
  }
  const group=new Group(); group.name="ECLIPSE lightweight drifting mountain atmosphere";
  const pollenPositions=new Float32Array(particleCount*3);
  const snowPositions=new Float32Array(snowCount*3);
  const random=(i,s)=>{const v=Math.sin(i*127.1+s*311.7)*43758.5453;return v-Math.floor(v);};
  for(let i=0;i<particleCount;i++){
    pollenPositions[i*3]=(random(i,1)-.5)*110;
    pollenPositions[i*3+1]=random(i,2)*15+1;
    pollenPositions[i*3+2]=(random(i,3)-.5)*110;
  }
  for(let i=0;i<snowCount;i++){
    snowPositions[i*3]=(random(i,4)-.5)*100;
    snowPositions[i*3+1]=random(i,5)*48+18;
    snowPositions[i*3+2]=(random(i,6)-.5)*100;
  }
  const pollenGeometry=new BufferGeometry();
  pollenGeometry.setAttribute("position",new BufferAttribute(pollenPositions,3));
  const pollen=new Points(pollenGeometry,new PointsMaterial({
    color:0xffe9a8,size:.095,transparent:true,opacity:.58,depthWrite:false
  }));
  pollen.name="ECLIPSE sunlit valley pollen";
  const snowGeometry=new BufferGeometry();
  snowGeometry.setAttribute("position",new BufferAttribute(snowPositions,3));
  const snow=new Points(snowGeometry,new PointsMaterial({
    color:0xe9f2f5,size:.12,transparent:true,opacity:.72,depthWrite:false
  }));
  snow.name="ECLIPSE high elevation snow flurries";
  group.add(pollen,snow);
  const mistMaterial=new MeshBasicMaterial({color:0xdce8e6,transparent:true,opacity:.075,depthWrite:false});
  for(let i=0;i<4;i++){
    const cloud=makeCloudLayer(mistMaterial,18+i*3,1.5+i*.45,10+i*5);
    cloud.position.x=(i-1.5)*27;
    cloud.position.z=(i%2===0?-1:1)*20;
    group.add(cloud);
  }
  const birdMaterial=new MeshBasicMaterial({color:0x303a3a});
  const birds=[];
  for(let i=0;i<5;i++){
    const bird=new Group();
    const body=new Mesh(new SphereGeometry(.22,6,4),birdMaterial);
    body.scale.set(1.8,.45,.55); bird.add(body);
    for(const side of [-1,1]){
      const wing=new Mesh(new SphereGeometry(.38,6,4),birdMaterial);
      wing.scale.set(1.35,.16,.5); wing.position.x=side*.48;
      wing.rotation.z=side*.12; bird.add(wing);
    }
    group.add(bird); birds.push(bird);
  }
  scene.add(group);
  let lastTime=0,disposed=false;
  function update(worldX,worldZ,worldHeight=0,timeSeconds=0){
    if(disposed||![worldX,worldZ,worldHeight,timeSeconds].every(Number.isFinite))return getStats();
    const origin=worldToScene(worldX,worldZ);
    group.position.set(origin.x,worldHeightToSceneHeight(worldHeight),origin.z);
    group.visible=true;
    pollen.visible=worldHeight<570;
    snow.visible=worldHeight>500;
    const dt=lastTime===0?0:Math.min(.1,Math.max(0,timeSeconds-lastTime));
    lastTime=timeSeconds;
    const p=pollenGeometry.attributes.position.array;
    const s=snowGeometry.attributes.position.array;
    for(let i=0;i<particleCount;i++){
      p[i*3]+=Math.sin(timeSeconds*.35+i)*dt*.32;
      p[i*3+1]+=Math.sin(timeSeconds*.7+i*1.7)*dt*.12;
      p[i*3+2]+=Math.cos(timeSeconds*.29+i)*dt*.25;
      if(p[i*3+1]>17)p[i*3+1]=1;
    }
    for(let i=0;i<snowCount;i++){
      s[i*3]+=Math.sin(timeSeconds*.2+i)*dt*.18;
      s[i*3+1]-=dt*(.9+(i%5)*.12);
      s[i*3+2]+=Math.cos(timeSeconds*.23+i)*dt*.15;
      if(s[i*3+1]<15)s[i*3+1]=66;
    }
    pollenGeometry.attributes.position.needsUpdate=true;
    snowGeometry.attributes.position.needsUpdate=true;
    group.children.filter(child=>child.name==="ECLIPSE drifting mist layer").forEach((cloud,i)=>{
      cloud.position.x+=(Math.sin(timeSeconds*.06+i)*dt*.18);
      cloud.position.z+=Math.cos(timeSeconds*.05+i)*dt*.12;
    });
    birds.forEach((bird,i)=>{
      const angle=timeSeconds*.11+i*Math.PI*2/birds.length;
      bird.position.set(Math.cos(angle)*(42+i*2),65+Math.sin(angle*2)*3,Math.sin(angle)*(42+i*2));
      bird.rotation.y=-angle;
    });
    return getStats();
  }
  function getStats(){return Object.freeze({pollenParticles:particleCount,snowParticles:snowCount,birdCount:birds.length,mistLayers:4});}
  function dispose(){
    if(disposed)return;disposed=true;scene.remove(group);
    group.traverse(object=>{object.geometry?.dispose();if(object.material)object.material.dispose();});
  }
  return Object.freeze({update,getStats,dispose});
}
