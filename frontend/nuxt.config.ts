// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  modules: [
    '@nuxt/eslint',
    '@nuxt/fonts',
    '@nuxt/icon',
    '@nuxt/image',
    '@nuxt/scripts',
    '@nuxtjs/tailwindcss',
    '@vueuse/nuxt',
    '@pinia/nuxt',
  ],
  css: [
    '@/assets/css/main.css'
  ],
  pinia:{
    storesDirs: ['./stores/**'], // Optional: Auto-import stores from subdirectories
  },
  image: {
    provider: 'ipx', //FOR NUXTIMG use, change to awsAmplify if ever deployed to AWS Amplify or just know this must change based on certain deployments
  },
  runtimeConfig: {
    // private: {
    //   recaptcha:{
    //     // process requires @types/node and compiler options added to tsconfig.json
    //     secretKey: process.env.RECAPTCHA_SECRET_KEY, // Server-side only
    //   }
    // },
    public: {
      docker_api: {
        dockerpath: process.env.NUXT_PUBLIC_DOCKER_PATH ?? '', // Client & Server side
        version: 3, // using version 3, can use version 2 as well
      },
      local_api:{
        localpath: process.env.NUXT_PUBLIC_LOCAL_PATH ?? '',
        version:3
      }

    },
  },
})
