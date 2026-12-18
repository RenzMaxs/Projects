import * as THREE from './assets/three/three.module.js'

// Draw an elevated Mercator plane once and keep the result for panning and zoom.
export async function createTerrain(onLost) {
  const loader = new THREE.TextureLoader()
  const [color,height] = await Promise.all([
    loader.loadAsync('assets/relief.webp'), loader.loadAsync('assets/elevation.png')
  ])
  color.colorSpace=THREE.SRGBColorSpace
  const renderer=new THREE.WebGLRenderer({alpha:true, antialias:false, preserveDrawingBuffer:true})
  const canvas=renderer.domElement
  const mobile=innerWidth<800
  const res=mobile?1024:1792, tilt=.78
  renderer.setSize(res,Math.round(res*tilt),false)
  const scene=new THREE.Scene()
  const camera=new THREE.OrthographicCamera(-.5,.5,.5*tilt,-.5*tilt,.1,5)
  camera.position.set(0,-Math.sqrt(1-tilt*tilt)*2,2*tilt)
  camera.up.set(0,0,1)
  camera.lookAt(0,0,0)
  const grid=mobile?224:384
  const plane=new THREE.PlaneGeometry(1,1,grid,grid)
  const material=new THREE.ShaderMaterial({
    uniforms:{atlas:{value:color},dem:{value:height},sun:{value:new THREE.Vector3(-.55,.5,.84).normalize()}},
    vertexShader:`
      uniform sampler2D dem;
      varying vec2 coord;
      varying vec3 world;
      // Lift the vertices using the measured height of the land.
      void main(){
        coord=uv;
        world=position;
        world.z=texture2D(dem,uv).r*.054;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      uniform sampler2D atlas;
      uniform vec3 sun;
      varying vec2 coord;
      varying vec3 world;
      // Light each slope while keeping the ocean at its original brightness.
      void main(){
        vec3 normal=normalize(cross(dFdx(world),dFdy(world)));
        float light=.40+1.05*max(0.,dot(normal,sun));
        gl_FragColor=vec4(texture2D(atlas,coord).rgb*mix(1.,light,smoothstep(0.,.002,world.z)),1.);
        #include <colorspace_fragment>
      }`
  })
  scene.add(new THREE.Mesh(plane,material))
  renderer.render(scene,camera)
  canvas.addEventListener('webglcontextlost',onLost)
  window.__app={renderer}
  // Free mesh and GPU memory on every switch back to 2D.
  function dispose() {
    canvas.removeEventListener('webglcontextlost',onLost)
    canvas.remove()
    plane.dispose()
    material.dispose()
    color.dispose()
    height.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
    delete window.__app
  }
  return {canvas,tilt,dispose}
}
