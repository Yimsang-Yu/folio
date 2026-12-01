const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {createDocumentSaver}=require('../electron/document-save.cjs');
test('direct saves, Save as, cancellation, conflicts and invalid bytes',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'folio-save-'));
 try {
 const file=path.join(dir,'original.pdf'), copy=path.join(dir,'copy.pdf');
 const original=Buffer.from('%PDF-1.7\noriginal'), edited=Buffer.from('%PDF-1.7\nedited');
 await fs.writeFile(file,original);
 let calls=0, choice={canceled:false,filePath:copy};
 const saver=createDocumentSaver({showSaveDialog:async()=>{calls++;return choice;}},()=>null);
 const token=await saver.remember(file,original);
 await saver.save({token,name:'original.pdf',data:edited,saveAs:false});
 assert.equal(calls,0);assert.deepEqual(await fs.readFile(file),edited);
 await saver.save({token,name:'original.pdf',data:original,saveAs:false});
 assert.equal(calls,0);
 const result=await saver.save({token,name:'original.pdf',data:edited,saveAs:true});
 assert.equal(calls,1);assert.deepEqual(await fs.readFile(file),original);
 await saver.save({token:result.token,data:original});assert.equal(calls,1);
 choice={canceled:true};assert.equal(await saver.save({data:edited,saveAs:true}),null);
 await fs.writeFile(file,'external');
 await assert.rejects(saver.save({token,data:edited}),/changed outside/);
 assert.equal(await fs.readFile(file,'utf8'),'external');
 await assert.rejects(saver.save({token,data:Buffer.from('bad')}),/Invalid PDF/);
 assert.deepEqual((await fs.readdir(dir)).sort(),['copy.pdf','original.pdf']);
 } finally { await fs.rm(dir,{recursive:true,force:true}); }
});

test('destinations persist across restarts and reopening reads current disk bytes', async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'folio-reopen-'));
 try {
 const file=path.join(dir,'source.pdf'), registry=()=>path.join(dir,'targets.json');
 const initial=Buffer.from('%PDF-1.7\ninitial'), edited=Buffer.from('%PDF-1.7\nedited');
 await fs.writeFile(file,initial);
 const dialog={showSaveDialog:async()=>{throw new Error('Unexpected dialog');}};
 const first=createDocumentSaver(dialog,()=>null,registry);
 const token=await first.remember(file,initial);
 await first.save({token,data:edited});
 const restarted=createDocumentSaver(dialog,()=>null,registry);
 const reopened=await restarted.reopen(token);
 assert.deepEqual(reopened.data,edited);
 await restarted.save({token:reopened.token,data:initial});
 const changed=Buffer.from('%PDF-1.7\nchanged outside');await fs.writeFile(file,changed);
 const again=await restarted.reopen(token);assert.deepEqual(again.data,changed);
 await restarted.save({token:again.token,data:edited});
 await assert.rejects(restarted.save({token:reopened.token,data:initial}),/changed outside/);
 await fs.unlink(file);await assert.rejects(restarted.reopen(token));
 } finally {await fs.rm(dir,{recursive:true,force:true});}
});
