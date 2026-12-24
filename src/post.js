// The lens: a macro camera with shallow focus, warm grade and a little tooth.
import * as THREE from 'three'
import { fibre } from './paper.js'

const vs = 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}'
export function makePost(renderer, camera) {
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) })
  const half = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false })
  const shared = { tColor: { value: rt.texture }, tDepth: { value: rt.depthTexture }, tBlur: { value: half.texture }, uFibre: fibre, near: { value: 1 }, far: { value: 1 }, focus: { value: 50 }, range: { value: 16 }, strength: { value: 1 }, texel: { value: new THREE.Vector2() }, aspect: { value: 1 }, fade: { value: 0 }, hurt: { value: 0 }, time: { value: 0 }, px: { value: 1 } }
  const common = /* glsl */`
    varying vec2 v; uniform sampler2D tColor,tBlur,uFibre; uniform highp sampler2D tDepth; uniform float near,far,focus,range,strength,aspect,fade,hurt,time,px; uniform vec2 texel;
    float dist(vec2 u){float z=texture2D(tDepth,u).x*2.-1.;return 2.*near*far/(far+near-z*(far-near));}
    float coc(float d){float k=(d-focus)/range;return clamp((abs(k)-.35)*(k<0.?1.25:.8),0.,1.)*strength;}`
  const blur = new THREE.ShaderMaterial({ uniforms: shared, vertexShader: vs, depthTest: false, depthWrite: false, fragmentShader: common + /* glsl */`
    void main(){
      float d=dist(v),c=coc(d); vec3 sum=min(texture2D(tColor,v).rgb,vec3(6.)); float w=1.; vec3 glow=vec3(0.);
      for(int i=0;i<30;i++){
        float r=sqrt((float(i)+.5)/30.),a=float(i)*2.39996;
        vec2 o=vec2(cos(a),sin(a)*aspect)*r*.0105; vec2 u=v+o; float e=dist(u),k=coc(e);
        // sharp things in front do not smear over the background
        float m=e<d-2.?smoothstep(.0,.5,k):1.; m*=smoothstep(r-.35,r+.05,max(c,k)+.08);
        vec3 s=min(texture2D(tColor,u).rgb,vec3(6.)); sum+=s*m; w+=m;
        glow+=max(vec3(0.),min(texture2D(tColor,v+o*2.6).rgb,vec3(6.))-1.25)*(1.-r*.75);
      }
      gl_FragColor=vec4(sum/w,dot(glow,vec3(.0167)));
    }` })
  const final = new THREE.ShaderMaterial({ uniforms: shared, vertexShader: vs, depthTest: false, depthWrite: false, fragmentShader: common + /* glsl */`
    vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
    void main(){
      vec4 b=texture2D(tBlur,v); vec3 s=texture2D(tColor,v).rgb;
      vec3 c=mix(s,b.rgb,smoothstep(.02,.3,coc(dist(v)))); c+=b.a*vec3(1.,.42,.12)*1.3;
      vec2 q=v-.5; float vig=1.-dot(q*vec2(1.,.92),q*vec2(1.,.92))*1.15; c*=vig*vig;
      c=film(c*.92);
      float l=dot(c,vec3(.3,.59,.11));
      c=mix(vec3(l),c,1.03); c=mix(c*vec3(.93,.98,1.1),c*vec3(1.03,1.,.95),smoothstep(.05,.5,l));
      c=mix(c,vec3(.62,.08,.05),hurt*smoothstep(.25,.75,length(q)*1.2)*.6);
      float t=texture2D(uFibre,gl_FragCoord.xy/px/420.).r-.5; c+=t*.05*(1.-l*.4);
      gl_FragColor=vec4(c*(1.-fade),1.);
      #include <colorspace_fragment>
    }` })
  const scene = new THREE.Scene(), cam = new THREE.Camera(), g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
  const tri = new THREE.Mesh(g, blur); tri.frustumCulled = false; scene.add(tri)
  return {
    u: shared,
    resize(w, h, ratio, samples) {
      if (rt.samples !== samples) { rt.samples = samples; rt.dispose() }
      rt.setSize(w, h); half.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1)); shared.texel.value.set(1 / w, 1 / h); shared.aspect.value = w / h; shared.px.value = ratio
    },
    draw(world) {
      shared.near.value = camera.near; shared.far.value = camera.far
      renderer.setRenderTarget(rt); renderer.render(world, camera)
      tri.material = blur; renderer.setRenderTarget(half); renderer.render(scene, cam)
      tri.material = final; renderer.setRenderTarget(null); renderer.render(scene, cam)
    }
  }
}
