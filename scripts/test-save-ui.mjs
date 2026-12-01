import {_electron as electron} from 'playwright-core';
import {mkdtempSync,existsSync,statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {electronPath} from './electron-path.mjs';
import {readerPage} from './reader-page.mjs';
const dir=mkdtempSync(path.join(tmpdir(),'folio-save-ui-'));
const env={...process.env,FOLIO_TEST_USER_DATA:dir,FOLIO_TEST_HIDDEN:'1'};delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({executablePath:electronPath(env),args:[path.resolve('.')],env});
try {
 const page=readerPage(await app.firstWindow());
 await app.evaluate(({dialog},dir)=>{globalThis.saveDialogs=0;dialog.showSaveDialog=async()=>({canceled:false,filePath:dir+'/saved'+(++globalThis.saveDialogs)+'.pdf'});},dir);
 await page.getByRole('button',{name:/Try a sample/}).click();
 await page.locator('.textLayer span:not(.markedContent)').first().waitFor();
 await page.keyboard.press('ControlOrMeta+s');
 for(let i=0;i<100&&!existsSync(path.join(dir,'saved1.pdf'));i++)await new Promise(r=>setTimeout(r,100));
 assert.ok(existsSync(path.join(dir,'saved1.pdf')));
 const before=statSync(path.join(dir,'saved1.pdf')).mtimeMs;
 await page.keyboard.press('ControlOrMeta+s');
 for(let i=0;i<100&&statSync(path.join(dir,'saved1.pdf')).mtimeMs===before;i++)await new Promise(r=>setTimeout(r,100));
 assert.ok(statSync(path.join(dir,'saved1.pdf')).mtimeMs>before);
 assert.equal(await app.evaluate(()=>globalThis.saveDialogs),1);
 await page.keyboard.press('ControlOrMeta+Shift+s');
 for(let i=0;i<100&&!existsSync(path.join(dir,'saved2.pdf'));i++)await new Promise(r=>setTimeout(r,100));
 assert.ok(existsSync(path.join(dir,'saved2.pdf')));
 console.log('PASS: first destination, direct repeat save, and Save as keyboard flow');
}finally{await app.close();}
