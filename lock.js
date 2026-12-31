// Opens the scrambled app. The key is kept on this device in a form that cannot be read back out.
const db = () => new Promise((ok, no) => { const r = indexedDB.open('truestring-lock', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const kv = async (mode, fn) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('k', mode), q = fn(t.objectStore('k')); t.oncomplete = () => ok(q.result); t.onerror = () => no(t.error); }); };
const form = document.getElementById('f'), msg = document.getElementById('m');
const derive = async (pass, salt, iterations) => crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, await crypto.subtle.importKey('raw', new TextEncoder().encode(pass.trim()), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
async function open(key, box) {
  const files = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: box.subarray(20, 32) }, key, box.subarray(32))));
  const url = (t, type) => URL.createObjectURL(new Blob([t], { type })), js = 'text/javascript';
  const engine = url(files['engine.js'], js), store = url(files['store.js'], js);
  const audio = url(files['audio.js'].replace("'./engine.js'", `'${engine}'`).replace("'worklet.js'", `'${url(files['worklet.js'], js)}'`), js);
  const app = url(files['app.js'].replace("'./engine.js'", `'${engine}'`).replace("'./audio.js'", `'${audio}'`).replace("'./store.js'", `'${store}'`), js);
  document.getElementById('lockcss').remove(); const st = document.createElement('style'); st.textContent = files['style.css']; document.head.append(st);
  document.body.innerHTML = files.body; await import(app);
}
(async () => {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  let box; try { const r = await fetch('app.bin'); if (!r.ok) throw 0; box = new Uint8Array(await r.arrayBuffer()); } catch { form.hidden = false; msg.textContent = 'The app could not load. Connect to the internet and open it again.'; return; }
  const iterations = new DataView(box.buffer).getUint32(0), salt = box.slice(4, 20);
  const saved = await kv('readonly', o => o.get('key')).catch(() => null); if (saved) try { return await open(saved, box); } catch (e) { if (e.name !== 'OperationError') throw e; }
  form.hidden = false;
  form.onsubmit = async e => {
    e.preventDefault(); const b = form.querySelector('button'); b.disabled = true; msg.textContent = 'Checking…'; const key = await derive(document.getElementById('p').value, salt, iterations);
    try { await crypto.subtle.decrypt({ name: 'AES-GCM', iv: box.subarray(20, 32) }, key, box.subarray(32)); } catch { msg.textContent = 'That passcode is not right.'; b.disabled = false; return; }
    await kv('readwrite', o => o.put(key, 'key')).catch(() => {}); await open(key, box);
  };
})();
