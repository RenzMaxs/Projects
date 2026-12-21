// Create a private test arrangement, separate from the sender's files.
export function example() {
  return {
    config:{sections:{
      'pre-chorus':{start:0,end:6},
      chorus:{start:6,end:15},
      outro:{start:15,end:24}
    }},
    groups:[
      ['I typed this three times.', 'Then I deleted it.'],
      ['I like you.', 'I like you a lot.', 'There. I said it.'],
      ['Dessert?', 'Coffee?', 'Just us?']
    ]
  }
}

// Compose an original 80 BPM test cue with soft electric keys, bass, drums and tape echo.
export function instrumental() {
  const rate=48000, samples=new Float32Array(rate*24*2)
  const chords=[[38,54,57,61,64],[43,55,59,62,66],[35,54,57,62,66],[40,55,59,62,66],
    [45,55,59,61,64],[42,54,57,61,64],[43,55,59,62,66],[38,54,57,61,64]]
  const melody=[73,69,66,0, 71,69,0,66, 74,73,69,66, 71,0,78,76,
    73,0,71,69, 64,69,73,0, 71,74,78,81, 76,0,74,0]
  let seed=731
  // Add a note at a fixed beat and pan the higher harmonies across the room.
  function note(key,beat,volume,decay,pan) {
    const omega=2*Math.PI*440*2**((key-69)/12)
    const start=Math.round(beat*.75*rate)
    for(let i=0;i<rate*decay*6 && start+i<samples.length/2;i++) {
      const t=i/rate, ph=t*omega
      const v=volume*(1-Math.exp(-t*170))*Math.exp(-t/decay)*
        (Math.sin(ph+.55*Math.sin(2*ph)*Math.exp(-7*t))+.32*Math.sin(ph*1.003)+.08*Math.sin(ph*3.001))
      samples[2*(start+i)]+=v*(1-pan)
      samples[2*(start+i)+1]+=v*(1+pan)
    }
  }
  for (let b=0;b<32;b++) {
    const chord=chords[Math.floor(b/4)]
    if (b%4===0) {
      note(chord[0],b,.17,1.44,0)
      for(let n=1;n<5;n++) note(chord[n],b+.016*n,.057,1.29,n%2?.35:-.35)
    }
    if (melody[b]) note(melody[b],b+(b%4===1?.48:.025),.083,.62,-.12)
    for(let i=0;i<rate*.44;i++) {
      const t=i/rate
      seed=(1664525*seed+1013904223)>>>0
      const hiss=seed/2147483648 - 1
      const kick=.28*Math.sin(2*Math.PI*(51*t-1.8*Math.exp(-44*t)))*Math.exp(-14*t)
      const rim=.12*(hiss+.6*Math.sin(1130*t))*Math.exp(-24*t)
      const hit=(b%2===0?kick:b<8?.45*kick:rim)+hiss*.077*Math.exp(-100*t)
      const index=b*72000+2*i
      samples[index]+=hit
      samples[index+1]+=hit
    }
  }
  for(let i=54000;i<samples.length;i++) samples[i]+=.23*samples[(i-54000)^1]
  return Buffer.from(samples.buffer)
}
