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
        if (key === STORAGE_KEYS.RESUMES && Array.isArray(value)) {
          // generated sample rows are rebuilt on every load, so only real data is stored
          value = value.filter(x => !x.gen).map(x => { if (x.gen_photo) { const c = { ...x }; delete c.photo; delete c.gen_photo; return c; } return x; });
        }
        // API-backed rows live in the read-only snapshot, never in localStorage.
        if (key === STORAGE_KEYS.SELECTIONS && Array.isArray(value)) {
          const apiIds = new Set(apiSelectionsSnapshot.map(x => x && x.id));
          localSelections = value.filter(x => x && !apiIds.has(x.id));
          value = localSelections;
        }
        if (key === STORAGE_KEYS.PURCHASES && Array.isArray(value)) {
          const apiIds = new Set(apiPurchasesSnapshot.map(x => x && x.id));
          localPurchases = value.filter(x => x && !apiIds.has(x.id));
          value = localPurchases;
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
    // Jobs, saved bookmarks and applications are API-backed (React jobs slice).
    // These arrays are read-only snapshots for screens not migrated yet (Slice 5).
    let jobsData = [];
    let myApplications = [];
    let atsCandidates = loadFromStorage(STORAGE_KEYS.ATS, defaultAts);
    let savedJobIds = [];

    // Called by the React jobs bridge with API-mapped read-only snapshots.
    function cwApplyJobsSnapshot(payload) {
      jobsData = Array.isArray(payload && payload.jobs) ? payload.jobs : [];
      savedJobIds = Array.isArray(payload && payload.savedIds) ? payload.savedIds : [];
      myApplications = Array.isArray(payload && payload.applications) ? payload.applications : [];
    }
    let resumes = loadFromStorage(STORAGE_KEYS.RESUMES, defaultResumes);
    // Selections and purchases keep legacy localStorage rows for generated resume
    // IDs and merge API-mapped read-only snapshots (ERD bridge) on top.
    let localSelections = loadFromStorage(STORAGE_KEYS.SELECTIONS, []);
    let localPurchases = loadFromStorage(STORAGE_KEYS.PURCHASES, []);
    let apiSelectionsSnapshot = [];
    let apiPurchasesSnapshot = [];
    let selections = localSelections;
    let purchases = localPurchases;

    function cwMergeErdSnapshot(apiRows, localRows) {
      const apiIds = new Set(apiRows.map(x => x && x.id));
      return [...apiRows, ...localRows.filter(x => x && !apiIds.has(x.id))];
    }
    // Called by the React ERD bridge with API-mapped read-only snapshots.
    function cwApplySelectionsSnapshot(payload) {
      apiSelectionsSnapshot = Array.isArray(payload && payload.selections) ? payload.selections : [];
      selections = cwMergeErdSnapshot(apiSelectionsSnapshot, localSelections);
      cwOnErdSnapshotApplied('selections');
    }
    function cwApplyPurchasesSnapshot(payload) {
      apiPurchasesSnapshot = Array.isArray(payload && payload.purchases) ? payload.purchases : [];
      purchases = cwMergeErdSnapshot(apiPurchasesSnapshot, localPurchases);
      cwOnErdSnapshotApplied('purchases');
    }
    function cwOnErdSnapshotApplied(kind) {
      if (typeof renderTalentBoard === 'function') renderTalentBoard();
      if (typeof renderAtsPipeline === 'function') renderAtsPipeline();
    }
    let bookmarks = loadFromStorage(STORAGE_KEYS.BOOKMARKS, []);   // [{ employerId, resumeId }]
    let bookmarkOnly = false;
    let editingResumeId = null;
    // Messaging is API-backed now; legacy screens keep an empty read-only shape.
    let chat = { threads: [], messages: [] };
    try { localStorage.removeItem(STORAGE_KEYS.CHATS); } catch (err) { /* ignore private mode */ }

