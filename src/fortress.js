import { finishSurface } from './freight.js'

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
    ['mast',10,-26.6,2,1.6,16],['pine',-13,78,.6,.6,13],['pine',-3.4,87,.6,.6,12],
    ['pine',0,67,.6,.6,9],['pine',-19,69,.6,.6,12],['pine',7,47,.6,.6,12],
    ['pine',-20,50,.6,.6,14],['pine',14,55.2,.6,.6,10],['pine',29,56,.6,.6,14]],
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
    // The reserve comes from behind the east buildings, out of sight of the mast.
    [[51,-13],[39,-25]],[[57,-36],[30,-32]],[[56,-12],[34,-22]],[[60,-14],[18,-35]]
  ],
  build({scene,T,b,metal,glass,cement,ice,field,glow,sign,tower,lights,ground,batch,wear}) {
    const iron=0x333e4a,black=0x1c242d,oxide=0xb63f25
    // The radio lies beside an abandoned transport. Its wheels have sunk into the snow.
    field.Hauler.position.set(-8,ground(-8,71)-.2,71)
    field.Hauler.rotation.set(.03,.15,-.05)
    scene.add(field.Hauler)
    const steel=batch(scene),stone=batch(scene),cloth=batch(scene),rust=batch(scene)
    const frost=new T.ConeGeometry(1,1,5,1,true).rotateX(Math.PI)
    const sides=[-1,1]
    function ledge(x,y,z,w) {
      steel.box(iron,x,y,z,w,.13,.32)
      ice.box(0xf6fcff,x,y+.104,z,w+.04,.095,.34)
      const start=x+Math.sin(z+x)*w*.31
      for(let j=0;j<5;j++) {
        const length=.09+.41*Math.cos(x*3+j*1.8)**4
        ice.shape(frost,0xc0d8eb,start+j*.084-.17,y-length/2,z+.15,.036,length,.039)
      }
    }
    function windowBay(x,y,z,w,h,lit) {
      // The reveals project out to the shutter faces. Panes sit at the wall.
      steel.box(black,x,y,z+.035,w+.14,h+.12,.09)
      const panes=lit?glass:steel
      panes.box(lit || 0x516275,x,y,z+.09,w-.13,h-.16,.028)
      for(const side of sides) {
        steel.box(iron,x+side*w/2,y,z+.135,.125,h,.28)
        steel.box(iron,x,y+side*h/2,z+.11,w+.12,.115,.25)
      }
      steel.box(black,x,y+h*.17,z+.114,w,.058,.05)
      const count=Math.ceil(w/.85)
      for(let j=1;j<count;j++) steel.box(iron,x+w*(j/count-.5),y,z+.136,.067,h,.095)
      ledge(x,y-h/2-.08,z+.15,w+.32)
    }
    function vent(x,y,z,w) {
      steel.box(black,x,y,z,w,.87,.16)
      for(let j=-2;j<=2;j++) steel.box(0x8393a3,x,y+j*.14,z+.11,w-.13,.067,.13)
      ledge(x,y+.48,z+.04,w+.09)
    }
    function door(x,z,wide) {
      const w=wide?3.65:1.48,h=wide?3.23:2.46
      steel.box(black,x,h/2,z+.05,w+.32,h+.16,.18)
      if(wide) {
        metal.box(0x848c95,x,h/2,z+.14,w,h,.045)
        for(let j=1;j<7;j++) steel.box(iron,x,j*h/7,z+.18,w,.055,.06)
      } else {
        steel.box(0x798b90,x,h/2,z+.14,w,h,.054)
        steel.box(black,x,1.66,z+.18,.69,.42,.05)
        glass.box(0x927f63,x,1.66,z+.21,.59,.29,.02)
        steel.box(black,x+.47,1.06,z+.2,.22,.08,.07)
        for(const y of [.36,2.09]) rust.box(0xd5c4a2,x-.69,y,z+.2,.13,.28,.075)
      }
      ledge(x,h+.16,z+.15,w+.58)
      steel.box(black,x,h+.48,z+.14,.96,.26,.24)
      glass.box(0xffda96,x,h+.46,z+.27,.79,.128,.04)
      if(wide && (x===13 || x===39)) {
        const light=new T.PointLight(0xffbb77,9,4.4)
        light.position.set(x,h+.31,z+.78)
        scene.add(light)
      }
    }
    for(const [i,[x,z,w,d,h]] of bulwarks.entries()) {
      const rampart=i<3,gate=i>=3 && i<=6
      // The gate towers overlap the curtain wall. Stagger the facing to avoid coplanar faces.
      const face=z+d/2-(rampart?.04:0)
      cement.box(gate?0xa9b0b6:0xbcc2ca,x,h/2,z-(rampart?.02:0),w,h,d-(rampart?.04:0))
      stone.box(0x9eafc3,x,.91,z,w+(gate?.12:.06),1.82,d+(gate?.14:.05))
      steel.box(iron,x,h-.27,z,w+.3,.54,d+.34)
      ice.box(0xfafcff,x,h+.1,z,w+.46,.2,d+.48)
      if(rampart) {
        // Leave the middle bays free for the relay sign and colours.
        if(i===1) {
          steel.box(iron,13,5.8,23.2,12.2,2.31,.35)
          ledge(13,7.01,23.34,12.35)
          for(const side of sides) {
            const u=13+side*6.67
            cement.box(0x929aa0,u,3.75,23.08,.69,7.5,.4)
            stone.box(0xa2a9ad,u,1.23,23.13,.9,2.46,.42)
            ledge(u,2.5,23.23,.98)
            const pipe=u+side*.56
            rust.beam(0xfbc296,pipe,.15,23.16,pipe,7.67,23.16,.13)
            for(const y of [.63,2.15,4.4,6.78]) steel.box(iron,pipe,y,23.16,.32,.13,.35)
          }
          for(const u of [4,8.5,13,17.5,22]) {
            if(u===13) door(u,face,true)
            else vent(u,2.6,face+.065,2.25)
          }
        }
      } else {
        const bays=w>12?4:w>7?3:2
        const span=(w-1.38)/bays
        for(let j=0;j<bays;j++) {
          if(h<6 && j===1) continue
          const u=x+span*(j+.5-bays/2)
          if(!gate && (i+j)%4===1) vent(u,h-1.48,face+.045,span*.69)
          else windowBay(u,h-(gate?1.95:1.54),face,span-.48,gate?1.94:1.18,
            (i+j)%3===0?0:(i+j)%2?0xedaf69:0xa99676)
        }
        if(gate) {
          for(const side of sides) vent(x+side*1.2,6.6,face+.07,1.47)
          if(w===6) door(x,face,false)
        } else if(i!==9) door(x,face,w>=10)
      }
      for(const side of sides) {
        const u=x+side*(w/2-.34)
        cement.box(0x939ea9,u,h*.47,face+.075,.54,h*.94,.29)
        stone.box(0x8695a0,u,1.32,face+.12,.66,2.64,.32)
        ledge(u,2.68,face+.17,.7)
        // Drain runs on the flanks, visible on approach through either gate.
        const edge=x+side*(w/2+.12)
        rust.beam(0xbdb3af,edge,.24,z,edge,h-.33,z,.112)
        for(let y=.58;y<h-.35;y+=2.28) steel.box(iron,edge,y,z,.274,.11,.32)
        if(d>=7) {
          steel.box(iron,edge,2.95,z-d*.25,.19,1.18,1.8)
          for(let j=-3;j<=3;j++) steel.box(0x8191a6,edge+side*.11,2.95+j*.13,z-d*.25,.13,.07,1.61)
          ice.box(0xffffff,edge,3.6,z-d*.25,.3,.15,1.91)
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
    // Corrugate the cloth across the hanging rod. The hem hangs unevenly under its own weight.
    const flag=new T.PlaneGeometry(1.82,5.2,16,16).toNonIndexed()
    const vertices=flag.attributes.position,colors=[]
    for(let i=0;i<vertices.count;i+=3) {
      const row=Math.floor(i/96),column=Math.floor(i/6)%16
      const stripe=row===1 || row===14 || (Math.abs(column-7.5)+Math.abs(row-7.5)===4)
      const tint=new T.Color(stripe?0xffe4ad:0xee4526)
      for(let j=i;j<i+3;j++) {
        const x=vertices.getX(j),y=vertices.getY(j),t=.5-y/5.2
        const fold=Math.cos(x*14+t*1.5)
        vertices.setXYZ(j,x,y-.14*t*(1-x*x),(.048+t*.035)*fold+.038*t*Math.sin(x*7))
        tint.clone().multiplyScalar(.8+.2*fold).toArray(colors,3*j)
      }
    }
    flag.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(colors),3))
    flag.computeVertexNormals()
    for(const x of [1,25,53,-23]) {
      steel.beam(iron,x-1.24,7.68,23.48,x+1.24,7.68,23.48,.075)
      for(const side of sides) steel.box(iron,x+side*1.11,7.68,23.23,.12,.18,.66)
      cloth.shape(flag,null,x,5.07,23.48,1,1,1)
    }
    sign(scene,'NORTH   /   RELAY',13,5.8,23.39,12,2.12,'#212c34')
    for(const [x,z,name] of stations) {
      sign(scene,name,x,1.31,z+.071,.95,.44,'#142734','#ffca8c')
      glow(scene,x+.77,1.09,z+.18,0x67ffcd,1.2)
      // Insulated field receiver and antenna on the end bay of the console.
      const u=x-.83
      steel.box(0x5e7167,u,1.19,z-.1,.45,.37,.46)
      steel.box(black,u,1.19,z+.14,.39,.29,.038)
      glass.box(0xa1d9c7,u,1.24,z+.165,.3,.092,.018)
      for(const dx of [-.12,0,.12]) steel.beam(0xa5acaa,u+dx,1.12,z+.15,u+dx,1.12,z+.2,.04)
      steel.beam(iron,u-.15,1.37,z-.25,u-.15,1.92,z-.25,.017)
      ice.box(0xf0f6ff,u,1.395,z-.12,.46,.055,.36)
      for(const side of sides) {
        steel.box(iron,x+side*1.08,.49,z,.09,.94,1.01)
        rust.box(0xc4a086,x+side*1.08,.11,z,.13,.16,1.02)
      }
    }
    // Anchor the mast in a low concrete plinth. Keep the cabinets inside the mast footprint.
    cement.box(0xacb8c1,10,.35,-26.6,2,.7,1.6)
    steel.box(iron,10,.74,-26.6,2,.1,1.6)
    for(const side of sides) {
      const x=10+side*.47
      steel.box(0x718797,x,1.66,-26.25,.89,1.77,.89)
      steel.box(iron,x,1.66,-25.79,.79,1.58,.05)
      vent(x,1.39,-25.74,.65)
      glass.box(side>0?0xea613c:0x80daab,x,2.06,-25.74,.21,.06,.04)
      ice.box(0xf6fcff,x,2.6,-26.25,.94,.12,.97)
      for(let j=0;j<3;j++) {
        const u=x+side*(.13*j-.17)
        steel.beam(j===0?oxide:black,u,2.56,-26.32,u,5+j*.32,-26.32,.049)
        steel.beam(black,u,5+j*.32,-26.32,10,5.45+j*.32,-26.6,.049)
      }
    }
    finishSurface(T,steel,wear,'steel',1,2.4)
    finishSurface(T,stone,wear,'masonry',2,1.48)
    finishSurface(T,rust,wear,'rust',2.5,1.2)
    finishSurface(T,cloth,wear,'fabric',.25,3)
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
