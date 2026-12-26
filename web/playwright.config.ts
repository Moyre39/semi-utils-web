import {defineConfig} from '@playwright/test'
export default defineConfig({testDir:'./tests',testMatch:'**/*.spec.ts',workers:1,use:{baseURL:'http://127.0.0.1:4174'},projects:[
{name:'chrome',use:{browserName:'chromium',channel:'chrome'}},{name:'firefox',use:{browserName:'firefox'}},{name:'webkit',use:{browserName:'webkit'}}]})
