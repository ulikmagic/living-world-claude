import { createApp } from 'vue'
import App from './App.vue'
import { worldClient } from '../shared/worldClient'

worldClient.connect()
createApp(App).mount('#app')
