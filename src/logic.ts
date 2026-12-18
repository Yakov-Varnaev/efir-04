// Each comparison counts exact positions first. All symbols are distinct.
export const rows = [
  ["2436",0,3], ["2516",0,3], ["4263",1,2], ["5134",0,2], ["6213",0,3]
] as const;

export function matches(digits:string){
  if(!/^[1-6]{4}$/.test(digits)||new Set(digits).size!==4)return false;
  return rows.every(([guess,exact,elsewhere])=>{
    const hits=[...guess].filter((n,i)=>digits[i]===n).length;
    const included=[...guess].filter(n=>digits.includes(n)).length;
    return hits===exact && included-hits===elsewhere;
  });
}

export function unlock(notes:string,melody:string,word:string){
  const indices=[...word].sort().map(c=>melody.indexOf(notes[word.indexOf(c)])+1);
  return matches(indices.join(""));
}
