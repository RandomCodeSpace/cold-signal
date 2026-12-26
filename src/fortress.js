import { finishSurface } from './freight.js'

const bulwarks=[
  // The middle wall ends inside the gate towers, so no two faces share a plane.
  [-25,21,14,4,9],[13,21,43.9,4,8],[55,21,18,4,9],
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
  build({scene,T,b,glass,cement,ice,field,glow,mesh,sign,texture,tower,lights,ground,batch,wear,bevel,faceLamp,omitFaces,mounted,shaded}) {
    const iron=0x333e4a,black=0x1c242d,oxide=0xb63f25
    // The radio lies beside an abandoned transport. Its wheels have sunk into the snow.
    field.Hauler.position.set(-8,ground(-8,71)-.2,71)
    field.Hauler.rotation.set(.03,.15,-.05)
    scene.add(field.Hauler)
    const steel=batch(scene),stone=batch(scene),cloth=batch(scene),rust=batch(scene)
    const sides=[-1,1]
    const facing=turn=>new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),turn)
    const outward={[-1]:facing(-Math.PI/2),1:facing(Math.PI/2)}
    // One continuous return from the outside of the frame to the dark backing.
    function reveal(w,h,lip,depth) {
      const points=[],colors=[],indices=[]
      for(const [inset,z,gain] of [[0,-depth,.44],[0,0,1],[lip,0,.92],[lip,-depth*.48,.14]]) {
        const k=points.length/3
        for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
          points.push(a*(w/2-inset),b*(h/2-inset),z)
          colors.push(.07*gain,.094*gain,.126*gain)
        }
        if(k) for(let i=0;i<4;i++) {
          const a=k+i,b=k+(i+1)%4
          indices.push(a-4,b-4,b,a-4,b,a)
        }
      }
      indices.push(12,13,14,12,14,15)
      const frame=new T.BufferGeometry()
      frame.setAttribute('position',new T.Float32BufferAttribute(points,3))
      frame.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      frame.setIndex(indices)
      const edged=frame.toNonIndexed()
      edged.computeVertexNormals()
      return edged
    }
    function snow(x,y,z,w,h,d,rot) {
      const cap=new T.BoxGeometry(w,h,d,Math.ceil(w/8),2,1),p=cap.attributes.position
      for(let i=0;i<p.count;i++) {
        if(p.getY(i)<h*.4) continue
        const u=p.getX(i),v=p.getZ(i)
        p.setXYZ(i,u*(1-.056/w),h*(.52+.105*Math.sin((x+u)*3.5+z+v)),v*(1-.072/d))
      }
      cap.computeVertexNormals()
      ice.shape(shaded(cap,0xf6fcff,(_,v)=>v<0?.74:1),null,x,y,z,1,1,1,rot)
    }
    const frost=shaded(new T.ConeGeometry(1,1,5,1,true).rotateX(Math.PI),0xbad6e9,(_,v)=>v>0?.69:1.45)
    // Snow hides the shelf tops. The backs of the window frames end inside the wall.
    const shelf=omitFaces(new T.BoxGeometry(),2),flush=omitFaces(new T.BoxGeometry(),5)
    function ledge(x,y,z,w) {
      steel.shape(shelf,iron,x,y,z,w,.13,.32)
      snow(x,y+.104,z,w+.04,.095,.34)
      const reach=w/2-.214,start=x+T.MathUtils.clamp(Math.sin(z+x)*w*.31,-reach,reach)
      for(let j=0;j<5;j++) {
        const length=.09+.41*Math.cos(x*3+j*1.8)**4
        const radius=.027+length*.021,shift=.005*Math.sin(j*2.1+x+z)
        ice.shape(frost,null,start+j*.084-.17+shift,y+.044-length/2,z+.174+shift,radius,length+.088,.032)
      }
    }
    // The rails close the tops and bottoms of the mullions and the ends of the crossbar.
    const upright=omitFaces(new T.BoxGeometry(),2,3),crossbar=omitFaces(new T.BoxGeometry(),0,1)
    function windowBay(x,y,z,w,h,lit) {
      const count=Math.ceil(w/.85)
      steel.shape(flush,black,x,y,z+.035,w+.14,h+.12,.09)
      const pane=shaded(new T.PlaneGeometry(1,1,count*2,2),lit || 0x52677b,(u,v)=>
        (.97-.73*v*v)*(1-.21*Math.cos(2*Math.PI*(u+.5)*count))*(.9+.1*Math.sin(x+13*u)))
      const panes=lit?glass:steel
      panes.shape(pane,null,x,y,z+.102,w-.12,h-.11,1)
      for(const side of sides) {
        steel.shape(flush,iron,x+side*w/2,y,z+.135,.125,h,.28)
        steel.shape(flush,iron,x,y+side*h/2,z+.11,w+.12,.115,.25)
      }
      steel.shape(crossbar,black,x,y+h*.17,z+.114,w,.058,.05)
      for(let j=1;j<count;j++) steel.shape(upright,iron,x+w*(j/count-.5),y,z+.136,.067,h,.095)
      ledge(x,y-h/2-.08,z+.15,w+.32)
    }
    // A folded blade slopes down towards the weather. Its ends sit inside the returns.
    const blade=new T.PlaneGeometry(1,1,1,4)
    for(const [j,[y,z]] of [[.065,-.15],[-.021,-.019],[-.034,-.008],[-.055,-.008],[.043,-.15]].entries()) {
      blade.attributes.position.setXYZ(j*2,-.5,y,z).setXYZ(j*2+1,.5,y,z)
    }
    blade.computeVertexNormals()
    shaded(blade,0x909da8,(_,y,z)=>z<-.1?.27:y<-.05?.6:1.15)
    function grille(x,y,z,w,h,n,pitch,rot) {
      // The narrower cabinet grilles have shallow frames under the projecting blades.
      const inset=w<1?.06:0
      steel.shape(reveal(w,h,.058,inset?.21:.3),null,x,y,z-inset,1,1,1,rot)
      for(let j=-n;j<=n;j++) steel.shape(blade,null,x,y+j*pitch,z,w-.11,1,1,rot)
    }
    function vent(x,y,z,w) {
      grille(x,y,z+.165,w,.87,2,.14)
      ledge(x,y+.48,z+.04,w+.09)
    }
    // The small fittings are dull plated metal. Use the mean finish colours
    // on the heads and handles so broad steel grain does not cross them.
    const plating=0x2b343e
    const grip=[[.141,-.249],[.23,-.249],[.26,-.219],[.26,.219],[.23,.249],[.141,.249],
      [.141,.196],[.2,.196],[.21,.185],[.21,-.185],[.2,-.196],[.141,-.196]]
    const pull=new T.ExtrudeGeometry(new T.Shape(grip.map(([z,y])=>new T.Vector2(-z,y))),
      {depth:.055,bevelEnabled:false}).rotateY(Math.PI/2).translate(-.0275,0,0)
    const port=shaded(new T.PlaneGeometry(.59,.29,2,2),0xb49972,(x,y)=>1-.29*Math.abs(x)-9*y*y)
    const hinge=bevel(.13,.28,.075,.012)
    const hood=bevel(.96,.26,.266,.018),lens=shaded(bevel(.79,.128,.04,.012),0xffdf9a,(_,y,z)=>z>.015?1:.63)
    function door(x,z,wide) {
      const w=wide?3.65:1.48,h=wide?3.23:2.46
      steel.shape(reveal(w+.32,h+.16,.13,.2),null,x,h/2,z+.165,1,1,1)
      const skin=shaded(new T.BoxGeometry(w,h,.045,2,3,1),wide?0x58646b:0x798b90,
        (u,v)=>v<-h*.4?.52:(v>h*.4?.81:1)*(1-.23*Math.abs(u)/w))
      steel.shape(omitFaces(skin,2,3,5),null,x,h/2,z+.126,1,1,1)
      if(wide) {
        steel.box(black,x,h/2,z+.162,.05,h,.032)
        steel.box(0xd39a35,x,.15,z+.164,w,.2,.036)
        for(const side of sides) b.shape(pull,0x171e25,x+side*.24,1.15,z,1,1,1)
        // Return each horizontal rib into the centre joint to keep the two leaves separate.
        const rib=new T.PlaneGeometry(w,.055,4,3),p=rib.attributes.position
        for(let i=0;i<p.count;i++) {
          const u=[-w/2,-.034,0,.034,w/2][i%5],v=i/5|0
          p.setXYZ(i,u,[.031,.017,-.017,-.031][v],v===0 || v===3 || u===0?.144:.2)
        }
        rib.computeVertexNormals()
        shaded(rib,0x46515c,(u,v)=>!u?.28:v>0?1.12:.69)
        for(let j=1;j<7;j++) steel.shape(rib,null,x,j*h/7,z,1,1,1)
      } else {
        steel.shape(reveal(.69,.42,.043,.071),null,x,1.66,z+.208,1,1,1)
        glass.shape(port,null,x,1.66,z+.191,1,1,1)
        steel.shape(bevel(.22,.067,.084,.016),0x28323c,x+.47,1.06,z+.188,1,1,1)
        for(const y of [.36,2.09]) b.shape(hinge,0x693a20,x-.69,y,z+.182,1,1,1)
      }
      ledge(x,h+.16,z+.15,w+.58)
      steel.shape(hood,black,x,h+.48,z+.119,1,1,1)
      glass.shape(lens,null,x,h+.46,z+.265,1,1,1)
      if(wide && (x===13 || x===39)) {
        const light=new T.PointLight(0xffbb77,9,4.4)
        light.position.set(x,h+.31,z+.78)
        scene.add(light)
      }
    }
    function masonry(tint,x,z,w,h,d) {
      const base=new T.BoxGeometry(w,h,d,Math.ceil(w/10),2,1)
      shaded(base,tint,(u,v,t)=>(v<0?.53:v>0?.88:1)*(.95+.07*Math.sin((x+u)*1.4+z+t)))
      // Only the narrow plinths sit against the wall. The wide foundations wrap around it.
      stone.shape(d<1?omitFaces(base,3,5):omitFaces(base,3),null,x,h/2,z,1,1,1)
    }
    const pipe=shaded(new T.CylinderGeometry(1,1,1,12,1,true),0xc3b6ab,(_,v)=>v<0?.64:1)
    // The back of the band is flat against the wall, the front wraps around the pipe.
    const collar=new T.CylinderGeometry(1,1,1,6,1,true,-.75*Math.PI,1.5*Math.PI),wall=collar.attributes.position
    for(let i=0;i<wall.count;i++) if(wall.getZ(i)<-.7) wall.setZ(i,-1.24)
    collar.computeVertexNormals()
    const pier=omitFaces(new T.BoxGeometry(),3,5)
    const cornice=shaded(shelf.clone(),iron,(_,v)=>v<0?.58:1.15)
    for(const [i,[x,z,w,d,h]] of bulwarks.entries()) {
      const rampart=i<3,gate=i>=3 && i<=6
      // The gate towers overlap the curtain wall. Stagger the facing to avoid coplanar faces.
      const face=z+d/2-(rampart?.04:0)
      cement.shape(upright,gate?0xa9b0b6:0xbcc2ca,x,h/2,z-(rampart?.02:0),w,h,d-(rampart?.04:0))
      masonry(0x9eafc3,x,z,w+(gate?.12:.06),1.82,d+(gate?.14:.05))
      steel.shape(cornice,null,x,h-.27,z,w+.3,.54,d+.34)
      snow(x,h+.1,z,w+.46,.2,d+.48)
      if(rampart) {
        // Leave the middle bays free for the relay sign and colours.
        if(i===1) {
          steel.shape(bevel(12.2,2.31,.43,.019),iron,13,5.8,23.171,1,1,1)
          ledge(13,7.01,23.34,12.35)
          for(const side of sides) {
            const u=13+side*6.67
            cement.shape(pier,0x929aa0,u,3.75,23.08,.69,7.5,.4)
            const foot=u-side*.018,drain=u+side*.576
            masonry(0xa2a9ad,foot,23.13,.88,2.46,.42)
            ledge(foot,2.5,23.23,.894)
            rust.shape(pipe,null,drain,3.91,23.16,.12,7.52,.12)
            for(const y of [.63,2.15,4.4,6.78]) steel.shape(collar,iron,drain,y,23.16,.148,.104,.164)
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
        cement.shape(pier,0x939ea9,u,h*.47,face+.075,.54,h*.94,.29)
        masonry(0x8695a0,u,face+.12,.66,2.64,.32)
        ledge(u,2.68,face+.17,.7)
        // Drain runs on the flanks, visible on approach through either gate.
        const edge=x+side*(w/2+.12)
        rust.shape(pipe,null,edge-side*.01,h/2-.045,z,.11,h-.57,.11)
        for(let y=.58;y<h-.35;y+=2.28) steel.shape(collar,iron,edge,y,z,.132,.097,.126,outward[side])
        if(d>=7) {
          grille(edge+side*.165,2.95,z-d*.25,1.8,1.18,3,.13,outward[side])
          snow(edge+side*.02,3.6,z-d*.25,1.91,.15,.3,outward[side])
        }
      }
    }
    // A shallow hexagon seats each bolt in the plate. The hidden end is open.
    const hex=new T.CylinderGeometry(.036,.042,.018,6,1,true).rotateX(Math.PI/2).rotateZ(Math.PI/6)
    hex.setIndex([...hex.index.array,0,1,2,0,2,3,0,3,4,0,4,5])
    const bolt=shaded(hex.toNonIndexed(),0xacaba1,(_,y,z)=>z<0?.37:1)
    bolt.computeVertexNormals()
    const slash=new T.BufferGeometry()
    slash.setAttribute('position',new T.Float32BufferAttribute([-.5,-.5,0,.5,0,0,.5,.5,0,-.5,-.5,0,.5,.5,0,-.5,0,0],3))
    slash.computeVertexNormals()
    const warning=shaded(new T.BoxGeometry(.38,1.9,.05,1,2,1),0xe5a634,(_,v)=>v<0?.71:v>0?.9:1)
    const column=shaded(bevel(.43,5.46,2.54,.018),oxide,(_,v)=>v<0?.72:1)
    const footplate=shaded(bevel(.58,.64,2.7,.014),iron,(_,v)=>v<0?.51:1)
    const signal=bevel(.34,.32,.52,.026)
    const glassCap=shaded(bevel(.24,.2,.07,.023),0xff6a3c,(_,v,t)=>t<.03?.66:1.1)
    const rib=shaded(new T.BoxGeometry(),0x566572,(_,v)=>v>0?.65:1)
    for(const [x,w,label] of [[-13.5,9,'01   /   WEST'],[40.5,11,'02   /   EAST']]) {
      const beam=shaded(new T.BoxGeometry(w,2.5,4.53,2,2,1),iron,(u,v)=>v<0?.56:Math.abs(u)>.1?.84:1)
      steel.shape(beam,null,x,6.75,21.015,1,1,1)
      sign(scene,label,x,6.6,23.29,w*.68,1.3)
      // Flanges with bolts at the front, stiffeners beside the sign and ribs on the underside.
      for(const y of [5.59,7.91]) {
        steel.box(0x4d5b68,x,y,23.27,w+.04,.2,.12)
        for(let j=0;j<=w*2;j++) b.shape(bolt,null,x-w/2+.1+j*(w-.2)/Math.floor(w*2),y,23.335,1,1,1)
      }
      for(const u of [-.46,-.38,.38,.46]) steel.shape(flush,0x4d5b68,x+u*w,6.75,23.26,.08,2.1,.1)
      for(const z of [19,19.9,20.8,21.7]) steel.shape(rib,null,x,5.46,z,w-.7,.12,.14)
      for(const u of [-.25,.25]) steel.shape(rib,null,x+u*w,5.45,20.4,.16,.16,3.2)
      steel.box(black,x,5.48,22.6,w*.68+.22,.14,.4)
      for(const side of sides) {
        const u=x+side*(w/2-.24)
        steel.shape(column,null,u,2.74,22,1,1,1)
        steel.shape(footplate,null,u,.32,22,1,1,1)
        steel.box(iron,u,5.36,22,.52,.24,2.64)
        steel.box(0x8f3120,u,3.42,22,.49,.62,2.6)
        for(const y of [3.2,3.64]) {
          for(const dx of [-.15,0,.15]) b.shape(bolt,null,u+dx,y,23.304,1,1,1)
          // The middle head sits on the vertical strap.
          for(let j=0;j<7;j++) b.shape(bolt,null,u-side*(j===3?.265:.249),y,20.95+j*.35,1,1,1,outward[-side])
        }
        for(const z of [20.78,22,23.22]) steel.box(0x9d3621,u-side*.23,2.9,z,.06,4.6,.12)
        steel.shape(warning,null,u,1.6,23.28,1,1,1)
        for(let j=0;j<5;j++) steel.shape(slash,black,u,.89+j*.355,23.309,.38,.4,1)
        steel.shape(signal,black,u,4.86,23.5,1,1,1)
        glass.shape(glassCap,null,u,4.86,23.79,1,1,1)
        glow(scene,u,4.86,23.98,0xff461a,2.8)
      }
      const strip=shaded(bevel(w*.68,.15,.23,.022),0xffd487,(_,v)=>v<-.06?1:.59)
      glass.shape(strip,null,x,5.42,22.6,1,1,1)
    }
    // Keep more samples across the folds than down the nearly straight hanging cloth.
    const flag=new T.PlaneGeometry(1.82,5.2,32,6)
    const vertices=flag.attributes.position,colors=[]
    for(let i=0;i<vertices.count;i++) {
      const x=vertices.getX(i),y=vertices.getY(i),t=.5-y/5.2
      const fold=Math.cos(x*14+1.35*t+.46*Math.sin(6*x+t))
      const sag=.14*t*(1-x*x)+.015*t*Math.sin(x*10+.8)
      vertices.setXYZ(i,x,y-sag,(.048+.03*t)*fold+.036*t*Math.sin(x*7))
      new T.Color(0xee4526).multiplyScalar(.77+.19*fold+.05*t).toArray(colors,i*3)
    }
    flag.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    flag.computeVertexNormals()
    // The emblem is painted on the same folds. It takes its shade from the cloth.
    const emblem=texture(384,(ctx,n)=>{
      ctx.fillStyle=ctx.strokeStyle='#ffe4ad'
      ctx.globalAlpha=.008
      ctx.fillRect(0,0,n,2*n)
      ctx.globalAlpha=.94
      ctx.scale(n/1.82,2*n/5.2)
      ctx.translate(.91,2.6)
      const diamond=(w,h)=>{
        ctx.beginPath()
        for(const [x,y] of [[0,-h],[w,0],[0,h],[-w,0]]) ctx.lineTo(x,y)
        ctx.closePath()
      }
      ctx.lineWidth=.12
      diamond(.5,1.4)
      ctx.stroke()
      diamond(.2,.56)
      ctx.fill()
      for(const y of [-2.24,1.94]) ctx.fillRect(-.91,y,1.82,.3)
    },768)
    emblem.anisotropy=4
    const paint=flag.clone(),red=new T.Color(0xee4526).r
    paint.setAttribute('color',new T.Float32BufferAttribute(colors.map((_,i)=>colors[i-i%3]/red),3))
    const prints=new T.InstancedMesh(paint,new T.MeshLambertMaterial({map:emblem,vertexColors:true,transparent:true,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}),4)
    for(const [i,x] of [1,25,53,-23].entries()) prints.setMatrixAt(i,new T.Matrix4().makeTranslation(x,5.07,23.48))
    prints.computeBoundingBox()
    prints.boundingSphere=prints.boundingBox.getBoundingSphere(new T.Sphere())
    scene.add(prints)
    const rod=new T.CylinderGeometry(.075,.075,2.48,12).rotateZ(Math.PI/2)
    const bracket=bevel(.12,.18,.66,.013)
    for(const x of [1,25,53,-23]) {
      b.shape(rod,plating,x,7.68,23.48,1,1,1)
      for(const side of sides) b.shape(bracket,plating,x+side*1.11,7.68,23.23,1,1,1)
      cloth.shape(flag,null,x,5.07,23.48,1,1,1)
    }
    sign(scene,'NORTH   /   RELAY',13,5.8,23.39,12,2.12,'#212c34')
    const receiver=shaded(bevel(.45,.38,.46,.022),0x687760,(_,y,z)=>y<-.15?.58:z>.2?.82:1)
    const radioFace=reveal(.39,.29,.014,.038)
    const readout=shaded(bevel(.3,.092,.018,.007),0xa1d9c7,(_,y,z)=>z<0?.49:y>0?.85:1.07)
    function capped(top,base,h,n,steps=1) {
      const rod=new T.CylinderGeometry(top,base,h,n,steps)
      rod.setIndex(Array.from(rod.index.array.slice(0,rod.groups[2].start)))
      return rod
    }
    const dial=capped(.033,.042,.056,12,2),rim=dial.attributes.position
    for(let i=0;i<rim.count;i++) if(!rim.getY(i)) rim.setY(i,.021)
    dial.computeVertexNormals()
    shaded(dial,0x8e9491,(_,y)=>y<0?.36:y<.025?1.1:.82).rotateX(Math.PI/2)
    const whip=capped(.011,.019,.55,8)
    const rail=shaded(bevel(.09,.94,1.01,.009),iron,(_,y)=>y<0?.58:1.13)
    const shoe=shaded(bevel(.11,.19,1.02,.014),0xa49787,(_,y)=>y<0?.48:1)
    for(const [x,z,name] of stations) {
      const panel=sign(scene,name,x,1.31,z+.071,.95,.44,'#142734','#ffca8c')
      // The existing screen is set back behind a deep lip. Shade just its margins.
      const image=panel.material.map.image,ctx=image.getContext('2d')
      for(const [w,h] of [[image.width,0],[0,image.height]]) {
        const fade=ctx.createLinearGradient(0,0,w,h)
        fade.addColorStop(0,'#03091199')
        fade.addColorStop(.036,'#03091100')
        fade.addColorStop(.972,'#03091100')
        fade.addColorStop(1,'#03091177')
        ctx.fillStyle=fade
        ctx.fillRect(0,0,image.width,image.height)
      }
      const lamp=glow(scene,x+.77,1.09,z+.18,0x67ffcd,1.2)
      // Aim the flare at the recessed lens while retaining the original mounting point.
      lamp.onBeforeRender=function(renderer,scene,camera) {
        this.position.y=1.064
        faceLamp.call(this,renderer,scene,camera)
        this.position.y=1.09
      }
      const u=x-.83
      steel.shape(receiver,null,u,1.185,z-.1,1,1,1)
      steel.shape(radioFace,null,u,1.19,z+.164,1,1,1)
      glass.shape(readout,null,u,1.24,z+.151,1,1,1)
      for(const dx of [-.12,0,.12]) b.shape(dial,null,u+dx,1.12,z+.171,1,1,1)
      b.shape(whip,plating,u-.15,1.645,z-.25,1,1,1)
      snow(u,1.395,z-.12,.46,.055,.36)
      for(const side of sides) {
        steel.shape(rail,null,x+side*1.08,.49,z,1,1,1)
        rust.shape(shoe,null,x+side*1.074,.095,z,1,1,1)
      }
    }
    // The ground rises behind the back wall. Project the existing fourteen painted bays
    // onto that wall from the eye, so the rails stay straight even from the side.
    function tunnelView(back,rail) {
      const far=texture(512,(ctx,n)=>{
        const shade=ctx.createLinearGradient(0,0,0,168)
        for(const [at,c] of [[0,'#ced4d8'],[.28,'#fff5df'],[.78,'#b3b9c2'],[1,'#ced4d8']]) shade.addColorStop(at,c)
        ctx.fillStyle=shade
        ctx.fillRect(0,0,n,168)
        ctx.fillStyle='#524f49'
        ctx.fillRect(0,168,n,168)
        ctx.globalCompositeOperation='multiply'
        for(const x of [0,256]) for(const y of [0,256]) ctx.drawImage(wear.image,x,y,256,256)
        ctx.globalCompositeOperation='source-over'
        const halo=ctx.createRadialGradient(256,213,11,256,213,145)
        halo.addColorStop(0,'#ffd58a92')
        halo.addColorStop(1,'#ffca7800')
        ctx.fillStyle=halo
        ctx.fillRect(0,168,n,168)
        ctx.fillStyle='#161d25'
        ctx.fillRect(206,199,100,28)
        ctx.fillStyle='#ffe6af'
        ctx.fillRect(212,204,88,18)
        ctx.fillStyle='#10121a88'
        for(const y of [164,332]) ctx.fillRect(0,y,n,2)
      },336)
      far.anisotropy=4
      const points=[],uv=[],shades=[],order=[]
      // Follow the section around the floor, the tray, the ceiling and the two pipes.
      let x=-3.98,y=.1
      function run(u,v,tint,metal=false) {
        const lamp=y===5.23 && v===y,wall=x===u
        for(let i=0;i<14;i++) {
          const k=points.length/3
          for(const [a,b,t] of [[x,y,0],[u,v,0],[u,v,1],[x,y,1]]) {
            points.push(a,b,-3*(i+t))
            if(metal) uv.push(.5,.86)
            else uv.push(.5+(wall?b-2.625:a)/8,(lamp?.5:1)-(.003+.494*t))
            new T.Color(tint).multiplyScalar((1-(i+t)/15)**1.9).toArray(shades,shades.length)
          }
          order.push(k,k+1,k+2,k,k+2,k+3)
        }
        x=u
        y=v
      }
      for(const side of sides) {
        for(const [u,v] of rail) {
          const low=Math.min(y,v),steel=low>.215?0x91acd3:low>.17?0x485365:0x505363
          run(side*.76+u,v,y===.1 && v===.1?0x515965:steel,y!==.1 || v!==.1)
        }
      }
      run(3.98,.1,0x515965)
      run(3.98,3.69,0x605d59)
      run(3.65,3.69,0x1a202b,true)
      run(3.65,3.95,0x303b48,true)
      run(3.98,3.95,0x536070,true)
      run(3.98,5.23,0x726a5f)
      run(-3.98,5.23,0xffffff)
      for(const h of [4.08,3.7]) {
        run(-3.98,h+.085,0x726a5f)
        run(-3.86,h+.085,0x774225,true)
        run(-3.775,h+.035,0xa86239,true)
        run(-3.775,h-.035,0x814525,true)
        run(-3.86,h-.085,0x492a20,true)
        run(-3.98,h-.085,0x321e17,true)
      }
      run(-3.98,.1,0x605d59)
      const k=points.length/3
      for(const [a,b] of [[x,y],[-x,y],[-x,5.23],[x,5.23]]) {
        points.push(a,b,-42)
        uv.push(.5,.86)
        shades.push(.002,.003,.004)
      }
      order.push(k,k+1,k+2,k,k+2,k+3)
      const lining=new T.BufferGeometry()
      lining.setIndex(order)
      lining.setAttribute('position',new T.Float32BufferAttribute(points,3))
      lining.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      lining.setAttribute('color',new T.Float32BufferAttribute(shades,3))
      // The projection below keeps all fourteen bays within the 8 m by 5.25 m opening.
      lining.boundingSphere=new T.Sphere(new T.Vector3(0,2.625,0),Math.hypot(4,2.625))
      const view=mesh(scene,lining,new T.MeshBasicMaterial({map:far,vertexColors:true,fog:false}),-25,0,back)
      view.onBeforeRender=function(renderer,scene,camera) {
        const {x,y,z}=camera.position,k=.999/Math.max(.1,z-back)
        // Keep one thousandth of the depth so the rail head occludes its web.
        this.matrixWorld.set(1,0,-k*T.MathUtils.clamp(x,-28.98,-21.02),-25,
          0,1,-k*T.MathUtils.clamp(y,.1,5.23),0, 0,0,.001-back*k,back, 0,0,-k,1)
      }
      view.onAfterRender=function() {this.matrixWorld.copy(this.matrix)}
    }
    function tunnel() {
      const back=-38.1,length=-35-back,middle=(back-35)/2
      const edge=[[-.066,.1],[-.06,.116],[-.012,.13],[-.012,.177],[-.036,.19],[-.034,.216],[-.026,.225]]
      const rail=[...edge,...edge.map(([x,y])=>[-x,y]).reverse()]
      tunnelView(back,rail)
      function tint(geo,paint) {
        const {position}=geo.attributes,shades=[]
        for(let i=0;i<position.count;i++) {
          paint(position.getX(i),position.getY(i),position.getZ(i)).toArray(shades,3*i)
        }
        geo.setAttribute('color',new T.Float32BufferAttribute(shades,3))
        return geo
      }
      // The narrow intervals on the slab carry the shade at the rail feet.
      const slab=new T.BoxGeometry(8,.2,3.3,11,1,2),p=slab.attributes.position
      const cuts=[-4,-3.7,-1,-.84,-.76,-.68,.68,.76,.84,1,3.7,4]
      for(let i=0;i<p.count;i++) p.setX(i,cuts[Math.round((p.getX(i)+4)*11/8)])
      tint(slab,(x,y,z)=>{
        const gap=Math.abs(Math.abs(x)-.76)
        const shade=gap<.02?.25:gap<.1?.48:Math.abs(x)>3.9?.53:1
        return new T.Color(0x919798).multiplyScalar(shade*(.95+.15*Math.cos(z*4)))
      })
      cement.shape(omitFaces(slab,3,5),null,-25,0,-36.5,1,1,1)
      const lamps=[-35.9,-37.4]
      for(const lining of [
        new T.PlaneGeometry(length,5.25,4,5).rotateY(Math.PI/2).translate(-28.98,2.625,middle),
        new T.PlaneGeometry(length,5.25,4,5).rotateY(-Math.PI/2).translate(-21.02,2.625,middle),
        new T.PlaneGeometry(8,length,8,4).rotateX(Math.PI/2).translate(-25,5.23,middle)
      ]) {
        tint(lining,(x,y,z)=>{
          const dz=Math.min(Math.abs(z-lamps[0]),Math.abs(z-lamps[1]))
          const reach=Math.hypot((x+25)*.55,y-5,dz*1.5)
          return new T.Color(0xbfa98d).multiplyScalar((.75+3.1/(1+.55*reach*reach))*Math.min(1,.58+y*.46))
        })
        cement.shape(lining,null,0,0,0,1,1,1)
      }
      const tube=tint(bevel(1.36,.05,.32,.014),(x,y)=>new T.Color(24,9,2.6).multiplyScalar(y<-.02?1:.48))
      const cover=bevel(1.56,.16,.5,.032)
      for(const z of lamps) {
        steel.shape(cover,black,-25,5.16,z,1,1,1)
        steel.shape(tube,null,-25,5.08,z,1,1,1)
      }
      // Return the two exposed ends through the side of the entrance frame.
      const pipe=new T.CylinderGeometry(.085,.085,length,12,4,true).rotateX(Math.PI/2)
      const {position,normal}=pipe.attributes
      for(let i=0;i<position.count;i++) {
        const z=position.getZ(i)
        if(z<-length*.4) continue
        const angle=Math.round((z/length+.5)*4-1)*Math.PI/6
        const r=.14+position.getX(i),n=normal.getX(i)
        position.setXYZ(i,r*Math.cos(angle)-.14,position.getY(i),length/2-.26+r*Math.sin(angle))
        normal.setXYZ(i,n*Math.cos(angle),normal.getY(i),n*Math.sin(angle))
      }
      for(const y of [3.7,4.08]) steel.shape(pipe,0xa85a30,-28.86,y,middle,1,1,1)
      function section(points,depth) {
        const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
        return new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false})
      }
      const band=[[-.14,-.35],[-.04,-.35]]
      for(const y of [-.19,.19]) for(let i=-3;i<=3;i++) {
        const a=i*Math.PI/6
        band.push([.11*Math.cos(a),y+.11*Math.sin(a)])
      }
      band.push([-.04,.35],[-.14,.35])
      const clamp=section(band,.08)
      for(const z of [-35.5,-37]) steel.shape(clamp,iron,-28.86,3.89,z-.04,1,1,1)
      steel.shape(bevel(.34,.26,length+.04,.015),iron,-21.18,3.82,middle-.02,1,1,1)
      const track=tint(section(rail,length),(x,y)=>new T.Color(y>.215?0xb7bdbe:y>.18?0x737778:0x564b46))
      const jamb=bevel(.22,5.25,.14,.015)
      for(const side of sides) {
        steel.shape(track,null,-25+side*.76,0,back,1,1,1)
        steel.shape(jamb,iron,-25+side*3.95,2.62,-34.98,1,1,1)
      }
      steel.shape(bevel(8.12,.18,.14,.015),iron,-25,5.2,-34.98,1,1,1)
    }
    // Anchor the mast in a low concrete plinth. Keep the cabinets inside the mast footprint.
    cement.shape(bevel(2,.708,1.6,.024),0xacb8c1,10,.346,-26.6,1,1,1)
    steel.shape(bevel(2,.1,1.6,.012),iron,10,.74,-26.6,1,1,1)
    const housing=shaded(bevel(.67,1.77,.61,.024),0x8196a3,(_,y,z)=>y<0?.59:z>.4?.83:1)
    const cover=shaded(bevel(.596,1.58,.05,.012),0x384551,(_,y)=>y<0?.75:1)
    const status=bevel(.21,.06,.044,.009)
    const cable=new T.CylinderGeometry(.049,.049,1,8,1,true)
    for(const side of sides) {
      const x=10+side*.47
      steel.shape(housing,null,x,1.66,-26.39,1,1,1)
      steel.shape(cover,null,x,1.66,-26.07,1,1,1)
      vent(x,1.39,-26.02,.54)
      glass.shape(status,side>0?0xea613c:0x80daab,x,2.076,-26.032,1,1,1)
      snow(x,2.6,-26.39,.696,.12,.68)
      for(let j=0;j<3;j++) {
        const u=x+side*(.13*j-.17),y=4.82+j*.32
        steel.shape(cable,j===0?oxide:black,u,(2.53+y)/2,-26.32,1,y-2.53,1)
        const turn=new T.QuadraticBezierCurve3(new T.Vector3(u,y,-26.32),
          new T.Vector3(u,y+.48,-26.32),new T.Vector3(10,y+.63,-26.6))
        steel.shape(new T.TubeGeometry(turn,5,.049,8),black,0,0,0,1,1,1)
      }
    }
    tunnel()
    finishSurface(T,steel,wear,'steel',1,2.4)
    finishSurface(T,stone,wear,'masonry',2,1.48)
    finishSurface(T,rust,wear,'rust',2.5,1.2)
    finishSurface(T,cloth,wear,'fabric',.25,3)
    tower(b,10,0,-26.6,33,.91,.71,2.66)
    for(const x of [-22,51]) tower(b,x,13,18,12)
    const band=new T.BoxGeometry(2.55,.61,2.55,1,3,1),edge=band.attributes.position
    for(let i=0;i<edge.count;i++) if(Math.abs(edge.getY(i))<.2) {
      edge.setXYZ(i,edge.getX(i)*.964,Math.sign(edge.getY(i))*.238,edge.getZ(i)*.964)
    }
    band.computeVertexNormals()
    shaded(band,oxide,(_,y)=>Math.abs(y)<.25?.64:y<0?.82:1.19)
    for(let j=0;j<4;j++) {
      const y=14+j*6
      b.shape(band,null,10,y,-26.6,1,1,1)
      const lamp=glow(scene,10,y+.44,-25.41,0xff341e,6)
      lights.push(lamp)
    }
    for(const side of sides) {
      b.beam(iron,10,27,-26.6,10+side*30,-.027,-34,.034)
      b.beam(iron,10,20,-26.6,10+side*8,6,-11,.034)
    }
    const beacon=glow(scene,10,34.5,-26.6,0xff380d,12)
    const ring=new T.Mesh(new T.RingGeometry(7.88,8,192),new T.MeshBasicMaterial({color:0xffca54,side:T.DoubleSide}))
    ring.position.set(10,.08,-22.7)
    ring.rotation.x=-Math.PI/2
    scene.add(ring)
    mounted(sign(scene,'EVAC',-25,6,-34.94,3.2,.98,'#16424b','#83ffcb'),.064)
    const pillar=bevel(2,5.26,8,.024)
    for(const x of [-30,-20]) cement.shape(pillar,0x697581,x,2.63,-39.006,1,1,1)
    cement.shape(bevel(12,1.5,8,.026),0x697581,-25,6,-39,1,1,1)
    return (s,t)=>{
      ring.visible=s.broadcast!=null
      beacon.material.color.set(s.stage>=4?0x42ffc3:0xff380d)
      beacon.visible=s.stage>=4 || t%1.2<.94
    }
  }
}
