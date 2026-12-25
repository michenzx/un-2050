// Run with Node from the project root after updating the Rocketbox FBX files.
const fs = require('fs'), zlib = require('zlib');
global.THREE = require('./vendor/three.min.js');
global.fflate = require('./vendor/fflate.min.js');
global.window = global;
// Runtime materials use the packaged JPG and PNG textures.
THREE.TextureLoader.prototype.load = () => new THREE.Texture();
require('./vendor/FBXLoader.js');
fs.mkdirSync('rigs', {recursive:true});
for (const name of fs.readdirSync('people').filter(n=>n.startsWith('Business_'))) {
  const src = fs.readFileSync('people/'+name+'/'+name+'.fbx');
  const model = new THREE.FBXLoader().parse(src.buffer.slice(src.byteOffset,src.byteOffset+src.byteLength),'');
  const nodes = [];
  model.traverse(n=>nodes.push(n));
  const mesh = nodes.find(n=>n.isSkinnedMesh);
  const g = mesh.geometry;
  if (nodes.filter(n=>n.isMesh).length!==1 || g.index) throw Error('Unexpected mesh format');
  // Index identical vertices across every attribute, preserving triangle order and seams.
  const attrs = Object.entries(g.attributes);
  const rows = attrs.map(()=>[]), indices=[], seen=new Map();
  for(let i=0;i<g.attributes.position.count;i++){
    const row=attrs.map(([,a])=>a.array.subarray(i*a.itemSize,(i+1)*a.itemSize));
    const key=row.map(v=>Buffer.from(v.buffer,v.byteOffset,v.byteLength).toString('base64')).join('.');
    if(!seen.has(key)){
      seen.set(key,seen.size);
      row.forEach((v,j)=>rows[j].push(...v));
    }
    indices.push(seen.get(key));
  }
  if(seen.size>65535)throw Error('Index overflow');
  const chunks=[];
  const attributes=attrs.map(([key,a],j)=>{
    const data=new a.array.constructor(rows[j]);
    chunks.push(Buffer.from(data.buffer));
    return [key,a.itemSize,data.constructor.name,data.length];
  });
  chunks.push(Buffer.from(new Uint16Array(indices).buffer));
  const data={
    nodes:nodes.map(n=>[n.type,n.name,nodes.indexOf(n.parent),n.position.toArray(),n.quaternion.toArray(),n.scale.toArray()]),
    bones:mesh.skeleton.bones.map(n=>nodes.indexOf(n)),
    inverses:mesh.skeleton.boneInverses.map(m=>m.toArray()),
    bind:mesh.bindMatrix.toArray(), materials:[].concat(mesh.material).map(m=>m.name),
    groups:g.groups, attributes,
    bytes:zlib.deflateSync(Buffer.concat(chunks)).toString('base64')
  };
  fs.writeFileSync('rigs/'+name+'.js','window.rigData["'+name+'"]='+JSON.stringify(data)+';\n');
}
