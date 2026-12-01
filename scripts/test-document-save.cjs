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
