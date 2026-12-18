import test from "node:test";
import assert from "node:assert/strict";
import { compactCode, readCompact, validateCompact } from "../src/compact.ts";

const seed=crypto.getRandomValues(new Uint8Array(32));
const alphabet="23456789abcdefghjkmnpqrstuvwxyz";

test("compact gifts round-trip all voucher digits and preserve leading zeros",async()=>{
  for(const plain of ["000000000000","ZZZZZZZZZZZZ","0123456789AB","CDEFGHIJKLMN","OPQRSTUVWXYZ"]){
    const packed=await compactCode(plain,seed);
    assert.match(packed,/^[23456789abcdefghjkmnpqrstuvwxyz]{15}$/);
    assert.equal(await compactCode(plain,seed),packed);
    assert.equal(await readCompact(packed,seed),plain.match(/.{4}/g).join("-"));
  }
});

test("reject every single-character typo and every nontrivial swap",async()=>{
  const packed=await compactCode("TESTGIFT1234",seed);
  for(let i=0;i<packed.length;i++){
    for(const c of alphabet){
      if(packed[i]!==c)assert.throws(()=>validateCompact(packed.slice(0,i)+c+packed.slice(i+1)));
    }
    for(let j=i+1;j<packed.length;j++){
      if(packed[i]===packed[j])continue;
      const swapped=[...packed];
      [swapped[i],swapped[j]]=[swapped[j],swapped[i]];
      assert.throws(()=>validateCompact(swapped.join("")));
    }
  }
  assert.throws(()=>validateCompact(packed.slice(1)));
  assert.throws(()=>validateCompact("o"+packed.slice(1)));
  await assert.rejects(compactCode("SHORT",seed));
});
