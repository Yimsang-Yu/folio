import {_electron as electron} from 'playwright-core';
import {mkdtempSync,writeFileSync,readFileSync,statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {PDFDocument,StandardFonts} from 'pdf-lib';
import {electronPath} from './electron-path.mjs';
import {readerPage} from './reader-page.mjs';
const dir=mkdtempSync(path.join(tmpdir(),'folio-reopen-ui-'));
const file=path.join(dir,'Local source.pdf');
const pdf=await PDFDocument.create();pdf.addPage().drawText('Local save regression',{font:await pdf.embedFont(StandardFonts.Helvetica)});writeFileSync(file,await pdf.save());
const env={...process.env,FOLIO_TEST_USER_DATA:dir,FOLIO_TEST_HIDDEN:'1'};delete env.ELECTRON_RUN_AS_NODE;
let app;
try {
 for (const mode of ['legacy','restart','finder','picker']) {
 app=await electron.launch({executablePath:electronPath(env),args:[path.resolve('.'),...(mode==='finder'?[file]:[])],env});
 const page=readerPage(await app.firstWindow());
 await app.evaluate(({dialog})=>{globalThis.saveDialogs=0;dialog.showSaveDialog=async()=>{globalThis.saveDialogs++;return {canceled:true};};});
 if(mode==='legacy') {
  await app.evaluate(({BrowserWindow},bytes)=>BrowserWindow.getAllWindows()[0].webContents.send('folio:open-file',{name:'Local source.pdf',data:Buffer.from(bytes)}),Array.from(readFileSync(file)));
  await page.locator('.textLayer span:not(.markedContent)').first().waitFor();
 }
 if(mode==='picker') await page.locator('.textLayer span:not(.markedContent)').first().waitFor();
 if(mode==='picker' || mode==='legacy'){
  const chooser=page.waitForEvent('filechooser');
  await page.keyboard.press('ControlOrMeta+o');
  await (await chooser).setFiles(file);
 }
 await page.locator('.textLayer span:not(.markedContent)').first().waitFor();
 const before=statSync(file).mtimeMs;
 await page.keyboard.press('ControlOrMeta+s');
 for(let i=0;i<80&&statSync(file).mtimeMs===before;i++)await new Promise(r=>setTimeout(r,100));
 assert.equal(await app.evaluate(()=>globalThis.saveDialogs),0,mode+' unexpectedly prompted Save as');
 assert.ok(statSync(file).mtimeMs>before,mode+' did not save original');
 await app.close();app=null;
 console.log('PASS: '+mode+' opens and saves the original PDF without a dialog');
 }
}finally{await app?.close();}
