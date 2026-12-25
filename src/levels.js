import { harbour } from './harbour.js'
import { village } from './village.js'
import { canyon } from './canyon.js'
import { underground } from './underground.js'
import { freight } from './freight.js'
import { fortress } from './fortress.js'

// Rendering and bullet traces use the same post, lamp and bar dimensions.
const bridgeRails=[]
for(const x of [-2.54,2.54]) {
  for(let i=0;i<=8;i++) {
    const z=91.5+i*2.875
    bridgeRails.push(['post',x,-1,z,.19,4.4,.2])
    if(i%4===0) bridgeRails.push(['lamp',x,1.31,z,.13,.22,.13])
  }
  for(const y of [.5,1.1]) bridgeRails.push(['bar',x,y,103,.12,.1,23.3])
}

export const kestrel={
  name:'Kestrel Pass', id:1, bridgeRails, roofs:[[7,-3,10.7,8.7,3.54,3.95]],
  lamps:[[-17.5,18],[3,18],[26,2],[-26,-15],[15,-26],[3,2.2],[-17,1]],
  spawn:{x:3,z:176,yaw:-.08,pitch:-.01}, east:31, south:184,
  pickups:[[.95,170.6,'medkit'],[4,157,'M12'],[-4,136,'ammo'],[1.1,93,'grenade'],[-4,65,'medkit'],[8,24,'ammo'],[14,-8,'medkit']],
  time:'16:40', title:'The last call',
  story:'At 16:12 a pilot called Mara broke radio silence. She said her own squadron had orders to bomb the valley. Then her signal died. Find the recorder she left by the river and get inside Kestrel. We need the flight plan.',
  briefing:'The orange lamps mark the recorder. Cross the bridge or take the frozen river below. Cut the cameras at Security or the truck relay to the east. Enter Operations through the south door. Sabotage the radar before extraction.',
  transmission:'Mara • They put my village on the target list. Get the flight plan.',
  relay:{x:23.4,z:-8.05,name:'Disable cameras',action:'Disconnect relay'},
  messages:['Recorder recovered','Security offline','Target confirmed: the valley','Radar disabled'],
  objectives:[
    { x:-6,z:119,name:'Find the recorder',action:'Play recording' },
    { x: -11, z: 12.5, name: 'Disable cameras', action: 'Cut power' },
    { x: 7, z: -4.8, name: 'Steal intel', action: 'Copy intel' },
    { x: -11, z: -14.5, name: 'Sabotage radar', action: 'Overload' },
    { x: 22, z: -34, name: 'Reach extraction', action: 'Extract' }
  ],
  routes:[
    [[-5, 15], [8, 14], [8, 10], [-5, 10]],
    [[-20, 10], [-20, -9], [-16, -9], [-16, 10]],
    [[17, 4], [1, 4], [1, 8], [17, 8]],
    [[-5, -9], [12, -9], [12, -14], [-5, -14]],
    [[-19, -22], [3, -22], [3, -19], [-19, -19]],
    [[21, -19], [21, -2], [17, -2], [17, -19]],
    [[19,23], [10,23], [11,25], [21,25]],
    [[-25,22], [-21,22], [-20,25], [-25,25]],
    [[-24,-11], [-24,-2], [-19,-2], [-19,-11]],
    [[25,13], [20,14], [20,3], [25,1]],
    [[0,-6], [-4,-7], [-5,1], [0,1]],
    [[-14,3], [-5,3.6], [-2,2], [-10,3.8]],
    [[14,-22], [15,-14], [24,-16], [24,-21]],
    [[3,-30], [12,-30], [17,-32], [13,-35], [1,-35]],
    [[-23,-24], [-13,-24], [-16,-16], [-23,-17]],
    [[29,5], [29,-16], [25.5,-2], [22,2]],
    [[12,120],[12,132],[5,132],[5,120]],
    [[0,88],[0,117]], [[-21,117],[-11,117],[-11,107],[-21,107]],
    [[-7,84],[6,84],[6,90],[-7,90]], [[-17,58],[-5,58],[-5,67],[-17,67]],
    [[14,65],[21,65],[21,47],[14,47]]
  ],
  cameras:[
    { x: 3, z: 17, yaw: Math.PI }, { x: -2, z: -7, yaw: 2.5 },
    { x: 16, z: -21, yaw: -2.3 }
  ],
  fences:[
    [-24,18,6,.25], [-10,18,14,.25], [15,18,24,.25], [-27,-4,.25,44],
    [27,10,.25,16], [27,-15,.25,22], [-6,-26,42,.25], [24,-26,6,.25]
  ],
  cabins:[
    [-11,8,8,7,3.7],[15,12,9,6,4.4],[-10,-4,7,8,4],[9,-19,8,6,4.5]
  ],
  barriers:[[-5,23,5,1],[6,21,4,1],[-4,5,4,1],[2,-13,1,5],
    [-4,91,4,1],[4,91,4,1],[-8,121,4,1],[4,79,5,1],
    [-20,-14,5,1],[16,-10,1,5],[10,-24,6,1],[23,-28,4,1]],
  crates:[[-15,22,2.5],[-16,21,1.3],[12,20,1.4],[-23,3,2.6],[-21.5,3,1.3],
    [-7,2,1.4],[0,12,1.3],[5,7,1.4],[13,-6,2.5],[14.5,-6,1.3],[-4,-16,2.5],
    [-17,-18,1.3],[19,-23,2.6],[17.5,-23,1.3],[23,7,2.6]],
  rocks:[[-8,163,8,6,4],[9,158,6,6,3],[-1,148,8,5,3.4],[19,142,8,6,5],[-15,139,6,9,4],
    [-4,130,6,4,2.6],[20,113,7,7,4],[-22,101,7,5,3],[12,96,6,5,2.5],[-13,94,5,4,2],
    [-18,77,6,6,3],[14,77,7,7,4],[0,70,6,7,4],[9,56,5,5,3],[-12,51,7,4,3],
    [-7,41,5,4,2],[6,39,4,4,2],[-2,33,4,3,1.7],[-12,30,5,4,2],
    [13,29,6,5,2],[26,34,6,6,4],[-25,37,7,8,4],[-28,-31,6,6,3],[6,-33,5,5,2.5]],
  hangars:[],
  towers:[[-23.5,14.5],[24,-24],[-10,85]],
  trucks:[[8.25,16.45,1],[23.4,-4,0]]
}

export const blackwing={
  name:'Blackwing', id:2,
  spawn:{x:75,z:7,yaw:-Math.PI/2,pitch:-.09}, east:82, south:23,
  pickups:[[72.3,7.85,'medkit'],[62,4,'SR4'],[44,-4,'ammo'],[30,8,'grenade'],[-19,-3,'medkit'],[19,13,'ammo']],
  time:'22:15', title:'No clearance',
  story:'The flight plan names Blackwing as the launch site. Mara slipped you onto the last supply truck. The driver has stopped for inspection. Get out, intercept the dispatch and stop the strike before her squadron takes off.',
  briefing:'Leave the truck by the ramp. The dispatch terminal is north of the cargo lane. Two gaps in the west fence lead to the airfield. Cut runway power at the west tower. Copy the flight codes inside Hangar 02 and go down the blue ramp to the bunker. Wipe the server and escape northwest.',
  transmission:'Mara • They moved launch up. Kill the runway lights. I can stall them.',
  objectives:[
    {x:48,z:-11,name:'Intercept dispatch',action:'Tap dispatch'},
    {x:-12,z:17.4,name:'Cut runway power',action:'Trip breaker'},
    {x:-21,z:-14.6,name:'Steal flight codes',action:'Copy codes'},
    {x:21,z:-4,name:'Erase targeting data',action:'Wipe server',escape:90},
    {x:-21,z:-34,name:'Escape lockdown',action:'Extract'}
  ],
  messages:['Launch order intercepted','Runway dark','Flight codes copied','Lockdown in 90s'],
  cameras:[{x:-7,z:19,yaw:Math.PI},{x:7,z:5,yaw:-1.9},{x:16.8,z:8.8,yaw:2.1},{x:-9,z:-2,yaw:1.6}],
  cabins:[[-24,13,7,5,3.4],[12,13,7,6,3.5],[-13,-24,8,6,3.5]],
  fences:[
    [-26,20,6,.25],[-11.5,20,15,.25],[11.5,20,15,.25],[26,20,6,.25],
    [-29,-4.5,.25,49],[29,-23,.25,12],[29,-3,.25,20],[29,16,.25,8],
    [55,20,52,.25],[55,-29,52,.25],[81,-4.5,.25,49],[-27,-29,4,.25],[6,-29,46,.25]
  ],
  containers:[[39,2,12,3,5.6],[55,2,10,3,2.8],[65,12,9,3,2.8],[50,12,12,3,5.6],
    [39,-8,3,11,2.8],[54,-9,3,11,5.6],[64,-5,3,13,2.8],[74,-3,9,3,5.6],
    [48,-17,12,3,2.8],[67,-19,12,3,5.6],[38,-23,10,3,2.8],[73,17,10,3,2.8]],
  hangars:[[-16,-9],[16,-18]],
  lamps:[[-23,20],[4,20],[19,20],[-25,-1],[25,-10],[-18,-29],[19,-29]],
  towers:[[-12,15],[26,-24]],
  trucks:[[12,3,0],[-21,-24,0],[43,16,1],[72,-12,1]],
  barriers:[[-6,23,5,1],[7,22,5,1],[2,12,5,1],[-3,1,5,1],[2,-9,5,1],[-3,-21,5,1],[5,-31,5,1]],
  crates:[[-25,5,2.6],[-9,5,1.3],[-20,-12,1.3],[16.6,13.6,1.3],[26,12,2.6],[8,-6,2.6],[25,-12,1.3],[-16,-32,1.3],
    [65,6,2.5],[65,7.5,1.3],[61,0,2.5],[46,-4,1.3],[35,7,1.4],[53,9,1.3],[69,-8,2.5]],
  rocks:[[17,-34,7,5,3],[-27,-35,5,5,3]],
  routes:[
    [[-5,17],[-17,17],[-17,12],[-5,12]], [[16,18],[27,18],[27,15],[16,15]],
    [[5,19],[5,8],[-6,8],[-6,19]], [[-27,17],[-27,0],[-26,0],[-26,8]],
    [[-6,4],[-6,-13],[-5,-13],[-5,4]], [[-22,-3],[-22,-13.6],[-23,-13.6],[-23,-3]],
    [[-11,-14],[-11,-19],[-17,-19],[-11,-19]], [[-27,-19],[-27,-5],[-26,-5],[-26,-19]],
    [[5,-19],[5,-2],[6,-2],[6,-19]], [[-7,-26],[2,-26],[2,-14],[-7,-14]],
    [[10,7],[10,-4],[14,-4],[14,7]], [[27,8],[27,-18],[28,-18],[28,8]],
    [[24,17],[24,10],[21,10],[21,17]], [[21,1],[21,-2],[18,-2],[18,1]],
    [[10,-13],[10,-24],[9,-24],[9,-13]], [[22,-7],[10,-7],[10,-8],[22,-8]],
    [[12,-28],[26,-28],[26,-27],[12,-27]], [[-19,-32],[-23,-32],[-23,-28],[-19,-28]],
    [[12,-36],[-10,-36],[-10,-33],[10,-33]], [[-15,22],[-21,22],[-21,19],[-15,19]],
    [[57,7],[38,7],[38,9],[57,9]], [[58,-18],[58,-2],[61,-2],[60,-18]],
    [[44,-14],[51,-14],[51,-6],[44,-6]], [[33,-17],[33,-3],[36,-3],[36,-17]],
    [[76,-7],[67,-7],[68,-14],[76,-14]], [[35,14],[35,18],[58,18],[58,14]]
  ]
}

// The first weapon is equipped. Counts are spare rounds in addition to a full magazine.
export const campaign=[
  {level:kestrel,key:'kestrel',arms:{SR4:60,V9:20},reward:'K9',result:'Flight plan',
    ending:'The file names six bombers at Blackwing. A message comes through on the stolen radio. "Freight truck seven. Get in before they seal it."'},
  {level:blackwing,key:'blackwing',arms:{V9:20,K9:30},reward:'M12',result:'Bells at midnight',
    ending:'The last bomber turns back. Mara holds her radio out the window so you can hear the village bells. She traced the order to a freighter.'},
  {level:harbour,key:'harbour',arms:{V9:30,M12:12},reward:'SR4',result:'A name in ink',
    ending:'Rain drums on the dock roof. Beside a shipment of rifles, someone has pencilled a name and address on the manifest. Mara knows the clockmaker in Orsa.'},
  {level:village,key:'village',arms:{SR4:24,V9:20},reward:'K9',result:'The convoy',
    ending:'You pull Aurel aboard. Through the open door of the helicopter, he points to a line of trucks carrying weapons into Iron Valley.'},
  {level:canyon,key:'canyon',arms:{V9:20},reward:'SR4',result:'Under the ridge',
    ending:'The convoy tracks disappear into the mine. Your radio cuts out beside a ventilation shaft. Warm air rises through the grille.'},
  {level:underground,key:'underground',arms:{M12:18,V9:30},reward:'K9',result:'Her voice',
    ending:'You hear Mara order the bombing of her own village. They spliced her voice together. The freight train carrying the master tape is already pulling away.'},
  {level:freight,key:'freight',arms:{K9:60,V9:30},reward:'M12',result:'End of the line',
    ending:'The train enters the mountain fortress. High above the tracks, a red light blinks on the transmitter mast. Every squadron is listening.'},
  {level:fortress,key:'fortress',arms:{SR4:36,K9:60,V9:20},reward:'M12',result:'Signal clear',
    ending:'Every squadron heard the tape. One by one the pilots confirm they are standing down. At dawn Mara calls. "Can you hear them?" The village bells ring again. "Come down for breakfast."'}
]
