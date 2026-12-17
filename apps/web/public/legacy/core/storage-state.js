    // Safe localStorage helpers
    function loadFromStorage(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
      } catch (err) {
        return fallback;
      }
    }

    function saveToStorage(key, value) {
      try {
        if ((key === STORAGE_KEYS.JOBS || key === STORAGE_KEYS.RESUMES) && Array.isArray(value)) {
          // generated sample rows are rebuilt on every load, so only real data is stored
          value = value.filter(x => !x.gen).map(x => { if (x.gen_photo) { const c = { ...x }; delete c.photo; delete c.gen_photo; return c; } return x; });
        }
        localStorage.setItem(key, JSON.stringify(value));
      } catch (err) {
        // Ignore storage quota errors
      }
    }

    // Sessions now come from the API refresh cookie, never localStorage.
    // Drop any session left by the old local-only build (it also held passwords).
    try { localStorage.removeItem(STORAGE_KEYS.SESSION); } catch (err) { /* ignore private mode */ }

    // Application State
    let users = loadFromStorage(STORAGE_KEYS.USERS, defaultUsers);
    let currentUser = null;
    let jobsData = loadFromStorage(STORAGE_KEYS.JOBS, defaultJobs);
    let myApplications = loadFromStorage(STORAGE_KEYS.APPS, defaultApps);
    let atsCandidates = loadFromStorage(STORAGE_KEYS.ATS, defaultAts);
    let savedJobIds = [];   // filled per account after login
    let resumes = loadFromStorage(STORAGE_KEYS.RESUMES, defaultResumes);
    let selections = loadFromStorage(STORAGE_KEYS.SELECTIONS, []);
    let bookmarks = loadFromStorage(STORAGE_KEYS.BOOKMARKS, []);   // [{ employerId, resumeId }]
    let bookmarkOnly = false;
    let editingResumeId = null;
    let chat = loadFromStorage(STORAGE_KEYS.CHATS, defaultChat);

