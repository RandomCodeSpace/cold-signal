const bulwarks=[
  [-25,21,14,4,9],[13,21,44,4,8],[55,21,18,4,9],
  [-23,18,7,10,13],[-6,18,6,10,12],[32,18,6,10,12],[51,18,7,10,13],
  [2,-11,5,8,6],[18,-11,5,8,6],[10,-30,8,5,8],[39,-15,16,9,6],
  [-15,-18,11,7,5],[55,-30,14,10,6],[-28,-8,7,9,7]
]
const stations=[[-11,8,'JAMMER'],[39,-8,'KEYS'],[10,-24,'ON AIR']]

export const fortress={
  name:'Last Transmission',id:8,east:63,south:99,time:'04:51',title:'All frequencies',
  spawn:{x:-18,z:94,yaw:.37,pitch:.07,meds:1,grenades:1},
  pickups:[[-17.9,89.5,'medkit'],[-5,76,'ammo'],[3.8,50,'M12'],[37,24,'grenade'],[42,-2,'medkit'],[12,-25,'ammo']],
  story:'A blizzard covers the last approach. Mara can patch the tape into every cockpit if you reach the fortress transmitter. A relief column is coming up the east road. Send the recording before they reach the mast.',
  briefing:'Pick up the field radio at the wreck. Enter through either gate. Silence the jammer behind the west gate, then take the key at the east armoury. Start the broadcast at the red mast. Stay inside the gold circle for 18 seconds. Step away to pause it. Escape northwest.',
  radio:'LAST CALL',transmission:'Mara • Stay on this frequency. I will hold the line.',
  objectives:[
    {x:-4,z:64,name:'Contact Mara',action:'Tune radio'},
    {x:-11,z:9.2,name:'Silence jammer',action:'Pull cables'},
    {x:39,z:-6.8,name:'Get cipher key',action:'Take key'},
    {x:10,z:-22.7,name:'Broadcast tape',action:'Play tape',duration:18,radius:8},
    {x:-25,z:-33,name:'Leave by tunnel',action:'Extract'}
  ],
  messages:['Radio connected','Jammer down','Access granted','All squadrons received the tape'],
  cameras:[{x:-4,z:27,yaw:-2.5},{x:35,z:26,yaw:2.72},{x:17,z:4,yaw:-1.35},{x:-18,z:-9,yaw:2.38}],
  cabins:[[4,8,8,6,3.5],[54,5,8,7,3.8],[-8,-30,8,6,3.6]],
  hangars:[],towers:[[-23,28],[52,28],[26,-30]],trucks:[[22,6,0],[49,-18,1]],
  lamps:[[-18,24],[38,25],[30,8],[-8,4],[12,-7],[-20,-25],[48,13]],
  fences:[],barriers:[[-11,27,7,1],[43,28,6,1],[-18,4,1,6],[11,1,6,1],[30,-6,1,7],
    [1,-22,1,6],[19,-22,1,6],[10,-17,6,1],[-3,-11,4,1],[40,6,6,1]],
  crates:[[-9,88,2.6],[-7,65,1.3],[4,52,2.5],[5.5,52,1.3],[-17,36,2.5],[32,36,2.6],
    [0,26,2.6],[17,26,1.3],[31,11,2.5],[24,-12,2.6],[-19,-1,2.6],[15,-19,2.5],
    [5,-20,2.5],[14,-25,1.3],[-14,-25,2.5],[26,-1,1.3],[42,-4,2.6],[4,-32,1.3]],
  rocks:[[-24,93,7,8,7],[-10,85,9,8,5],[-23,75,12,10,8],[3,74,13,9,6],
    [-14,61,9,10,6],[10,61,12,8,5],[23,67,8,10,6],[41,73,22,25,13],
    [51,55,14,11,11],[35,48,10,8,5],[16,43,10,10,6],[-5,46,9,8,4],
    [-25,45,9,12,7],[6,34,8,7,3],[25,31,6,7,3],[59,34,8,9,5]],
  extra:[['wreck',-8,71,7.9,3.3,3.5],...bulwarks.map(wall=>['fort',...wall]),...stations.map(([x,z])=>['desk',x,z,2.2,1,1]),
    ['mast',10,-26.6,2,1.6,16],['pine',-8,73,.6,.6,13],['pine',-6,86,.6,.6,12],
    ['pine',0,67,.6,.6,9],['pine',-19,69,.6,.6,12],['pine',7,47,.6,.6,12],
    ['pine',-20,50,.6,.6,14],['pine',13,57,.6,.6,10],['pine',29,56,.6,.6,14]],
  roofs:[[-13.5,21,9.1,4.5,5.5,8],[40.5,21,11.1,4.5,5.5,8]],
  ground(x,z) {
    return -.26*Math.min(29,Math.max(0,z-29))+Math.max(0,-31-x,x-63,-38-z,z-99)*.57
  },
  reserves:4,
  routes:[
    [[-16,52],[-16,42],[-12,38]],[[1,48],[1,39],[6,40]],[[22,52],[28,52],[24,41]],
    [[-9,35],[1,33],[1,38]],[[36,40],[47,40],[45,34]],[[12,31],[17,31],[17,35]],
    [[-9,24],[-14,24],[-14,16]],[[38,19],[38,31]],[[27,27],[31,27]],
    [[-11,12],[-19,12],[-19,8]],[[14,13],[14,4],[19,4]],[[28,10],[28,0]],
    [[-12,-2],[0,-2]], [[-19,-10],[-9,-10]], [[46,1],[36,1]], [[47,-9],[52,-9]],
    [[28,-18],[28,-9]],[[36,-6],[35,1]],[[11,-13],[7,-13],[9,-6]],
    [[-21,-30],[-17,-32]],[[4,-25],[3,-29]],[[17,-29],[17,-24]],
    [[-4,-20],[-4,-14]], [[23,-20],[29,-20],[29,-27]],
    [[45,-31],[39,-25]],[[40,-31],[30,-32]],[[44,-23],[34,-22]],[[38,-35],[18,-35]]
  ],
  build({scene,T,b,metal,glass,cement,ice,field,glow,sign,tower,lights,ground}) {
    const iron=0x333e4a,black=0x1c242d,oxide=0xb63f25
    // The radio lies beside an abandoned transport on the pass.
    field.Hauler.position.set(-8,ground(-8,71),71)
    field.Hauler.rotation.set(0,.15,-.13)
    scene.add(field.Hauler)
    for(const [x,z,w,d,h] of bulwarks) {
      cement.box(0x9aa0a2,x,h*.5,z,w,h,d)
      cement.box(0x596573,x,1,z,w+.28,2,d+.28)
      b.box(iron,x,h-.55,z,w+.44,1,d+.44)
      ice.box(0xfafcff,x,h+.12,z,w+.48,.24,d+.48)
      for(let i=.65;i<w;i+=2.7) {
        const u=x+i-w/2
        b.box(iron,u,h*.54,z+d/2,.27,h*.81,.48)
        if(i+1.9<w) {
          b.box(black,u+1.31,h-2,z+d/2+.06,1.87,.65,.23)
          glass.box(0xffbc6f,u+1.36,h-2,z+d/2+.18,1.55,.26,.03)
        }
      }
    }
    for(const [x,w,label] of [[-13.5,9,'01   /   WEST'],[40.5,11,'02   /   EAST']]) {
      metal.box(iron,x,6.75,21,w,2.5,4.5)
      sign(scene,label,x,6.6,23.29,w*.68,1.3)
      for(const side of [-1,1]) {
        const u=x+side*(w/2-.24)
        b.box(oxide,u,2.74,22,.43,5.46,2.54)
        for(let j=0;j<5;j++) b.box(black,u,.32+j*.52,23.32,.48,.18,.2)
        glow(scene,u,5.21,23.47,0xff461a,4)
      }
      glass.box(0xffd487,x,5.42,22.6,w*.68,.15,.23)
    }
    for(const x of [1,25,53,-23]) {
      metal.box(oxide,x,5.85,23.42,1.72,6.2,.05)
      b.box(0xe3d3ae,x,6.05,23.46,.35,4.4,.05)
    }
    sign(scene,'NORTH   /   RELAY',13,5.8,23.39,12,2.12,'#212c34')
    for(const [x,z,name] of stations) {
      sign(scene,name,x,1.31,z+.071,.95,.44,'#142734','#ffca8c')
      glow(scene,x+.77,1.09,z+.18,0x67ffcd,1.2)
    }
    tower(b,10,0,-26.6,33)
    for(const x of [-22,51]) tower(b,x,13,18,12)
    for(let j=0;j<4;j++) {
      const y=14+j*6
      b.box(oxide,10,y,-26.6,2.55,.61,2.55)
      const lamp=glow(scene,10,y+.44,-25.41,0xff341e,6)
      lights.push(lamp)
    }
    for(const side of [-1,1]) {
      b.beam(iron,10,27,-26.6,10+side*30,0,-34,.046)
      b.beam(iron,10,20,-26.6,10+side*8,6,-11,.046)
    }
    const beacon=glow(scene,10,34.5,-26.6,0xff380d,12)
    const ring=new T.Mesh(new T.RingGeometry(7.88,8,64),new T.MeshBasicMaterial({color:0xffca54,side:T.DoubleSide}))
    ring.position.set(10,.08,-22.7)
    ring.rotation.x=-Math.PI/2
    scene.add(ring)
    sign(scene,'EVAC',-25,6,-34.94,3.2,.98,'#16424b','#83ffcb')
    for(const x of [-30,-20]) cement.box(0x697581,x,3,-39,2,6,8)
    cement.box(0x697581,-25,6,-39,12,1.5,8)
    return (s,t)=>{
      ring.visible=s.broadcast!=null
      beacon.material.color.set(s.stage>=4?0x42ffc3:0xff380d)
      beacon.visible=s.stage>=4 || t%1.2<.94
    }
  }
}
