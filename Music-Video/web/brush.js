// Keep a repeatable pattern at every seek, even when playing backwards.
export function random(n) { const f=Math.sin(n*73.385+17.79)*43758.5453;return f-Math.floor(f) }
export const clamp=gsap.utils.clamp(0,1)
export const ease=gsap.parseEase('power2.inOut')
export const out=gsap.parseEase('power2.out')

// Make a drawing surface with a small set of reusable brushes.
export function brushes(canvas) {
  const c=canvas.getContext('2d')
  c.lineCap=c.lineJoin='round'
  // Draw a plain or rounded rectangle.
  function box(x,y,w,h,f,r=0) {
    c.fillStyle=f
    if(!r) return c.fillRect(x,y,w,h)
    c.beginPath(); c.roundRect(x,y,w,h,r);c.fill()
  }
  // Draw a disc or a tilted ellipse.
  function dot(x,y,r,f,h=r,angle=0) {
    c.beginPath();c.ellipse(x,y,r,h,angle,0,Math.PI*2);c.fillStyle=f;c.fill()
  }
  // Paint an outlined or filled vector contour.
  function path(d,f,w=0) {
    const shape=new Path2D(d)
    if(w){c.strokeStyle=f;c.lineWidth=w;c.stroke(shape)}
    else {c.fillStyle=f;c.fill(shape)}
  }
  // Lay a colored wash over a light source.
  function glow(x,y,r,f) {
    const grad=c.createRadialGradient(x,y,0,x,y,r)
    grad.addColorStop(0,f);grad.addColorStop(1,f.slice(0,7)+'00')
    box(x-r,y-r,2*r,2*r,grad)
  }
  // Blend the given colors vertically.
  function wash(y,h,...colors) {
    const grad=c.createLinearGradient(0,y,0,y+h)
    for(const [i,v] of colors.entries())grad.addColorStop(i/(colors.length-1),v)
    return grad
  }
  // Fit a whole line to the available width without cutting its text.
  function label(str,x,y,size,color='#fff9ea',face='UI',align='center',width=2000,weight=500) {
    c.font=weight+' '+size+'px '+face
    c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;c.fillText(str,x,y,width)
  }
  // Draw a hand-cut heart.
  function heart(x,y,r,color) {
    c.save();c.translate(x,y);c.scale(r/50,r/50)
    path('M0 42 C-92 -13 -28 -71 0 -29 C36 -78 88 -15 0 42',color);c.restore()
  }
  return {c,box,dot,path,glow,wash,label,heart}
}

// Create a layer once for all the frames that share its artwork.
export function layer(w,h) {
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  return brushes(canvas)
}
