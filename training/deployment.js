import {encode,decode} from './adapter.mjs';
import {relativeFeatures,decodeRelative} from './relative.mjs';
export class DeployedPolicy {
 constructor(url,transform=null){this.transform=transform;this.worker=new Worker(new URL('./policy-worker.js',import.meta.url),{type:'module'});this.reset();this.ready=new Promise((resolve,reject)=>{this.worker.onerror=()=>{this.failed='Policy worker failed';reject(Error(this.failed));};this.worker.onmessage=({data})=>{if(data.error){this.failed=data.error;reject(Error(data.error));}else if(data.ready){this.schema=data.schema;resolve();}else if(data.id===this.id&&this.requestObservation){const selected=this.schema==='combat-relative-v2'?decodeRelative(data.action,this.requestObservation):decode(data.action);this.pending=this.transform?this.transform(selected,this.requestObservation):selected;}};});this.worker.postMessage({load:url});}
 reset(){this.id=(this.id??0)+1;this.ticks=0;this.current={};this.pending=null;this.requestObservation=null;}
 act(o,dt){if(this.failed)throw Error(this.failed);if(!this.schema)return {};if(this.ticks===0){this.current=this.pending??{};this.pending=null;this.requestObservation=o;this.worker.postMessage({id:++this.id,observation:this.schema==='combat-relative-v2'?relativeFeatures(o,this.current).values:encode(o)});}this.ticks=(this.ticks+1)%6;return this.current;}
 close(){this.worker.terminate();}
}
