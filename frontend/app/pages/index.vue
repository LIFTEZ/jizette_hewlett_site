<script setup lang="ts">
import {ref} from 'vue'
import { useRuntimeConfig } from '#app'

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


</script>

<template>
<div>
    Welcome!
    <div class="mt-10 bg-red-500">
        <NuxtLink to="/about">About</NuxtLink>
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