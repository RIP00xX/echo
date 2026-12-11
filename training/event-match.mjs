// Browser and Node math may differ at the last floating-point digits.
// Only spatial coordinates tolerate rounding; combat semantics remain exact.
export function eventsMatch(actual,expected){
 if(!Array.isArray(actual)||!Array.isArray(expected)||actual.length!==expected.length)return false;
 return actual.every((a,i)=>{const b=expected[i];if(!b||Object.keys(a).length!==Object.keys(b).length)return false;
  return Object.keys(a).every(k=>Object.hasOwn(b,k)&&(['x','y','z'].includes(k)&&typeof a[k]==='number'&&typeof b[k]==='number'?Number.isFinite(a[k])&&Number.isFinite(b[k])&&Math.abs(a[k]-b[k])<=1e-8:a[k]===b[k]));
 });
}
