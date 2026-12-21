let context,volume,noise
export function audio(on) {
  if(!context) {
    context=new AudioContext()
    volume=context.createGain()
    volume.connect(context.destination)
    noise=context.createBuffer(1,context.sampleRate*3,context.sampleRate)
    const samples=noise.getChannelData(0)
    for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1
    const wind=context.createBufferSource(), filter=context.createBiquadFilter()
    wind.buffer=noise
    wind.loop=true
    filter.frequency.value=360
    wind.connect(filter).connect(volume)
    wind.start()
  }
  volume.gain.value=on?.32:0
  if(on) context.resume()
}
export function play(kind) {
  const tones={
    departure:[155,3,2.2],pistol:[620,.105,.82],shotgun:[710,.54,3.55],burst:[1900,.23,2.1],blast:[330,1.2,4],door:[625,.42,.65],loot:[940,.35],heal:[520,.48],
    fire:[880,.18,1.45],damage:[420,.35,1],reload:[2800,.17,.35],step:[610,.19,.26],
    hit:[740,.09],down:[1100,.15],alarm:[360,.85],checkpoint:[680,.5],win:[880,1],dead:[190,1]
  }
  if(!context || !tones[kind]) return
  const [hz,len,gain]=tones[kind], t=context.currentTime
  const amp=context.createGain()
  amp.gain.setValueAtTime(gain||.33,t)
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
  src.start()
  src.stop(t+len)
}
