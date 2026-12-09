// Local storage for drafts (localStorage) and photos (IndexedDB). Nothing leaves the phone
// unless the builder saves or shares a file.

const Store = (() => {
  const INDEX = 'pb.drafts';
  const key = id => 'pb.draft.' + id;

  const list = () => JSON.parse(localStorage.getItem(INDEX) || '[]');
  const saveIndex = l => localStorage.setItem(INDEX, JSON.stringify(l));

  function create() {
    const id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const s = { id, created: new Date().toISOString(), updated: new Date().toISOString(), step: 0 };
    save(s);
    return s;
  }
  function load(id) { return JSON.parse(localStorage.getItem(key(id)) || 'null'); }
  function save(s) {
    s.updated = new Date().toISOString();
    localStorage.setItem(key(s.id), JSON.stringify(s));
    const l = list().filter(x => x.id !== s.id);
    l.unshift({ id: s.id, name: s.name || '', business: s.businessName || '', updated: s.updated });
    saveIndex(l);
  }
  async function remove(id) {
    localStorage.removeItem(key(id));
    saveIndex(list().filter(x => x.id !== id));
    const photos = await Photos.all(id);
    await Promise.all(Object.keys(photos).map(f => Photos.del(id, f)));
  }
  return { list, create, load, save, remove };
})();

const Photos = (() => {
  let dbp;
  function db() {
    if (!dbp) dbp = new Promise((res, rej) => {
      const r = indexedDB.open('pitch-builder', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('photos');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return dbp;
  }
  async function tx(mode, fn) {
    const d = await db();
    return new Promise((res, rej) => {
      const t = d.transaction('photos', mode);
      const req = fn(t.objectStore('photos'));
      t.oncomplete = () => res(req && req.result);
      t.onerror = () => rej(t.error);
    });
  }
  const put = (id, field, dataUrl) => tx('readwrite', st => st.put(dataUrl, id + ':' + field));
  const get = (id, field) => tx('readonly', st => st.get(id + ':' + field));
  const del = (id, field) => tx('readwrite', st => st.delete(id + ':' + field));
  async function all(id) {
    const d = await db();
    return new Promise((res, rej) => {
      const out = {};
      const t = d.transaction('photos', 'readonly');
      const req = t.objectStore('photos').openCursor();
      req.onsuccess = () => {
        const c = req.result;
        if (!c) return;
        const k = String(c.key);
        if (k.startsWith(id + ':')) out[k.slice(id.length + 1)] = c.value;
        c.continue();
      };
      t.oncomplete = () => res(out);
      t.onerror = () => rej(t.error);
    });
  }
  // Shrink a photo to about 1000 px wide JPEG (roughly 100 to 200 KB) and drop location data.
  function compress(file) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => {
        const max = 1000;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(img.src);
        res(c.toDataURL('image/jpeg', 0.7));
      };
      img.onerror = rej;
      img.src = URL.createObjectURL(file);
    });
  }
  return { put, get, del, all, compress };
})();
