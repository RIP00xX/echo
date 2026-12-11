import test from 'node:test';
import assert from 'node:assert/strict';
import {movementFromCamera} from '../controls.js';
test('W and D follow screen forward and right at each camera heading',()=>{
 for(const angle of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
  const x=Math.sin(angle),z=Math.cos(angle);
  const forward=movementFromCamera(1,0,x,z),right=movementFromCamera(0,1,x,z);
  assert.ok(Math.abs(forward.moveX-x)<1e-10);
  assert.ok(Math.abs(forward.moveZ-z)<1e-10);
  assert.ok(Math.abs(right.moveX+z)<1e-10);
  assert.ok(Math.abs(right.moveZ-x)<1e-10);
 }
});
test('diagonal input has the same speed as straight input',()=>{
 const m=movementFromCamera(1,1,.4,-.8);
 assert.ok(Math.abs(Math.hypot(m.moveX,m.moveZ)-1)<1e-10);
});
test('camera pitch cannot reduce walking speed',()=>{
 assert.deepEqual(movementFromCamera(1,0,0,-.2),{moveX:0,moveZ:-1});
});
