// Use the visible camera direction, never the opponent's position, for movement.
export function movementFromCamera(forward,right,cameraX,cameraZ){
 const length=Math.hypot(cameraX,cameraZ)||1;
 const x=cameraX/length,z=cameraZ/length;
 let moveX=x*forward-z*right,moveZ=z*forward+x*right;
 const magnitude=Math.hypot(moveX,moveZ);
 if(magnitude>1){moveX/=magnitude;moveZ/=magnitude;}
 return {moveX,moveZ};
}
