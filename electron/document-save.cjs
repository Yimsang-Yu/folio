const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
function createDocumentSaver(dialog, window) {
  const targets = new Map();
  const active = new Set();
  async function remember(file, bytes) {
    const token = crypto.randomUUID();
    targets.set(token, { file: await fs.realpath(file), digest: hash(bytes) });
    return token;
  }
  async function save({ token, name, data, saveAs }) {
    if (!(data instanceof Uint8Array) || data.length > 512 * 1024 * 1024 || Buffer.from(data).subarray(0,5).toString() !== '%PDF-') throw new Error('Invalid PDF');
    let target = targets.get(token);
    let file = !saveAs && target?.file;
    if (!file) {
      const choice = await dialog.showSaveDialog(window(), { defaultPath: path.basename(name || 'document.pdf'), filters:[{name:'PDF',extensions:['pdf']}] });
      if (choice.canceled || !choice.filePath) return null;
      file = choice.filePath;
      target = null;
    }
    if (active.has(file)) throw new Error('This file is already being saved. Try again.');
    active.add(file);
    const temporary = path.join(path.dirname(file), '.' + path.basename(file) + '.' + crypto.randomUUID() + '.tmp');
    try {
      if (target && hash(await fs.readFile(file)) !== target.digest) throw new Error('The file changed outside Folio. Use Save as to keep your edits in a separate file.');
      let mode = 0o600;
      try { mode = (await fs.stat(file)).mode; await fs.access(file, 2); } catch(error) { if(error.code !== 'ENOENT') throw error; }
      const handle = await fs.open(temporary, 'wx', mode);
      try { await handle.writeFile(data); await handle.sync(); } finally { await handle.close(); }
      await fs.rename(temporary, file);
      const next = target ? token : await remember(file, data);
      targets.get(next).digest = hash(data);
      return { token:next, name:path.basename(file) };
    } finally { active.delete(file); await fs.unlink(temporary).catch(()=>{}); }
  }
  return {remember,save};
}
module.exports = {createDocumentSaver};
