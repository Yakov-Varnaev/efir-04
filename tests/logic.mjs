// Run with node --experimental-strip-types --test tests/logic.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {matches,rows} from '../src/logic.ts';

function permutations(prefix,remaining){
  if(prefix.length===4)return [prefix];
  return [...remaining].flatMap(n=>permutations(prefix+n,remaining.replace(n,'')));
}
const candidates=permutations('','123456');
test('exactly one combination satisfies the lock',()=>{
  assert.equal(candidates.length,360);
  assert.equal(candidates.filter(matches).length,1);
  for(const s of ['','123','1111','6789','12345'])assert.equal(matches(s),false);
});
test('each of the five attempts eliminates a possible combination',()=>{
  for(const omit of rows){
    const possible=candidates.filter(digits=>rows.every(row=>{
      if(row===omit)return true;
      const [guess,exact,other]=row;
      const locations=[...guess].map(c=>digits.indexOf(c));
      return locations.filter((n,i)=>n===i).length===exact &&
        locations.filter((n,i)=>n>=0&&n!==i).length===other;
    }));
    assert.ok(possible.length>1);
  }
});
