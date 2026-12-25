let context,volume,weather,noise,rest,loud=false
let chapter=0
const loops=[]

// Loop the sound at the audio clock rate so the train rhythm survives slow frames.
function ambience(id) {
  if(id===chapter) return
  for(const source of loops) source.stop()
  loops.length=0
  chapter=id
  if(!id) return
  const t=context.currentTime
  function gain(value,to=weather) {
    const node=context.createGain()
    node.gain.value=value
    node.connect(to)
    return node
  }
  function loop(source,to) {
    source.connect(to)
    source.start(t)
    loops.push(source)
  }
  function tone(hz,level,to,type='sine') {
    const oscillator=context.createOscillator()
    oscillator.type=type
    oscillator.frequency.value=hz
    loop(oscillator,gain(level,to))
  }
  function wind(hz,level,q=.7,drift=0) {
    const source=context.createBufferSource(),filter=context.createBiquadFilter()
    source.buffer=noise
    source.loop=true
    filter.frequency.value=hz
    filter.Q.value=q
    if(drift) tone(.13,drift,filter.frequency)
    const amp=gain(level)
    filter.connect(amp)
    loop(source,filter)
    return amp
  }
  function rhythm(to,seconds,attack,hits) {
    const source=context.createBufferSource()
    source.buffer=context.createBuffer(1,Math.round(seconds*8000),8000)
    const samples=source.buffer.getChannelData(0)
    for(const [at,level,decay] of hits) {
      for(let i=0;i<decay*48000;i++) {
        const time=i/8000
        samples[(Math.round(at*8000)+i)%samples.length]+=Math.min(1,time/attack)*Math.exp(-time/decay)*level
      }
    }
    source.loop=true
    loop(source,to.gain)
  }
  if(id===3) {
    wind(480,.42,.9,140)
    wind(1800,.18)
  } else if(id===4) {
    wind(320,.5,1.2,95)
    const bell=gain(0)
    for(const [hz,level] of [[294,.09],[353.5,.065],[588,.04]]) tone(hz,level,bell)
    rhythm(bell,14,.025,[[1.2,1,2.1],[5.8,.78,2.1]])
  } else if(id===5) wind(540,.36,3,180)
  else if(id===6) {
    wind(260,.36,1.6,24)
    tone(58,.072,weather,'triangle')
    tone(116.4,.04,weather)
  } else if(id===7) {
    wind(150,.62,1.2)
    tone(54,.07,weather,'triangle')
    rhythm(wind(520,0,1.1),1.65,.006,[[0,.82,.045],[.16,.58,.04],[.6,.76,.045],[.76,.52,.04]])
  } else if(id===8) wind(610,.82,1.8,310)
  else wind(360,1,1)
}

// Without a chapter the wind stops, but the last effects can end. Then the audio hardware can sleep.
export function audio(on,id=0) {
  loud=on
  if(!context && !on) return
  if(!context) {
    context=new AudioContext()
    volume=context.createGain()
    volume.gain.value=0
    volume.connect(context.destination)
    weather=context.createGain()
    weather.gain.value=0
    weather.connect(volume)
    noise=context.createBuffer(1,context.sampleRate*3,context.sampleRate)
    const samples=noise.getChannelData(0)
    for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1
  }
  clearTimeout(rest)
  if(on) context.resume()
  // A step to zero makes a click.
  volume.gain.setTargetAtTime(on?.32:0,context.currentTime,.005)
  weather.gain.setTargetAtTime(on && id?1:0,context.currentTime,.005)
  if(on && id) return ambience(id)
  rest=setTimeout(()=>{
    ambience(0)
    context.suspend()
  },on?2500:50)
}
export function play(kind,level=1) {
  const tones={
    departure:[155,3,2.2],pistol:[620,.105,.82],shotgun:[710,.54,3.55],burst:[1900,.23,2.1],blast:[330,1.2,4],door:[625,.42,.65],loot:[940,.35],heal:[520,.48],
    fire:[880,.18,1.45],damage:[420,.35,2.6],reload:[2800,.17,.35],step:[610,.19,.7],
    hit:[740,.09],down:[1100,.15],alarm:[360,.85],checkpoint:[680,.5],win:[880,1],dead:[190,1]
  }
  if(!loud || !tones[kind]) return
  const [hz,len,gain]=tones[kind], t=context.currentTime
  const amp=context.createGain()
  amp.gain.setValueAtTime((gain||.33)*level,t)
  amp.gain.exponentialRampToValueAtTime(.001,t+len)
  if(kind==='departure') {
    const rotor=context.createOscillator(),depth=context.createGain()
    rotor.frequency.setValueAtTime(17,t)
    rotor.frequency.linearRampToValueAtTime(12,t+len)
    depth.gain.setValueAtTime(1.45,t)
    depth.gain.exponentialRampToValueAtTime(.001,t+len)
    rotor.connect(depth).connect(amp.gain)
    rotor.start(t)
    rotor.stop(t+len)
  }
  amp.connect(volume)
  const src=gain?context.createBufferSource():context.createOscillator()
  if(gain) {
    src.buffer=noise
    const filter=context.createBiquadFilter()
    filter.frequency.value=hz
    src.connect(filter).connect(amp)
  } else {
    src.frequency.value=hz
    src.frequency.exponentialRampToValueAtTime(hz*(kind==='dead'?.3:1.55),t+len*.65)
    src.connect(amp)
  }
  // Each effect uses a different part of the noise.
  src.start(t,gain?Math.random()*(3-len):0)
  src.stop(t+len)
}
