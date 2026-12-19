(function () {
  window.MGStudio = window.MGStudio || {};
/**
 * MG Buildcon 3D Studio — Client-Side Storage (localStorage + IndexedDB + File API)
 * Zero backend. All data remains locally on the user's device.
 */
const PREFS_KEY = 'mg_studio_prefs_v1';
const DB_NAME = 'mgbuildcon_studio_db';
const DB_VERSION = 1;
const STORE_PROJECTS = 'projects';

function loadPreferences() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    return raw ? JSON.parse(raw) : { snapGrid: true, showDimensions: true, packageTier: 'standard', dayMode: true };
  } catch {
    return { snapGrid: true, showDimensions: true, packageTier: 'standard', dayMode: true };
  }
}

function savePreferences(prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch (_) {}
}

function openDB() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        db.createObjectStore(STORE_PROJECTS, { keyPath: 'projectId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveProjectToDB(project) {
  const payload = {
    ...JSON.parse(JSON.stringify(project)),
    updatedAt: new Date().toISOString()
  };
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readwrite');
      tx.objectStore(STORE_PROJECTS).put(payload);
      tx.oncomplete = () => resolve(payload);
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    localStorage.setItem(`mg_proj_${payload.projectId}`, JSON.stringify(payload));
    return payload;
  }
}

async function loadProjectFromDB(projectId) {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readonly');
      const req = tx.objectStore(STORE_PROJECTS).get(projectId);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    const raw = localStorage.getItem(`mg_proj_${projectId}`);
    return raw ? JSON.parse(raw) : null;
  }
}

async function listProjectsFromDB() {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readonly');
      const req = tx.objectStore(STORE_PROJECTS).getAll();
      req.onsuccess = () => {
        const list = (req.result || []).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

async function deleteProjectFromDB(projectId) {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readwrite');
      tx.objectStore(STORE_PROJECTS).delete(projectId);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    localStorage.removeItem(`mg_proj_${projectId}`);
    return true;
  }
}

function exportProjectJsonBlob(project) {
  const json = JSON.stringify(project, null, 2);
  return new Blob([json], { type: 'application/json' });
}

function readProjectJsonFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (!parsed || !parsed.plot || !Array.isArray(parsed.floors)) {
          reject(new Error('Invalid MG Buildcon project JSON structure.'));
          return;
        }
        resolve(parsed);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

  window.MGStudio.loadPreferences = loadPreferences;
  window.MGStudio.savePreferences = savePreferences;
  window.MGStudio.saveProjectToDB = saveProjectToDB;
  window.MGStudio.loadProjectFromDB = loadProjectFromDB;
  window.MGStudio.listProjectsFromDB = listProjectsFromDB;
  window.MGStudio.deleteProjectFromDB = deleteProjectFromDB;
  window.MGStudio.exportProjectJsonBlob = exportProjectJsonBlob;
  window.MGStudio.readProjectJsonFile = readProjectJsonFile;
})();
