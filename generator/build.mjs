import {build} from "esbuild";
import {readFile} from "node:fs/promises";
import {readFileSync} from "node:fs";

// This private file must never be written into docs or committed.
const seed=readFileSync(0,"utf8").trim();
if(!/^[a-f0-9]{64}$/.test(seed))throw Error("Expected the private creator seed on stdin");
const template=await readFile("generator/form.html","utf8");
const result=await build({entryPoints:["generator/main.ts"],bundle:true,minify:true,format:"iife",write:false,legalComments:"inline"});
const license=await readFile("node_modules/@noble/ciphers/LICENSE","utf8");
const js="/*! @noble/ciphers\n"+license+"*/\n"+result.outputFiles[0].text;
if(js.split("__PRIVATE_SEED__").length!==2)throw Error("Invalid key placeholder");
process.stdout.write(template.replace("__INLINE_SCRIPT__",()=>js.replace("__PRIVATE_SEED__",seed)));
