import {predict} from './actor.js';
let model;
self.onmessage=async({data})=>{try{if(data.load){const response=await fetch(data.load);if(!response.ok)throw Error('Checkpoint unavailable');model=await response.json();if(!['combat-v1','combat-relative-v2'].includes(model.schema))throw Error('Incompatible checkpoint');self.postMessage({ready:true,schema:model.schema});}else if(model)self.postMessage({id:data.id,action:predict(model,data.observation)});}catch(e){self.postMessage({error:e.message});}};
