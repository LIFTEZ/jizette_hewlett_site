<script setup lang="ts">
import {ref, shallowRef, onMounted,  watch} from 'vue'
import { useRuntimeConfig } from '#app'
import * as THREE from 'three';
import { EffectComposer, OrbitControls, RenderPass, UnrealBloomPass } from 'three/examples/jsm/Addons.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/examples/jsm/Addons.js';
import Stats from 'three/examples/jsm/libs/stats.module.js'
import { gsap } from 'gsap'
import { Line2 } from 'three/addons/lines/Line2.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { LineGeometry } from 'three/addons/lines/LineGeometry.js'



const apibutton = ref<HTMLElement | null>(null)

const ApiCall = async (e:Event) => {
    // if(apibutton.value)
    // apibutton.value.innerHTML = 'pressed'
    console.log(e)
    interface payload{
        message:string,

    }

    interface response{
        message:string
        response:string        
        status:number
    }

    const bodyPayload:payload={
        message:'this is a test'
    } 


    try {
        //port 8000 for docker, 8080 for non docker
        const config = useRuntimeConfig()
        const url = config.public.docker_api.dockerpath
        console.log(url)
        const result = await $fetch<response>(`${url}/api/test`, {
        method: 'POST',
        body: bodyPayload,
        });
        if(result.status == 200){
            console.log(result)
        }
       
    } catch (err) {
        // $fetch automatically throws errors when response.ok is false
        console.log('failed api request call')
        console.log(err)
    } 
    alert('event fired')
}


//scene init variables
const animation = ref<HTMLElement | null>(null)
const scene = new THREE.Scene();
const renderer = ref<THREE.WebGLRenderer | null> (null)
const controls = ref<OrbitControls| null>(null)
const camera = ref<THREE.PerspectiveCamera | null>(null)
const stats = ref<Stats | null>(null)
const tarotCardRef = ref<THREE.Object3D | null>(null)
const bloomPassRef = ref<any | null>(null)

//animation variables
let spinCount = ref<number>(0)
let maxCount = <number>(5)
const mixerRef = ref<THREE.AnimationMixer | null>(null)
const spinAction = ref<THREE.AnimationAction | null>(null)
const floatingMeshes = ref<THREE.Mesh[]>([])
const rotatingMeshes = ref<THREE.Mesh[]>([])
const animationComplete = ref<boolean>(false)
const isWaiting = ref<boolean>(false)
const activeTrails = ref<THREE.Points[]>([])
const activeTrailHeads = ref<THREE.Mesh[]>([])
const startHeightOffset = ref<number>(0)
const lightIntensity = ref<number>(0)
const chakraArr = ref<string[]>(['root','sacral','solarplexus','heart','throat','thirdeye','crown'])
const glowLightOuter = ref<THREE.PointLight | null>(null)
const glowLightInner = ref<THREE.PointLight | null>(null)


interface RevealItem {
    group?: THREE.Group | null
    name: string
    label: string
    meshes: THREE.Object3D[]   // the 4 meshes
}

//links array
const revealItems = ref<RevealItem[]>([])

//face array for card spin anim
const revealFaces = ref<RevealItem[]>([])

//backfaces array for empty back card for advertisement purposes (future thing)
const backFaces = ref<THREE.Object3D[] | null>([])

//face array for original face of 9 with no chakra colors or texture or emit
const originalFace = ref<THREE.Object3D[] | null>([])

//raycasting
const raycastProxies = ref<THREE.Mesh[]>([])
const raycastCardProxies = ref<THREE.Mesh[]>([])
const links = ref<string[]>(['shop','message','blog','podcast','contact'])
const linkSelected = ref<string>('')
const hoverFlags = ref<boolean[]>([])
const adMeshs = ref<THREE.Mesh[]>([])
const adIndex = ref<number>(0)
const maxAds = ref<number>(5)


//STORE VALUE
const tarotStore = useTarotModel()


//mixer: THREE.AnimationMixer
const setupAnimations = (tarotCard: THREE.Object3D, mixer:THREE.AnimationMixer) => {
   
        console.log(mixer)
        if(tarotCard.animations[0] && mixer)
        spinAction.value = mixer.clipAction(tarotCard.animations[0])
        mixerRef.value = mixer
        console.log('mixer ref', mixerRef.value)
       
}



const createRoundParticleMaterial = (texture:THREE.Texture) => {
    console.log(texture)
    return new THREE.ShaderMaterial({
        uniforms: {
            pointSize: { value: 200},  // Global size multiplier - adjust this
            map: { value: texture },
            tileCountX: { value: 2 },     // number of columns in your atlas
            tileCountY: { value: 4 }      // number of rows in your atlas      
        },
        vertexShader: `
            attribute float size;
            attribute vec3 customColor;       
            uniform float pointSize;
            varying vec3 vColor;    

            attribute float tileIndex;
            varying float vTileIndex;
            // varying vec2 vTileOffset;
            
            void main() {
                vColor = customColor;          // Pass color to fragment shader
                vTileIndex = tileIndex;

                // // Calculate which tile to use
                // float tileX = mod(tileIndex, 2.0);           // 2 columns
                // float tileY = floor(tileIndex / 2.0);        // 4 rows

                // vTileOffset = vec2(tileX / 2.0, tileY / 4.0);
          
                vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                gl_Position = projectionMatrix * mvPosition;

                gl_PointSize = size * pointSize * (300.0 / -mvPosition.z);
            }
        `,
        fragmentShader: `
            varying vec3 vColor;         
            uniform sampler2D map;

            uniform float tileCountX;
            uniform float tileCountY;
            varying float vTileIndex;
            // varying vec2 vTileOffset;

            void main() {
                // UNCOMMENT FOR NON OVAL SHAPE AND COMMENT OVAL SHAPE
                // vec2 center = gl_PointCoord - vec2(0.5);
                // float dist = length(center);

                // Oval shape to match texture
                vec2 cxy = 2.0 * gl_PointCoord - 1.0;
                // Oval radii: x-radius = 1.0, y-radius = 0.5 (as example)
                float xRadius = 0.5;
                float yRadius = 1.0;
                
                // Oval formula: (x/a)^2 + (y/b)^2 <= 1
                float dist = dot(cxy / vec2(xRadius, yRadius), cxy / vec2(xRadius, yRadius));

                //trim border around oval
                if (dist > 0.4) {
                    discard;
                }

                // Create 3D sphere lighting effect
                float radius = dist * 2.0;
                float lighting = 1.0 - radius * radius;           // brighter in center
                lighting = pow(lighting, 1.2);                    // sharper highlight

                // Soft edge
                float alpha = 1.0 - smoothstep(0.4, 0.5, dist);

                // Final color with depth
                vec3 finalColor = vColor * lighting * 1.2;        // boost brightness a bit

          
                // // Map gl_PointCoord to the correct tile in the atlas
                // vec2 uv = (gl_PointCoord * 0.5) + vTileOffset;   // 0.5 = 1/2 for 2 columns


                // TEXTURE MAP WITH ATLAS
                // Calculate UV for the correct tile
                // float tileX = mod(vTileIndex, tileCountX);
                // float tileY = floor(vTileIndex / tileCountX);

                // vec2 uv = gl_PointCoord * vec2(1.0 / tileCountX, 1.0 / tileCountY);
                // uv += vec2(tileX / tileCountX, tileY / tileCountY);


                // WITHOUT ATLAS

                // Stretch texture nicely across the particle
                vec2 uv = gl_PointCoord;                    // 0.0 to 1.0 across the point


                vec4 texColor = texture2D(map, uv);
                

                gl_FragColor = vec4(finalColor * texColor.rgb, alpha * texColor.a);
            }
        `,
        vertexColors: true,
        transparent: false,
        blending: THREE.AdditiveBlending, //additive looks good with texture
        opacity: 1,
        depthWrite:true,
        depthTest:false,
        
    })
}

const textureArr = ref<THREE.Texture[]>([])

const loadTexture = async():Promise<THREE.Texture | undefined> =>{

    const textureLoader = new THREE.TextureLoader();
    // const texture = await textureLoader.loadAsync('/textures/crownchakra.png')
    const [tex1, tex2, tex3,tex4,tex5,tex6] = await Promise.all([
        textureLoader.loadAsync('/textures/rootchakra.png'),
        textureLoader.loadAsync('/textures/sacralchakra.png'),
        textureLoader.loadAsync('/textures/solarplexuschakra.png'),
        textureLoader.loadAsync('/textures/heartchakra.png'),
        textureLoader.loadAsync('/textures/throatchakra.png'),
        textureLoader.loadAsync('/textures/crownchakra.png'),
    ]);

    textureArr.value.push(tex1,tex2,tex3,tex4,tex5)
    //CREATE TEXTURE ARRAY PUSH EACH TEXTURE AND THEN CHECK SPINCOUNT VALUE INDEX AND USE THAT TEXTURE FOR THE SPHERE GEOMETRY EACH TIME

    if(!tex6) return undefined
            tex6.minFilter = THREE.LinearFilter
            tex6.magFilter = THREE.LinearFilter;
            tex6.wrapS = THREE.ClampToEdgeWrapping;
            tex6.wrapT = THREE.ClampToEdgeWrapping;
    if(textureArr.value){
        textureArr.value.forEach((tex)=>{
            tex.minFilter = THREE.LinearFilter
            tex.magFilter = THREE.LinearFilter;
            tex.wrapS = THREE.ClampToEdgeWrapping;
            tex.wrapT = THREE.ClampToEdgeWrapping;
            
        })
    return tex6
    }
  
}


const createParticleTrail = async(targetMesh: THREE.Object3D): Promise<THREE.Points | undefined> => {
    const particleCount = 7         // number of particles in the trail

    // Positions array (we'll update this over time)
    const positions = new Float32Array(particleCount * 3)
    const colors = new Float32Array(particleCount * 3)
    const sizes = new Float32Array(particleCount)
    const tileIndices = new Float32Array(particleCount);

    const targetPos = targetMesh.getWorldPosition(new THREE.Vector3())
    // Initialize with visible positions


    const chakraColors = [ // 0: Violet / Purple (tail)
    new THREE.Color(0xf55353),   // 0: Red
    new THREE.Color(0xf59f53),   // 1: Orange
    new THREE.Color(0xf5d553),   // 2: Yellow
    new THREE.Color(0x84f553),   // 3: Green
    new THREE.Color(0x53a7f5),   // 4: Cyan
    new THREE.Color(0x6653f5),   // 5: Blue
    new THREE.Color(0xc453f5)    // 6: Purple (7th color)
    ];


    for (let i = 0; i < particleCount; i++) {
        const progress = i / (particleCount - 1)

        // Spread particles from center to target
        positions[i * 3]     = targetPos.x * progress
        positions[i * 3 + 1] = targetPos.y * progress
        positions[i * 3 + 2] = targetPos.z * progress
        
    
        const color = chakraColors[i]
        

        //select correct tile for index based on the index of the texture atlas

        if(i == 0){
            tileIndices[i] = 7
        }
        if(i == 1){
            tileIndices[i] = 1
        }
        if(i == 2){
            tileIndices[i] = 7
        }
        if(i == 3){
            tileIndices[i] = 3
        }
        if(i == 4){
            tileIndices[i] = 5
        }
        if(i == 5){
            tileIndices[i] = 0
        }
        if(i == 6){
            tileIndices[i] = 6
        }
        
        // // Rainbow gradient: tail → head
        // let r, g, b;

        // if (progress < 0.2) {
        //     r = 1.0; g = 1.0; b = 0.0;    // Yellow → Orange at head
        // } else if (progress < 0.4) {
        //     r = 0.0; g = 0.0; b = 1.0;        // Blue
        // } else if (progress < 0.6) {
        //     r = 0.0; g = 1.0; b = 1.0;        // Cyan
        // } else if (progress < 0.8) {
        //     r = 0.0; g = 1.0; b = 0.0;        // Green
        // } else {
        //     r = 1.0; g = 0.0; b = 1.0;      // Purple/Magenta at tail
        // }
        if(color){
        colors[i * 3]     = color.r;
        colors[i * 3 + 1] = color.g;
        colors[i * 3 + 2] = color.b;
        }

        // colors[i * 3]     = 0.2 + (progress * 0.6);
        // colors[i * 3 + 1] = 0.9;
        // colors[i * 3 + 2] = 1.0 - (progress * 0.5);

        // Bigger particles
        // sizes[i] = 0.8 + Math.random() * 0.6
        // sizes[i] = .5 + Math.random() * 0.4
        sizes[i] = .8 
    }

    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geometry.setAttribute('customColor', new THREE.BufferAttribute(colors, 3))
    geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1))
    geometry.setAttribute('tileIndex', new THREE.BufferAttribute(tileIndices,1))
   
    const texture = await loadTexture()
    if(!texture) return undefined

    console.log('texture:',texture)

    const material = createRoundParticleMaterial(texture)

    // const material = new THREE.PointsMaterial({
    //     size: 10,                       // Much larger for testing
    //     vertexColors: true,
    //     transparent: false,
    //     opacity: 1.0,
    //     blending: THREE.NormalBlending, //additive adds light so don't use for bright backgrounds, normal blending is good for bright backgrounds
    //     sizeAttenuation: true,
        
       
    // })

    let points = new THREE.Points(geometry, material)


    points.userData = {
        life: 1.0, //opacity of the particle
        targetPosition: targetPos,
        startPosition: new THREE.Vector3(0, startHeightOffset.value, 0), //gonna have to change the Y according to position of the center of the 9 which can vary based on scale
        age: 0
        
    }


    // CREATE TEXTURE TRAIL HEAD, WAS ORIGINAL SPHERE GEOMETRY BUT CHANGED TO PLANE ===
    const sphereGeometry = new THREE.PlaneGeometry(150,100)
    const sphereMaterial = new THREE.MeshStandardMaterial({
        transparent: true,
        map: textureArr.value[spinCount.value],
        opacity: 1.0,
        blending: THREE.NormalBlending,
        
    })
    const sphere = new THREE.Mesh(sphereGeometry, sphereMaterial)
    sphere.position.set(0, 0, 0)                    // start at center
    scene.add(sphere)

    // Store reference so we can update it later
    points.userData.sphere = sphere
    points.userData.sizeFadeProgress = 0.0;

    scene.add(points)
    activeTrails.value.push(points)
    activeTrailHeads.value.push(sphere)

    console.log('✅ Trail created - Target distance:', targetPos.length().toFixed(1))
    return points
}

const disposeObject = (obj: THREE.Object3D | null) => {
    if (!obj) return

    scene.remove(obj)
    if(obj instanceof THREE.Mesh){
        if (obj.geometry) obj.geometry.dispose()

        if (obj.material) {
            obj.material.opacity = 0
            obj.visible = false
            if (Array.isArray(obj.material)) {
                obj.material.forEach(m => m.dispose())
            } else {
                obj.material.dispose()
            }
        }
    }
}


const updateTrails = () => {
    for (let i = activeTrails.value.length - 1; i >= 0; i--) {
        const trail = activeTrails.value[i]
        
        if (!(trail instanceof THREE.Points)) continue

        const data = trail.userData as any
        if (!data) continue
        

        //trail disppears or becomes invisible by time it reaches target position
        //disppears too fast
        //if depthTest is not set to false the particle system remains visible at the end and isnt fully disposed

        //what i actually want is that it is visible the entire way and doesn't disippate right away

        

        data.life -= 0.008 //opacity of the trail being subtracted
        data.age += 0.018

        if (!data.sizeFadeProgress) data.sizeFadeProgress = 0

        if (data.life < 0.7) {                    // start shrinking earlier for testing
            data.sizeFadeProgress = Math.min(1.0, data.sizeFadeProgress + 0.04)
        }


     

        const sizeAttribute = trail.geometry.getAttribute('size') as THREE.BufferAttribute | undefined
        
        if (sizeAttribute) {
                const sizes = sizeAttribute.array as Float32Array

                for (let x = 0; x < sizes.length; x++) {
                    const progress = x / (sizes.length - 1)          // 0.0 = tail, 1.0 = head

                    // Base size that tapers from tail to head
                    let baseSize = .5 + (progress * 1.8)            // small at tail, big at head

                    // Overall fade as the trail dies
                    if (data.life < 0.85) {
                        const fadeFactor = data.life / .85
                        baseSize *= fadeFactor
                    }

                    // Gentle lerp so it doesn't snap
                    sizes[x] = THREE.MathUtils.lerp(sizes[x] ?? 2.0, baseSize, 0.5)
                }


            sizeAttribute.needsUpdate = true
        }

        


        if (data.life <= 0.01) {

            // Force all particles to center and make them invisible
            const positions = trail.geometry.attributes.position.array as Float32Array
            for (let p = 0; p < positions.length; p += 3) {
                positions[p]     = 0
                positions[p + 1] = 0
                positions[p + 2] = 0
            }
          

            trail.geometry.attributes.position.needsUpdate = true
            
            setTimeout(() => {
                //clean up sphere
                if (data.sphere) {
                disposeObject(data.sphere)
                // scene.remove(data.sphere)
              
                // data.sphere.geometry.dispose()
                // data.sphere.material.dispose()
                const index = activeTrailHeads.value.indexOf(data.sphere)
                if (index > -1) activeTrailHeads.value.splice(index, 1)
               
                }
                //clean up trail
                // if (trail.parent) scene.remove(trail)
                disposeObject(trail)
                // trail.geometry.dispose()
                // trail.material.dispose()
                const index = activeTrails.value.indexOf(trail)
                if (index > -1) activeTrails.value.splice(index, 1)
              
            },16)
            continue
        }

        const positions = trail.geometry.attributes.position.array as Float32Array

       
        for (let p = 0; p < positions.length; p += 3) {
            const progress = p / positions.length
            
            //  // Controls how fast the trail "shoots" toward the target
             const shootSpeed = .5                    // ← Increase to make it faster

            // // How much of the trail remains visible (tail length)
            // const tailLength = 0.4                   // ← 0.4 = short tail, 0.8 = long tail

            // // Calculate current head position (0 → 1)
             const head = Math.min(1.0, (1.0 - data.life) * shootSpeed)


            // if (sizeAttribute) {
            //     const sizes = sizeAttribute.array as Float32Array

            //     for (let x = sizes.length; x >=0; x--) {
            //         sizes[x] = (x/3) - .5
            //     }

            //     sizeAttribute.needsUpdate = true
            // }
            
            
            if(head == 1){
           
           
            }
            
          

            // Build-up effect: trail grows from center toward target
            const buildProgress = Math.min(1.0, (1.0 - data.life) * 2)   // ← adjust 1.6 to change speed

            const finalProgress = Math.min(progress, buildProgress)

            positions[p]     = THREE.MathUtils.lerp(data.startPosition.x, data.targetPosition.x, finalProgress) 
            positions[p + 1] = THREE.MathUtils.lerp(data.startPosition.y, data.targetPosition.y, finalProgress) 
            positions[p + 2] = THREE.MathUtils.lerp(data.startPosition.z, data.targetPosition.z, finalProgress) 

            

      
        }

      
        
        trail.geometry.attributes.position.needsUpdate = true
        trail.material.opacity = data.life * data.life
        
        if (data.sphere) {
            // Move sphere along the path (you can change the 0.95 to control how far ahead it is)
            // const progress = Math.min(1.0, 1.0 - data.life)   // 0 → 1 as trail fades

            const finalProgress = Math.min(1.0, (1.0 - data.life) * 3)   // ← adjust 1.6 to change speed

            // const finalProgress = Math.min(progress, buildProgress)
            data.sphere.position.x = THREE.MathUtils.lerp(data.startPosition.x, data.targetPosition.x, finalProgress)
            data.sphere.position.y = THREE.MathUtils.lerp(data.startPosition.y, data.targetPosition.y, finalProgress)
            data.sphere.position.z = THREE.MathUtils.lerp(data.startPosition.z, data.targetPosition.z, finalProgress)

            // Optional: make sphere pulse

            let scale:number = 1;

            if(startHeightOffset.value != 40){
                scale = .5
            }

            data.sphere.scale.setScalar(scale + Math.sin(Date.now() * 0.01) * 0.1)
        }
    }
}




const checkAnimTime = (time:number) =>{

    if (!isWaiting.value || !spinAction.value) return

    const elapsed = spinAction.value.time
    const duration = spinAction.value.getClip().duration || 1

    if(elapsed > duration * 0.25){
    hideOriginalFace()
    }
    
    if(elapsed > duration * 0.35){
        showFaces()
    }
        
    // Trigger when animation is halfway through
    if (elapsed > duration * 0.5) {

       

        const target = revealItems.value[spinCount.value]

        if (target && !target.group?.userData.lineCreated) {
            console.log(`Halfway through spin ${spinCount.value} → showing link`)


            // Create line only once (using first mesh as reference)
            const firstMesh = target.meshes[0]

            // spincount check for debugging purposes remove this after done ***
            if (firstMesh) {

            const trail = createParticleTrail(firstMesh)
                //LINE DRAW EXAMPLE
            console.log('particle trail created:',trail)

            
           
            }
            
        
            target.meshes.forEach((mesh, index) => {
                if (mesh instanceof THREE.Mesh) {
                    mesh.material.opacity = 0
                    mesh.frustumCulled = false
                    if (mesh.material) {
                        gsap.to(mesh.material, {
                        opacity: 1,
                        duration: 1,
                        ease: "power2.in",        // nice smooth fade
                            onComplete: () => {
                                mesh.visible = true

                                
                                if(mesh.name.includes('_border')){
                                    //create and add raycast proxies for better performance and not have to raycast on high poly mesh
                                    createRaycastProxies(mesh)
                                }
                            }
                        })
                        mesh.material.needsUpdate = true
                    }
                   

                mesh.material.needsUpdate = true
                  
                }
            })

         

            

        }

        isWaiting.value = false   // Stop checking
    }
}

//raycast proxies (boxes) for the links 
const createRaycastProxies = (mesh: THREE.Mesh) =>{

    const box = new THREE.Box3().setFromObject( mesh)  // Use parent if possible
    const center = box.getCenter(new THREE.Vector3())
    const size = box.getSize(new THREE.Vector3())

    const proxyGeo = new THREE.BoxGeometry(
        size.x * 1.35, 
        size.y * 1.35, 
        size.z * 1.35
    )

    const proxyMat = new THREE.MeshBasicMaterial({
        visible: false,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide
    })

    const proxy = new THREE.Mesh(proxyGeo, proxyMat)
    proxy.position.copy(center)
    console.log('raycast proxy position:',proxy.position)
    const linkName = mesh.name.split('_')[0]
    proxy.name = `${linkName}_box`        // Important: shop_box, blog_box, etc.
    proxy.userData.linkName = linkName
    proxy.layers.set(1)
    
    scene.add(proxy)
    if(raycastProxies.value)
    raycastProxies.value.push(proxy)
                                
                                    
}


//raycast proxy(box) for the card
const createRaycastProxy = (mesh: THREE.Mesh[]) =>{

    mesh.forEach((child,target)=>{
        const box = new THREE.Box3().setFromObject(child)  // Use parent if possible
        const center = box.getCenter(new THREE.Vector3())
        const size = box.getSize(new THREE.Vector3())

        const proxyGeo = new THREE.BoxGeometry(
            size.x * 1.35, 
            size.y * 1.35, 
            size.z * 1.35
        )

        const proxyMat = new THREE.MeshBasicMaterial({
            visible: false,
            transparent: true,
            opacity: 0,
            side: THREE.DoubleSide
        })

        const proxy = new THREE.Mesh(proxyGeo, proxyMat)
        proxy.position.copy(center)
        console.log('raycast card proxy position:',proxy.position)
        proxy.name = `${child.name}_box`        // Important: shop_box, blog_box, etc.
        proxy.userData.name = `${child.name}_box`
        proxy.layers.set(1)
        
        scene.add(proxy)
        if(raycastCardProxies.value)
        raycastCardProxies.value.push(proxy)
    })

   
}





const showOriginalFace = () =>{
    if(originalFace.value){
        originalFace.value.forEach((group)=>{
            group.traverse((child) =>{
                if(child instanceof THREE.Mesh){
                    child.material.opacity = 0
                    child.frustumCulled = false
                    if(child){
                        gsap.to(child.material,{
                            opacity:1,
                            duration:.8,
                            ease: "power2.in",
                            onComplete: ()=>{
                                if(glowLightOuter.value && glowLightInner.value){
                                glowLightOuter.value.visible = false
                                glowLightInner.value.visible = false
                                }
                                child.visible = true
                                animationComplete.value = true
                            }
                        })
                    }
                    child.material.needsUpdate = true
                }
            })
        })

    }
}

const hideOriginalFace = () =>{

    if(originalFace.value){
        originalFace.value.forEach((group)=>{
            group.traverse((child) =>{
            if(child instanceof THREE.Mesh){
                child.material.opacity = 1
                child.frustumCulled = false
                if(child){
                    gsap.to(child.material,{
                        opacity:0,
                        duration:.4,
                        ease: "power2.out",
                        onComplete: ()=>{
                            child.visible = false
                        }
                    })
                }
                child.material.needsUpdate = true
            }
            })
        })
        

    }
}


// TEMP FUNCTION FOR WHEN ROTATING CARD MANUALLY
const hideBackFaceOnRot8 = () =>{

    if(backFaces.value)
    backFaces.value.forEach((mesh) =>{
        mesh.visible = false
    })
    isOriginalFaceHidden.value = true
}



const showFaces = async()=>{

    
    for(let x = 0; x < revealFaces.value.length; x++){
        const meshType = revealFaces.value[x]
        if(meshType){
            meshType.meshes.forEach((mesh)=>{
                const faceTarget = chakraArr.value[spinCount.value]
                if(faceTarget){
                    if(mesh.name.includes(faceTarget)){
                       

                        if (mesh instanceof THREE.Mesh) {

                            //BLOOM PASS EFFECT, STILL NOT SURE IF IT DOES ANYTHING
                            if(mesh.name.startsWith('9faceemit')){
                                if(mesh.material){
                                mesh.material.emissiveIntensity = 50
                                bloomPassRef.value.strength = 50.0
                                }
                            }

                            //CONTROL LIGHTING EFFECT USING MATERIAL FROM THE BASE FACE
                            if(mesh.name.startsWith('9facebase')){
                                if(mesh.material){
                                    if(glowLightOuter.value && glowLightInner.value){
                                    const color = new THREE.Color(mesh.material.color.r, mesh.material.color.g, mesh.material.color.b)
                                    glowLightOuter.value.color = color
                                    glowLightOuter.value.intensity = 100000 / lightIntensity.value
                                    glowLightInner.value.color = color
                                    glowLightInner.value.intensity = 1000 / lightIntensity.value
                                    }
                                    
                                }
                            }

                            mesh.material.opacity = 0
                            mesh.frustumCulled = false
                            if (mesh.material) {
                                gsap.to(mesh.material, {
                                opacity: 1,
                                duration: .1,
                                ease: "power2.in",        // nice smooth fade
                                    onComplete: () => {
                                        mesh.visible = true
                                    }
                                })
                                mesh.material.needsUpdate = true
                            }
                        

                        mesh.material.needsUpdate = true
                        
                        }
                    }
                }
            })
        }
    }
}
const hideFaces = async()=>{

    for(let x = 0; x < revealFaces.value.length; x++){
        const meshType = revealFaces.value[x]
        if(meshType){
            meshType.meshes.forEach((mesh)=>{
              
                const faceTarget = chakraArr.value[spinCount.value - 1]
                if(faceTarget){
                    if(mesh.name.includes(faceTarget)){
                        
                        if (mesh instanceof THREE.Mesh) {
                            mesh.material.opacity = 1
                            mesh.frustumCulled = false
                            let duration = .5
                            if(faceTarget == 'throat'){
                                duration = .8
                            }
                            if (mesh.material) {
                                gsap.to(mesh.material, {
                                opacity: 0,
                                duration: duration,
                                ease: "power2.out",        // nice smooth fade
                                    onComplete: () => {
                                        mesh.visible = false
                                    }
                                })
                                mesh.material.needsUpdate = true
                            }
                        

                        mesh.material.needsUpdate = true
                        
                        }
                    }
                }
            })
        }
    }
}


const playAnim = async() =>{
            console.log(mixerRef.value)
        
            if(mixerRef.value && spinAction.value){
                
                for(let x = 1; x<=maxCount; x++){
                isWaiting.value = true
                spinAction.value.reset()
                spinAction.value.stop()
                spinAction.value.setLoop(THREE.LoopOnce,1)
                spinAction.value.clampWhenFinished = true;
                spinAction.value.timeScale = .01
                spinAction.value.time = 0
                spinAction.value.enabled = true
             
                spinAction.value.play()
        

                await new Promise<void>((resolve) =>
                    {
                        //on individual animation finished
                        const onFinished = () =>{

                    
                            spinCount.value +=1
                            hideFaces()

                            //FLOATING FUNCTION
                            setTimeout(()=>{
                            const index = spinCount.value - 1
                            const target = revealItems.value[index]
                                if (target) {
                                    target.meshes.forEach((mesh) => {
                                        if (mesh instanceof THREE.Mesh && !mesh.userData.isFloating) {
                                            mesh.userData.isFloating = true
                                            mesh.userData.originalY = mesh.position.y
                                            
                                            floatingMeshes.value.push(mesh)
                                            
                                            //console.log(`Started floating mesh: ${mesh.name}`)
                                        }
                                    })
                                }
                            },500)

                           
                            console.log(`animation ${spinCount.value} complete`)

                        // ON FINAL ANIMATION FINISHED, MAX COUNT REACHED
                            if(spinCount.value == maxCount){

                                //moved animation complete to the below function
                               
                                showOriginalFace() //display original 9 face and set animationcomplete to true
                                //test function to hide the back face entirely for ad purposes on manual rotation
                                //timeout needed for test because the above function call runs conflicting visibility calls
                                // setTimeout(()=>{
                                //     hideBackFaceOnRot8() 
                                // },1000)        
                                
                            //ADD CAMERA POSITION CHANGE FOR 3D PERSPECTIVE
                              
                                    setTimeout(()=>{
                                        if(camera.value){
                                   
                                        //smallest viewport, zoom in more z
                                        let zpos = window.innerHeight
                                        if(startHeightOffset.value == 15){
                                            zpos = window.innerHeight/1.2
                                        }
                                        const pos = new THREE.Vector3(100,200,zpos)
                                        gsap.to(camera.value.position,{
                                            x:pos.x,
                                            y:pos.y,
                                            z:pos.z,
                                            duration:5,
                                            ease:'out',
                                            onUpdate: () => {
                                                if(camera.value && controls.value){
                                                camera.value.updateProjectionMatrix();
                                                controls.value.update()
                                                }
                                            },
                                            onComplete: () => { 
                                                if(camera.value){
                                                console.log('camera rotating to this position:', camera.value.position)}
                                                createRaycastProxy(rotatingMeshes.value)
                                                
                                            }
                                        })
                                        }
                                    },1000)
                               


                                  // ALLOW RAYCASTING TO TAKE EFFECT
                                // onMouseMove()
                                

                                //ALLOW THE CARD TO OSCILLATE LEFT AND RIGHT IN RENDERER LOOP
                                rotatingMeshes.value.forEach((mesh) =>{
                                    mesh.userData.isRotating = true
                                    mesh.userData.originalRotY = mesh.rotation.y
                                    })
                                
                            

                            }
                            if(mixerRef.value){
                            mixerRef.value.removeEventListener('finished', onFinished);
                            }
                            resolve()
                        }
                        if(mixerRef.value){
                        
                        mixerRef.value.addEventListener('finished', onFinished);
                        }
                    })
                }
                //     const onLoop = () =>{
                   
                    
                    
                // }
                // mixerRef.value.removeEventListener('loop', onLoop)
                // mixerRef.value.addEventListener('loop', onLoop);
                
                
            }
    
       

}

//RAYCASTING FUNCTION FOR MOUSE MOVEMENT/HOVER

const isIntersecting = ref<boolean>(false)
const LinkIntersecting = ref<string>('')

// let raycastTimeout = null
// const RAYCAST_INTERVAL = 16

const raycaster = new THREE.Raycaster()
const mouse = new THREE.Vector2()


let lastRaycast = 0
const raycastInterval = 1000 / 60

const isGrabbing = ref<boolean>(false)
const isDragging = ref<boolean>(false)
const isOriginalFaceHidden = ref<boolean>(false)
const canGrab = ref<boolean>(true)
const canRotateFreely = ref<boolean>(true)
const prevMousePos = ref<number>(0)
const totalRotation = ref<number>(0)           // cumulative rotation in radians
const fullSpins = ref<number>(0)               // number of complete 360° spins
const lastRotationY = ref<number>(0)

const raycast = (evt: MouseEvent) =>{

    if(!animationComplete.value) return

    const now = Date.now()
    if (now - lastRaycast < raycastInterval) return
    lastRaycast = now
 

    if(!renderer.value || !camera.value) return
                
    const rect = renderer.value.domElement.getBoundingClientRect()//account for canvas
    mouse.x = ((evt.clientX - rect.left) / rect.width) * 2 - 1
    mouse.y = -((evt.clientY - rect.top) / rect.height) * 2 + 1
      
    
    raycaster.setFromCamera(mouse, camera.value)


   
   
    // === DEBUG BLOCK ===
    // console.log('--- Raycast Debug ---')
    // console.log('Mouse normalized:', mouse.x.toFixed(3), mouse.y.toFixed(3))
    // console.log('Raycast targets count:', raycastProxies.value.length)
    // raycaster.layers.set(1)
    // const intersects = raycaster.intersectObjects(raycastProxies.value, false)

    // console.log('Intersects found:', intersects.length)
    // console.log('Camera position:', camera.value?.position)
    // console.log('Camera near/far:', camera.value?.near, camera.value?.far)
    // if (intersects.length > 0) {
    //     if(intersects[0]){
    //     console.log('Hit object:', intersects[0].object.name)
    //     console.log('Distance:', intersects[0].distance)
    //     }
    // } else {
    //     console.log('No hits - checking if proxies are in front of camera')
    //     // Quick visibility check
    //     raycastProxies.value.forEach((proxy, i) => {
    //         const dist = proxy.position.distanceTo(camera.value!.position)
    //         console.log(`Proxy ${i} (${proxy.name}) distance from camera: ${dist.toFixed(1)}`)
    //     })
    // }
     raycaster.layers.set(1)

     if(!raycastProxies.value) return

        // console.log('raycast proxies again:',raycastProxies.value)
      
        const intersects = raycaster.intersectObjects(raycastProxies.value ?? [], false)

        const intersectsCard = raycaster.intersectObjects(raycastCardProxies.value, false)

        
        //POINTER STYLE CHECK FOR BOTH GROUPS OF TARGETS
        if(intersects.length > 0 || intersectsCard.length > 0){
            if(!isGrabbing.value) //MAKE SURE THE CARD ISN'T BEING GRABBED
            document.body.style.cursor = 'pointer';
           
        }
        else{
        document.body.style.cursor = 'auto'
        }

        //CARD RAYCASTING CHECK
        //console.log('card objects:',intersectsCard)
        if(intersectsCard.length > 0){
          
            if(intersectsCard[0]){

                const obj = intersectsCard[0]
                if(evt.type == 'pointerup'){
                    document.body.style.cursor = 'pointer';
                    isGrabbing.value = false
                    prevMousePos.value = 0
                    canGrab.value = false

                    adMeshs.value.forEach((mesh, target)=>{

                        if(mesh.name.startsWith('advert_text_')){
                            gsap.to(mesh.position,{
                            x:0,
                            y:0,
                            z:-2,
                            duration:3,
                            ease:'power2.in',
                            onComplete:()=>{
                                    //if last mesh was rotated back to original position
                                    // if(target == adMeshs.value.length - 1){
                                    //     // allow sinusoidal movement again
                                      
                                    //     adIndex.value = 0
                                    // }
                                }
                            })
                        }
                        
                        gsap.to(mesh.rotation,{
                            x:0,
                            y:0,
                            z:0,
                            duration:2,
                            ease:'power2.in',
                            onComplete:()=>{
                                    //if last mesh was rotated back to original position
                                    // if(target == adMeshs.value.length - 1){
                                    //     // allow sinusoidal movement again
                                      
                                    //     adIndex.value = 0
                                    // }
                                }
                            })
                    })   
                    rotatingMeshes.value.forEach((mesh, target)=>{

                        
                        gsap.to(mesh.rotation,{
                            x:0,
                            y:0,
                            z:0,
                            duration:2,
                            ease:'power2.in',
                            onComplete:()=>{
                                    //if last mesh was rotated back to original position
                                    if(target == rotatingMeshes.value.length - 1){
                                        // allow sinusoidal movement again
                                        canRotateFreely.value = true
                                        totalRotation.value = 0
                                        fullSpins.value = 0
                                        lastRotationY.value = 0
                                        canGrab.value = true
                                       
                                    }
                                }
                            })
                        
                       
                        
                    })
                  
                   
                    
                }

                if(isGrabbing.value && canGrab.value){
                    if(evt.type == 'pointermove'){
                        
                        isDragging.value = true
                        document.body.style.cursor = 'grabbing';
                        const currentMouseX = mouse.x   // your normalized mouse x (-1 to 1)

                        if(isDragging.value){
                            if(!isOriginalFaceHidden.value)
                            hideBackFaceOnRot8()

                           

                            console.log('ad index:', adIndex.value)

                            // console.log('dragging while moving')
                            // console.log('x position:', mouse.x)
                            const delta = currentMouseX - prevMousePos.value
                            const deltaRotation = delta * 20
                                // if(fullSpins.value > 0){


                                    //FIX THIS LOGIC
                                    //
                                    adMeshs.value.forEach((mesh)=>{
                                        mesh.rotation.y += deltaRotation
                                        if(mesh.name.endsWith(`_${adIndex.value}`)){

                                            if(mesh.name.includes('advert_text_')){

                                                //THIS IS SPECIFIC FOR THE CURRENT TEXT MESH
                                                //FIX Z INDEXING AND X POSITION TO CENTER WITHIN BORDER
                                                mesh.position.z = .20
                                               mesh.position.x = .10
                                            }
                                            mesh.visible = true
                                            mesh.frustumCulled = false
                                            if(mesh.material instanceof THREE.MeshStandardMaterial)
                                            mesh.material.needsUpdate = true
                                        }
                                        else{
                                            mesh.visible = false
                                        }
                                    })   
                                // }
                                
                                rotatingMeshes.value.forEach((mesh)=>{
                                   
                                    mesh.rotation.y += deltaRotation
                                    console.log(deltaRotation)
                                    // Track cumulative rotation
                                    totalRotation.value += deltaRotation
                                    
                                  
                                    
                                    
                                    // Detect full spins Math.PI * 2

                                    // Detect 180 spins Math.PI * 4
                                    const currentSpins = Math.floor(totalRotation.value / (Math.PI * 2))
                                    console.log(currentSpins)
                                    

                                    if(currentSpins == 1 || currentSpins == -1){
                                        adIndex.value +=1
                                        if(adIndex.value >= maxAds.value)
                                        adIndex.value = 0
                                    }

                                    console.log('ad index:', adIndex.value)
                                    // if(Math.sign(currentSpins) == -1){
                                    //     adIndex.value += currentSpins * -1
                                    // }
                                    // else{
                                    //     adIndex.value += currentSpins 
                                    // }

                                   

                                    // console.log('current spings:', currentSpins)
                                    // if (currentSpins > fullSpins.value) {

                                    //     const spinsThisFrame = currentSpins - fullSpins.value
                                    //     console.log('total spins this frame:', currentSpins)
                                    //     fullSpins.value = currentSpins
                                        


                                    //     // if (spinsThisFrame > 0) {
                                    //     //     console.log(`🎉 Clockwise full spin! Total: ${fullSpins.value}`)
                                    //     //     adIndex.value += spinsThisFrame
                                    //     // } else if (spinsThisFrame < 0) {
                                    //     //     console.log(`🎉 Counter-clockwise full spin! Total: ${fullSpins.value}`)
                                    //     //     adIndex.value += spinsThisFrame   // will be negative
                                    //     // }
                                    //     console.log(`🎉 Full spin completed! Total spins: ${fullSpins.value}`)
                                        
                                    //     // You can trigger something here (sound, UI update, etc.)
                                    // }

                                    

                                    
                                })
                          
                            
                        }
                        prevMousePos.value = currentMouseX
                    }
                    else{
                       
                        isDragging.value = false
                        console.log('no longer dragging')
                    }
                }

            
                if(evt.type == 'pointerdown'){
                    canRotateFreely.value = false
                    document.body.style.cursor = 'grabbing';
                    isGrabbing.value = true
                    console.log('pointerdown fired!')
                }
                
                
            
            }
        }
        else{
          
        }



        //LINKS RAYCASTING CHECK
        //console.log(intersects)
        if (intersects.length > 0) {
           
            
           
            if(intersects[0]){
                
                 const mesh = intersects[0].object
                 
                //console.log(hoverFlags.value)
                // //  console.log(mesh)
                    const meshPart = mesh.name.split('_')[1]
                    const LinkName = mesh.name.split('_')[0]    

                    //console.log('active link hover:',LinkName)
                    if(LinkName){
                    const index  = links.value.indexOf(LinkName)
                    hoverFlags.value[index] = true
                    //console.log(hoverFlags.value)
                    }
           
                    if(meshPart){
                        LinkIntersecting.value = meshPart
                    }
                    
                    floatingMeshes.value.forEach((mesh, target)=>{
                        
                        if(!mesh.name.startsWith(`${LinkName}_`)){
                           
                            //console.log('keeping original color for:', mesh.name)
                            if(mesh.material instanceof THREE.MeshStandardMaterial){        
                                const originalColor = mesh.userData.OriginalColor
                                const originalEmissive = mesh.userData.OriginalEmissive
                                const originalRoughness = mesh.userData.OriginalRoughness
                                const originalMetalness = mesh.userData.OriginalMetalness
                                mesh.material.color.setHex(originalColor)
                                mesh.material.emissive = new THREE.Color(originalEmissive)
                                mesh.material.roughness = originalRoughness
                                mesh.material.metalness = originalMetalness
                            }
                            
                        }
                        // console.log(mesh.name)
                            if(mesh.name == `${LinkName}_border`){
                                if(LinkName)
                                linkSelected.value = LinkName
                                
                               // console.log('changed material of:',mesh.name)
                                //NEED TO CLONE OR SAVE MATERIAL OR SOMETHING SO IT DOESNT EFFECT THE OTHER MATERIALS
                                if(mesh.material instanceof THREE.MeshStandardMaterial){
                                    //play with these colors and settings, dont like the current "gold" I get
                                    const originalColor = mesh.userData.OriginalColor
                                    mesh.userData.OriginalColor = originalColor

                                    mesh.material.color.set(0x403301)
                                    mesh.material.metalness = 1.0
                                    mesh.material.roughness = 0.1
                                    mesh.material.emissive = new THREE.Color(0x403301)
                                    mesh.material.emissiveIntensity = 9
                                    
                                    
                                    
                                }
                                //if click event
                                if(evt.type == 'pointerdown'){
                                    if(LinkName)
                                    routeUser(LinkName)
                                }
                                
                            }
                           
                        
                                           
                    })

                    

            }
           
        }
        else{
            
            //reset hover flags, if theres no objects being hit that means no link is being hovered on
            
            linkSelected.value = ''
            hoverFlags.value.forEach((flag, index)=>{
                if(flag){
                    
                    hoverFlags.value[index] = false
                    
                }
            })
            resetMesh()
            //console.log('no longer hitting any objects')
            //console.log(hoverFlags.value)
        }
  


}
const resetMesh = () =>{

    

    floatingMeshes.value.forEach((mesh,target) =>{

            if(mesh instanceof THREE.Mesh){
              
                    const originalMaterial = mesh.userData.OriginalMaterial
                    mesh.material = originalMaterial
                    if(mesh.material instanceof THREE.MeshStandardMaterial){
                        if(mesh.name.includes('_border')){
                            const originalColor = mesh.userData.OriginalColor
                            const originalEmissive = mesh.userData.OriginalEmissive
                            const originalRoughness = mesh.userData.OriginalRoughness
                            const originalMetalness = mesh.userData.OriginalMetalness
                            mesh.material.emissive = new THREE.Color(originalEmissive)
                            mesh.material.color.setHex(originalColor)
                        
                            mesh.material.roughness = originalRoughness
                            mesh.material.metalness = originalMetalness
                        }
                        
                    }
            }
  
    })
}

const displayAd = () =>{

   

    
        adMeshs.value.forEach((mesh)=>{
          
            if(mesh.name.startsWith('advert_') && mesh.name.endsWith(`_${fullSpins.value - 1}`)){
                // if(mesh.name.startsWith('advert_text')){
                //     mesh.rotation.z = THREE.MathUtils.degToRad(90);
                // }    
            console.log(mesh)
                    mesh.visible = true
                    if(mesh.material instanceof THREE.MeshStandardMaterial)
                    mesh.material.needsUpdate = true
            }
            
        })
    
}


const routeUser = async(link:string) =>{

   
    await navigateTo(`/${link}`);
}






/**
 * SCENE FUNCTIONS AND INIT
 * 
 * 
 * LOAD SCENE, CAMERA/RENDERER, LIGHTS, MESH, HDRI
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 */







const loadSceneHDRI = async():Promise<boolean> => {
  const hdrLoader = new HDRLoader();
// const exrLoader = new EXRLoader
  const texture = await hdrLoader.loadAsync('/textures/syferfontein_0d_clear_puresky_4k.hdr') 
  if(!texture) return false

  
      texture.mapping = THREE.EquirectangularReflectionMapping;
      scene.background = texture;
      scene.environment = texture
       scene.backgroundRotation.y = Math.PI / 4; // Rotate by 45 degrees on the Y-axis
       scene.environmentRotation.y = Math.PI / 16;
       scene.environmentRotation.z = Math.PI / 12;
      // scene.backgroundRotation.x = Math.PI / 4
      scene.backgroundRotation.x = Math.PI / 8
      scene.backgroundIntensity = .3
    return true

}



const loadMesh = async():Promise<boolean> =>{
    const meshLoader = new GLTFLoader()
    try{

        //util function load
        // const {model, mixer, animations} = await getTarotModel()
        // const tarotCard = model
        // if(animations && animations[0])
        // tarotCard.animations.push(animations[0])
        // if(mixer)
        // setupAnimations(tarotCard, mixer)

        const tarotCard = await tarotStore.loadModel()

        if(tarotStore.animations){
        const spinAnim = tarotStore.animations[0]
        if(spinAnim){
        tarotCard.animations.push(spinAnim)
       }
    }

        window.outerWidth >= 1024 ? (tarotCard.scale.set(50,50,50), startHeightOffset.value = 40, lightIntensity.value = .25 ): 
        window.outerWidth >= 642 ? (tarotCard.scale.set(35,35,35), startHeightOffset.value = 30, lightIntensity.value = 1 ) : 
        window.outerWidth < 390 ? (tarotCard.scale.set(22,22,22) , startHeightOffset.value = 15, lightIntensity.value = 10): (tarotCard.scale.set(30,30,30) , startHeightOffset.value = 25, lightIntensity.value = 1)

    
        //intensity controlled at the showFaces function
        glowLightOuter.value = new THREE.PointLight(0xE3F2FC, 0, 100)  // color, intensity, distance
        const pos = new THREE.Vector3(0,startHeightOffset.value,15)
        glowLightOuter.value.position.copy(pos)
      
        //intensity controlled at the showFaces function
        glowLightInner.value = new THREE.PointLight(0xE3F2FC, 0, 45)
        const pos2 = new THREE.Vector3(0,startHeightOffset.value,35)
        glowLightInner.value.position.copy(pos2)
      
       
        scene.add(glowLightOuter.value)
        scene.add(glowLightInner.value)

        tarotCard.rotation.y = Math.PI * 2
        scene.add(tarotCard)
        tarotCardRef.value = tarotCard
     
       
        console.log(tarotCard)
        const prefixToMeshes = new Map<string, THREE.Object3D[]>()
        const faceMeshes = new Map<string, THREE.Object3D[]>()
       

        tarotCard.traverse((child) =>{
            const targets:string[] = ['shop','message','blog','podcast','contact']
            const faceTargets:string[] = ['9border_','9facebase_','9faceemit_','9facetexture_']



            //THIS IS FOR ANIMATION AND SINUSOIDAL ROTATING PURPOSES, NOT FLOATING MESHES
            if(child instanceof THREE.Group){
                if(child.name.includes('9originalface') || child.name.includes('9backface') || child.name.includes('card')|| child.name.includes('9back')){
                    child.children.forEach((meshes) =>{
                        if(meshes instanceof THREE.Mesh)
                        rotatingMeshes.value.push(meshes)
                        
                    })
                }

                if(child.name.includes('9originalface') || child.name.includes('9backface')){
                    if(originalFace.value)
                    originalFace.value.push(child)
                }
               
                
                if(child.name.includes('9back') || child.name.includes('9backface')){
                    child.children.forEach((meshes)=>{
                        if(backFaces.value)
                        backFaces.value.push(meshes)
                        
                       
                    })
                   
                }
            }
           
           
            // ADVERTISEMENT MESHES
           
            //NEED TO FIX THIS LOGIC AND MAKE SURE THE ARRAY OF AD MESHES IS CREATED PROPERLY WITH CORRECT INDEXING AND NAME

            //the bases are defined as groups by blender
            // if(child instanceof THREE.Group){
            //     if(child.name.startsWith('advert_')){

                   
                   
            //         child.children.forEach((mesh, target)=>{
            //             if(mesh instanceof THREE.Mesh){
            //                 mesh.visible = false
            //                 mesh.name = `advert_base_${baseIndex.value}_part_${target}`
            //                 adMeshs.value.push(mesh)
            //             }
                    
            //         })
            //         baseIndex.value+=1
            //     }
            // }
            

            //ADVERT MESHES
            if(child instanceof THREE.Mesh){
                if(child.name.startsWith('advert_')){
                    if(child.name.startsWith('advert_text_')){
                        // Force correct orientation
                        
                        
                        // child.rotation.set(Math.PI/2, 0, 0)   // adjust these values if needed
                        // child.matrixAutoUpdate = true
                        child.material.emissive = new THREE.Color(0x222222)
                        child.material.emissiveIntensity = 0.8
                        // child.material.side = THREE.FrontSide
                        // child.material.transparent = true
                        child.material.needsUpdate = true
                    }
                child.visible = false
                child.userData.originalRotY = child.position.y //this just works for some reason, dont change to rotation.y
                child.userData.originalPosZ = child.position.z
                adMeshs.value.push(child)
                // rotatingMeshes.value.push(child)
                }
            }
        

            

            console.log('ad meshes array:', adMeshs.value)




            //ANIMATION AND SINUSOIDAL FLOATING MESH PURPOSES
            if(child instanceof THREE.Mesh){
                // if(targets.some(target => child.name.includes(target))){
                //     //hide the children
                //     child.visible = false
                // }

             
                for(const target of targets){

                    if(child.name.includes(target) || child.name.startsWith(target)){
                        if (!prefixToMeshes.has(target)) {
                            prefixToMeshes.set(target, [])
                        }
                        prefixToMeshes.get(target)!.push(child)
                        break // once we match a target, no need to check others
                    }
                }
               
             
                for (const faceTarget of faceTargets){
                    if(child.name.includes(faceTarget) || child.name.startsWith(faceTarget)){
                        if(!faceMeshes.has(faceTarget)){
                            faceMeshes.set(faceTarget, [])
                        }
                        faceMeshes.get(faceTarget)!.push(child)
                        break
                    }
                }
               
             
               
            }
        })

        
        

        //push the prefixmeshes into a THREE GROUP
        prefixToMeshes.forEach((meshes, target) => {
            meshes.forEach(mesh => {
                if (mesh instanceof THREE.Mesh) {
                    mesh.visible = false          // Make sure they're hidden at start
                    mesh.frustumCulled = false
                    //only save material if on first load, else the last material on link click gets saved to the mesh
                    if(tarotStore.isFirstLoad){
                    mesh.userData.OriginalMaterial = mesh.material.clone()
                    mesh.userData.OriginalColor = mesh.material.color.getHex()
                    mesh.userData.OriginalEmissive = mesh.material.emissive
                    mesh.userData.OriginalMetalness = mesh.material.metalness
                    mesh.userData.OriginalRoughness = mesh.material.roughness
                    mesh.userData.OriginalPosition = mesh.position
                    }
                }
            })


            
            console.log(raycastProxies.value)

            revealItems.value.push({
                group: null,                      // We won't use group
                name: target,
                label: target,
                meshes: meshes                    // array of the 4 meshes
            })
          
        })

        // console.log(prefixToMeshes)

        console.log(faceMeshes)

      
        
        faceMeshes.forEach((meshes, target) =>{
            meshes.forEach(mesh=>{
                if (mesh instanceof THREE.Mesh) {
                    mesh.visible = false          // Make sure they're hidden at start
                    mesh.frustumCulled = false
                }
            })

            revealFaces.value.push({
                group: null,                      // We won't use group
                name: target,
                label: target,
                meshes: meshes                    // array of the 4 meshes
            })
        })
        // const initialPos = new THREE.Euler(0,0,0)
        // tarotCard.position.set(initialPos.x, initialPos.y, initialPos.z)
        // const cameraPos = camera.value?.position.clone()
        // if(cameraPos){
        //     console.log(cameraPos)
           
        //     tarotCard.rotation.set(0,90,0)
        // }
    
        return true
    }
    catch(error){
        throw new Error('failed to load mesh')
        
    }
  


    
}

const handleResize = () => {

    console.log(window.outerWidth)
    window.outerWidth >= 1024 ? tarotCardRef.value?.scale.set(50,50,50) : 
    window.outerWidth >= 642 ? tarotCardRef.value?.scale.set(35,35,35) : 
    window.outerWidth < 390 ? tarotCardRef.value?.scale.set(22,22,22): tarotCardRef.value?.scale.set(30,30,30)

  
}



const init = async():Promise<boolean> =>{

    try{
        // stats.value = new Stats()
        // document.body.appendChild(stats.value.dom);
        // stats.value.dom.classList.add('custom-stats-panel');
        scene.background = new THREE.Color(0xFFFFFF)
        camera.value = new THREE.PerspectiveCamera( 45, window.innerWidth / window.innerHeight, 1, 10000  );
        camera.value.name = 'scene_camera'
        const directionalLight = new THREE.DirectionalLight(0xffffff, 1); // White light, intensity 3
        directionalLight.position.set(10, 100, 10);
        scene.add(camera.value, directionalLight)

       
        
        
        // glowLight.value = new THREE.PointLight(0xE3F2FC, 100000, 60)  // color, intensity, distance
        // const pos = new THREE.Vector3(0,startHeightOffset.value + 35,30)
    
        // const axesHelper = new THREE.AxesHelper(200)
        // scene.add(axesHelper)
        const z_pos = window.innerHeight
        camera.value.position.set(0,0, z_pos)
        renderer.value = new THREE.WebGLRenderer({
            antialias: true,
            logarithmicDepthBuffer: true, //fixes clipping in the air
        });
        renderer.value.shadowMap.enabled = true; 
        renderer.value.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.value.setSize( window.innerWidth, window.innerHeight );
        renderer.value.setPixelRatio(Math.min(window.devicePixelRatio, 2)) //hardware antialiasing
        useEventListener(window, 'resize', (evt) => {
            if(camera.value)
            camera.value.aspect = window.innerWidth / window.innerHeight
            camera.value?.updateProjectionMatrix()
            renderer.value?.setSize(window.innerWidth, window.innerHeight)
        
        })
        controls.value = new OrbitControls(camera.value, renderer.value?.domElement)
        if(controls.value){
        controls.value.enableDamping = true
        controls.value.enableZoom = false
        controls.value.enableRotate = false
        controls.value.enablePan = false        
        }

        const composer = new EffectComposer(renderer.value)
        const rendererpass = new RenderPass(scene,camera.value)
        composer.addPass(rendererpass)

        const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight),
        1.5,
        1.5,
        0.1)
        composer.addPass(bloomPass)

        bloomPassRef.value = bloomPass
       
        

        console.log(scene)
        
        return true
    }
    catch(error){
        throw new Error('failed to initialize scene')
        
    }
    
    
 
}

/** ANIMATION FUNCTIONS
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 */

let lastTime = performance.now();
const maxFrameDelta = 1 / 30;
const fps = 120;
const fpsInterval = 1000 / fps;
let currentAnimateFn: ((time?: number) => void) | null = null

//create animation function that is recreated every time a new loop is initialized, no caching or hot reload issues
const createAnimateFunction = () => {
    const animate = (time?: number) => {
        if(time){
        const delta = time - lastTime;
    
            //LIMIT FPS SO GPU DOESN'T GO APE
            if (delta > fpsInterval) {
                // const boxMesh = await getMesh()
                
                checkAnimTime(time)
                
                //have the links float after animation is complete
                
                
                floatingMeshes.value.forEach((mesh) => {
                        if (mesh.userData?.isFloating && mesh.userData.originalY !== undefined) {
                            if(mesh.name.startsWith(`${linkSelected.value}_`)){
                                mesh.position.y = mesh.userData.originalY + Math.sin(time * 0.008) * .1
                            }
                            else{
                                mesh.position.y = mesh.userData.originalY + Math.sin(time * 0.003) * .1
                            }
                        
                        }
                    })
                
                //have the card oscillate rotation after animation is complete
                if(animationComplete.value && !isGrabbing.value && canRotateFreely.value){

                    //add logic for ad mesh in here
                    adMeshs.value.forEach((mesh)=>{

                        mesh.rotation.y = mesh.userData.originalRotY + Math.sin(time * 0.003) * .1
                    })


                    rotatingMeshes.value.forEach((mesh)=>{
                        if (mesh.userData?.isRotating && mesh.userData.originalRotY !== undefined) {
                            mesh.rotation.y = mesh.userData.originalRotY + Math.sin(time * 0.003) * .1
                        }
                    })
                }
            
                
                updateTrails()



                if (mixerRef.value) mixerRef.value.update(delta / 1000);  // Delta in seconds


                if(controls.value){
                    controls.value?.update();
                }

                if(camera.value){
                    if(renderer.value)
                    renderer.value.render( scene, camera.value);
                }

                if(stats.value)
                stats.value?.update() //show FPS
            }
        }
    }

    return animate
}

const startAnimation = () => {
    if (!renderer.value) return

    // Force kill any previous loop
    renderer.value.setAnimationLoop(null)

    currentAnimateFn = createAnimateFunction()
    renderer.value.setAnimationLoop(currentAnimateFn)
}

const stopAnimation = () => {
    if (renderer.value) {
        renderer.value.setAnimationLoop(null)
    }
    currentAnimateFn = null
}





/** CACHED LOAD FUNCTIONS
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 * 
 */

 const revealMeshes = () =>{

    //LINKS REVEAL AND RAYCAST PROXY CREATION
     revealItems.value.forEach((target) =>{
        target.meshes.forEach((mesh)=>{
            if(mesh instanceof THREE.Mesh){
                mesh.visible = true
                mesh.frustumCulled = false
                floatingMeshes.value.push(mesh)
                //console.log(`Started floating mesh: ${mesh.name}`)
                //resetMesh()
                
                if(mesh.name.includes('_border')){
                    createRaycastProxies(mesh)
                    // if(mesh.material instanceof THREE.MeshStandardMaterial){
                    //     const originalColor = mesh.userData.OriginalColor
                    //     mesh.material.color.set(0xFFFFFF)
                    
                    // }
                }
               
            }
        })
        
     })

     createRaycastProxy(rotatingMeshes.value)
 }

 const resetCamera = () =>{

    setTimeout(()=>{
            if(camera.value){
        
            //smallest viewport, zoom in more z
            let zpos = window.innerHeight
            if(startHeightOffset.value == 15){
                zpos = window.innerHeight/1.2
            }
            const pos = new THREE.Vector3(100,200,zpos)
            gsap.to(camera.value.position,{
                x:pos.x,
                y:pos.y,
                z:pos.z,
                duration:5,
                ease:'out',
                onUpdate: () => {
                    if(camera.value && controls.value){
                    camera.value.updateProjectionMatrix();
                    controls.value.update()
                    }
                },
                onComplete: () => { 
                    if(camera.value){
                    console.log('camera rotating to this position:', camera.value.position)}
                    // createRaycastProxy(rotatingMeshes.value)
                    
                }
            })
            }
        },1000)
 }










 /** MOUNTED FUNCTIONS
  * 
  * 
  * 
  * 
  */

onMounted(async ()=>{
   
    if(import.meta.client){
             
        const isReady = await init()
        // stats.value = new Stats()
        // document.body.appendChild(stats.value.dom);
        // stats.value.dom.classList.add('custom-stats-panel');
        if(isReady){
           
            startAnimation()
            
            window.addEventListener('resize', handleResize)
            if (renderer.value?.domElement) {
                useEventListener(renderer.value.domElement, 'mousemove', raycast)
                useEventListener(renderer.value.domElement, 'pointerdown', raycast)
                useEventListener(renderer.value.domElement, 'pointerup', raycast)
                useEventListener(renderer.value.domElement, 'pointermove', raycast)
            }
            if(animation.value && renderer.value){
            animation.value.appendChild(renderer.value.domElement );
            }
           
        }
        

        const didHDRLoad = await loadSceneHDRI()
        if(didHDRLoad){
            const didMeshLoad = await loadMesh()
            if(didMeshLoad){
               
                hoverFlags.value = new Array(links.value.length).fill(false)

                //FIRST LOAD
                if(tarotStore.isFirstLoad){
                console.log('mesh successfully loaded')
                console.log(tarotCardRef.value, tarotStore.mixer)
                if(tarotCardRef.value && tarotStore.mixer)
                    setupAnimations(tarotCardRef.value, tarotStore.mixer)
                    playAnim()
                    tarotStore.isFirstLoad = false
                }
                //CACHED LOAD (RETURN TO HOME ROUTE FROM OTHER ROUTES)
                else{
                    console.log('mesh already previously loaded')
                    animationComplete.value = true //animation completed 
                    resetCamera() //reset camera
                    revealMeshes() //reveal meshes and add raycast proxies
                   
                }
            }
        }
       
        // renderer.value?.setAnimationLoop(animate);    
    }

})

onBeforeUnmount(()=>{
    stopAnimation()
})




onBeforeMount(()=>{
    window.removeEventListener('resize', handleResize)
    // stop Three.js loop
    if(renderer.value){
    renderer.value.setAnimationLoop(null)

    // dispose everything
    controls.value?.dispose()
    renderer?.value.dispose()
    renderer?.value.domElement?.remove()
    
}
})


</script>

<template>
<div>
    Welcome!
    <div>
        spin count: {{spinCount }}
    </div>
    <div ref="animation">

    </div>
    <div class="mt-10 bg-red-500">
        <NuxtLink to="/shop">Shop</NuxtLink>
    </div>
    <div class='mt-10 bg-green-500 p-8 '>
        <div ref="apibutton" class="p-8 m-4 bg-slate-400 rounded-md w-fit hover:outline hover:outline-red-500 active:bg-cyan-500" @click="ApiCall($event)">
            Test Backend
        </div>
    </div>
    <div>
        <div class="bg-purple-500 w-full h-full absolute">
            test
        </div>
    </div>
  
</div>


</template>