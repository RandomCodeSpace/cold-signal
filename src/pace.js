// Holds the game at 60 frames per second or less and picks the render resolution.
const interval=1000/60
export function createPace(detail) {
  let due=0,last=0,slow=0,mean=interval,before=Infinity,step=1
  function start(now) {
    last=due=now
    slow=0
    mean=interval
  }
  // Returns the time since the last drawn frame, or 0 if this call must not draw.
  function next(now) {
    if(now<due-1) return 0
    due=Math.max(due+interval,now-interval)
    const elapsed=now-last
    last=now
    // A single long stall is a load or a tab change, not a slow phone.
    if(elapsed>200) return elapsed
    mean+=(elapsed-mean)*.06
    slow=Math.min(400,Math.max(0,slow+elapsed-19))
    if(slow===400 && before && step>.6) {
      slow=0
      // Battery savers fix the rate at 30. Fewer pixels cannot help there, so restore them.
      if(mean>before*.92) {
        before=0
        detail(step=1)
      } else {
        before=mean
        detail(step=step===1?.75:.6)
      }
    }
    return elapsed
  }
  return {start,next}
}
