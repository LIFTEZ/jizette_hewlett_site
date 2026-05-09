// composables/useTarotModel.ts

import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import * as THREE from 'three'
import { markRaw } from 'vue'


export const useTarotModel = defineStore('tarotModel', () => {
    const tarotCard = ref<THREE.Object3D | null>(null)
    const mixer = ref<THREE.AnimationMixer | null>(null)
    const animations = ref<THREE.AnimationClip[] | null>(null)
    const isFirstLoad = ref(true)

    const loadModel = async () => {
        if (tarotCard.value) return tarotCard.value
        
        const loader = new GLTFLoader()
        // Load once
        const gltf = await loader.loadAsync('/models/tarot9v7.glb')
        tarotCard.value = markRaw(gltf.scene)
        mixer.value = markRaw(new THREE.AnimationMixer(tarotCard.value))
        animations.value = markRaw(gltf.animations)

        return tarotCard.value

    }

    return { tarotCard, mixer, animations, isFirstLoad, loadModel }
})