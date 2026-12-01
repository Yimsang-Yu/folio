export async function captureSave(app, file, key) {
  await app.evaluate(async ({session,dialog}, {file,key}) => {
    const fs = process.getBuiltinModule('fs');
    const before = fs.existsSync(file) ? fs.statSync(file).mtimeMs : null;
    dialog.showSaveDialog = async () => ({canceled:false,filePath:file});
    globalThis[key] = new Promise(resolve => {
      const timeout = setTimeout(()=>{clearInterval(poll);resolve('timeout');},60000);
      const done = state => {clearTimeout(timeout);clearInterval(poll);resolve(state);};
      const poll = setInterval(()=>{if(fs.existsSync(file) && fs.statSync(file).mtimeMs!==before)done('completed');},50);
      session.defaultSession.once('will-download',(_,item)=>{item.setSavePath(file);item.once('done',(_,state)=>done(state));});
    });
  },{file,key});
}
