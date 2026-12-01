// Node 20+. Fetch public ASCA sources locally, then make one explicitly approved edit.
import {readFile, mkdir, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join, resolve} from 'node:path';
import {tmpdir} from 'node:os';
const manifest=JSON.parse(await readFile(new URL('./manifest.json',import.meta.url),'utf8'));
const [action,id,view,flag]=process.argv.slice(2);
const horse=manifest.horses.find(h=>h.id===id);
if (!horse || !['ingest','generate','plan'].includes(action)) throw Error('Usage: node equine-identity/pipeline.mjs plan|ingest|generate HORSE [VIEW] [--allow-generation]');
const output=resolve(process.env.EQUINE_ASSET_DIR || join(tmpdir(),'jds-equine-assets'),id);
const digest=b=>createHash('sha256').update(b).digest('hex');
const imageType=b=>b[0]===255&&b[1]===216&&b[2]===255?'image/jpeg':b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))?'image/png':b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP'?'image/webp':null;
if (action==='plan') {console.log(JSON.stringify({horse,views:manifest.views,output,network:false},null,2));process.exit(0);}
await mkdir(output,{recursive:true});
if(action==='ingest'){
 const url=new URL(horse.sourceImage);
 if(url.origin!=='https://asca-pwa.vercel.app'||!url.pathname.startsWith('/api/media/asset/'))throw Error('Unexpected source');
 const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(30000)});
 if(!r.ok)throw Error('Source HTTP '+r.status);
 const bytes=Buffer.from(await r.arrayBuffer());
 const mime=imageType(bytes);
 if(!mime||bytes.length>20*1024*1024)throw Error('Unsupported or oversized source');
 if(horse.sourceSha256&&digest(bytes)!==horse.sourceSha256)throw Error('Source photo changed; re-review required');
 await writeFile(join(output,'original.bin'),bytes,{flag:'wx'});
 await writeFile(join(output,'source.json'),JSON.stringify({source:horse.sourceImage,sha256:digest(bytes),mime,bytes:bytes.length,downloadedAt:new Date().toISOString()},null,2),{flag:'wx'});
 console.log('Source saved; visual identity and rights still require review.');
} else {
 if(!manifest.views.includes(view)||flag!=='--allow-generation'||horse.rightsApproved!==true||!horse.visualIdentity||horse.reviewStatus!=='source-verified'||!horse.sourceSha256)throw Error('Generation blocked: explicit approval, verified identity, source hash and valid view required');
 if(horse.referenceCoverage?.startsWith('head-only')&&view!=='face')throw Error('Full-body views blocked: obtain additional original photos');
 const key=process.env.POLLINATIONS_KEY || process.env.POLLINATIONS_API_KEY;
 const model=process.env.POLLINATIONS_IMAGE_MODEL;
 if(!key?.startsWith('sk_')||!model)throw Error('Configure scoped Pollinations key and current reference-capable model');
 const bytes=await readFile(join(output,'original.bin'));
 if(digest(bytes)!==horse.sourceSha256||!imageType(bytes))throw Error('Reference integrity failed');
 const prompt='Create a photorealistic equine reference study of the exact horse in the supplied reference. Requested angle/detail: '+view+'. Preserve observed identity: '+JSON.stringify(horse.visualIdentity)+'. Neutral background, diffuse lighting, anatomically correct. No people, tack, labels, or added markings. Unseen features are hypothetical, not factual. Do not stylize.';
 const requestId=digest(Buffer.from(JSON.stringify({model,prompt,source:horse.sourceSha256,size:'1024x1024'})));
 const receipt=join(output,requestId+'.request.json');
 await writeFile(receipt,JSON.stringify({model,prompt,view,sourceSha256:horse.sourceSha256,status:'submitted-or-uncertain',submittedAt:new Date().toISOString()},null,2),{flag:'wx'});
 const f=new FormData();
 const mime=imageType(bytes);
 f.append('image',new Blob([bytes],{type:mime}),'reference.'+({'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[mime]));
 f.append('model',model);f.append('prompt',prompt);f.append('size','1024x1024');
 const r=await fetch('https://gen.pollinations.ai/v1/images/edits',{method:'POST',headers:{Authorization:'Bearer '+key},body:f,redirect:'error',signal:AbortSignal.timeout(180000)});
 if(!r.ok)throw Error('Pollinations HTTP '+r.status+'; reconcile request before retry');
 const result=Buffer.from(await r.arrayBuffer());
 await writeFile(join(output,requestId+'.response'),result,{flag:'wx'});
 await writeFile(join(output,requestId+'.review.json'),JSON.stringify({status:'pending-manual-review',view,requestId,responseMime:r.headers.get('content-type'),responseSha256:digest(result)},null,2),{flag:'wx'});
 console.log('Response retained locally; not approved or published. Inspect response format and compare against originals.');
}
