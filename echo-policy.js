import {LevelPolicy} from './campaign.js';
// Explicit fallback retains the same decision frequency and reaction delay.
export class EchoFallback{
 constructor(adapter){this.adapter=adapter;this.reset();}
 reset(){this.base=new LevelPolicy(5);this.ticks=0;this.current={};this.pending={};this.adapter.reset();}
 act(o){if(this.ticks===0){this.current=this.pending;this.pending=this.adapter.adapt(this.base.act(o,.1),o);}this.ticks=(this.ticks+1)%6;return this.current;}
 close(){}
}
