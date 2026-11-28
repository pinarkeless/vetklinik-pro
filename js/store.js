(function () {
  const LS_DB_KEY = "vetklinik_db_v1";
  const LS_SESSION_KEY = "vetklinik_session_v1";

  let db = null;
  let serverAvailable = false;

  function uid(prefix) {
    return prefix + "_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6);
  }

  async function detectServer() {
    if (window.location.protocol === "file:") return false;
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      if (!res.ok) return false;
      const data = await res.json();
      return Boolean(data && data.ok);
    } catch (_) {
      return false;
    }
  }

  async function persist() {
    localStorage.setItem(LS_DB_KEY, JSON.stringify(db));
    if (serverAvailable) {
      try {
        await fetch("/api/db", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(db)
        });
      } catch (err) {
        console.warn("Sunucuya kayıt başarısız, yerel depolama güncel:", err);
      }
    }
  }

  async function init() {
    serverAvailable = await detectServer();
    if (serverAvailable) {
      try {
        const res = await fetch("/api/db", { cache: "no-store" });
        if (res.ok) {
          db = await res.json();
        }
      } catch (_) {
        // Fallback below
      }
    }

    if (!db) {
      const cached = localStorage.getItem(LS_DB_KEY);
      if (cached) {
        try {
          db = JSON.parse(cached);
        } catch (_) {
          db = null;
        }
      }
    }

    if (!db) {
      db = window.createSeedDatabase();
      await persist();
    } else {
      localStorage.setItem(LS_DB_KEY, JSON.stringify(db));
    }

    return { serverAvailable };
  }

  function addLog(category, action, detail, actorOverride) {
    const user = getCurrentUser();
    const actor = actorOverride || (user ? `${user.name} (${user.role})` : "Sistem");
    db.logs.unshift({
      id: uid("log"),
      timestamp: new Date().toISOString(),
      category,
      action,
      actor,
      detail
    });
    if (db.logs.length > 300) db.logs.length = 300;
  }

  function getCurrentUser() {
    const raw = localStorage.getItem(LS_SESSION_KEY);
    if (!raw || !db) return null;
    try {
      const parsed = JSON.parse(raw);
      return db.users.find((u) => u.id === parsed.userId) || null;
    } catch (_) {
      return null;
    }
  }

  async function login(email, password) {
    const cleanEmail = email.trim().toLowerCase();
    const user = db.users.find(
      (u) => u.email.toLowerCase() === cleanEmail && u.password === password
    );
    if (!user) {
      return { ok: false, error: "E-posta adresi veya şifre hatalı." };
    }
    localStorage.setItem(LS_SESSION_KEY, JSON.stringify({ userId: user.id, loginAt: new Date().toISOString() }));
    addLog("Oturum", "Sisteme Giriş", `${user.name} sisteme giriş yaptı.`, `${user.name} (${user.role})`);
    await persist();
    return { ok: true, user };
  }

  async function register({ name, email, phone, role, password }) {
    const cleanEmail = email.trim().toLowerCase();
    if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      return { ok: false, error: "Bu e-posta adresi zaten kayıtlı." };
    }
    const roleTitles = {
      vet: "Veteriner Hekim",
      assistant: "Klinik Asistanı",
      owner: "Hayvan Sahibi"
    };
    const newUser = {
      id: uid("u"),
      name: name.trim(),
      email: cleanEmail,
      password,
      role,
      phone: phone.trim(),
      title: roleTitles[role] || "Kullanıcı"
    };
    db.users.push(newUser);

    if (role === "owner" && !db.owners.some((o) => (o.email || "").toLowerCase() === cleanEmail)) {
      db.owners.push({
        id: uid("o"),
        name: newUser.name,
        phone: newUser.phone,
        email: newUser.email,
        address: "Belirtilmedi"
      });
    }

    localStorage.setItem(LS_SESSION_KEY, JSON.stringify({ userId: newUser.id, loginAt: new Date().toISOString() }));
    addLog("Oturum", "Yeni Kayıt & Giriş", `${newUser.name} (${roleTitles[role]}) hesabı oluşturuldu.`, `${newUser.name} (${newUser.role})`);
    await persist();
    return { ok: true, user: newUser };
  }

  async function logout() {
    const user = getCurrentUser();
    if (user) {
      addLog("Oturum", "Sistemden Çıkış", `${user.name} oturumu sonlandırdı.`, `${user.name} (${user.role})`);
      await persist();
    }
    localStorage.removeItem(LS_SESSION_KEY);
  }

  function getDb() {
    return db;
  }

  function isServerMode() {
    return serverAvailable;
  }

  function getScopedData() {
    const user = getCurrentUser();
    if (!user || user.role !== "owner") {
      return {
        owners: db.owners,
        patients: db.patients,
        vaccines: db.vaccines,
        diseases: db.diseases,
        appointments: db.appointments,
        logs: db.logs
      };
    }
    const matchingOwners = db.owners.filter(
      (o) => (o.email || "").toLowerCase() === user.email.toLowerCase() || o.name.toLowerCase() === user.name.toLowerCase()
    );
    const ownerIds = new Set(matchingOwners.map((o) => o.id));
    const patients = db.patients.filter((p) => ownerIds.has(p.ownerId));
    const patientIds = new Set(patients.map((p) => p.id));
    return {
      owners: matchingOwners,
      patients,
      vaccines: db.vaccines.filter((v) => patientIds.has(v.patientId)),
      diseases: db.diseases.filter((d) => patientIds.has(d.patientId)),
      appointments: db.appointments.filter((a) => patientIds.has(a.patientId) || ownerIds.has(a.ownerId)),
      logs: db.logs.filter((l) => l.actor.includes(user.name))
    };
  }

  async function saveEntity(collection, record, logCategory, logAction, logDetail) {
    const list = db[collection];
    const idx = list.findIndex((item) => item.id === record.id);
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...record };
    } else {
      list.unshift({ ...record, id: record.id || uid(collection[0]) });
    }
    if (logAction) {
      addLog(logCategory || "Klinik", logAction, logDetail || "");
    }
    await persist();
  }

  async function deleteEntity(collection, id, logCategory, logAction, logDetail) {
    db[collection] = db[collection].filter((item) => item.id !== id);
    if (collection === "patients") {
      db.vaccines = db.vaccines.filter((v) => v.patientId !== id);
      db.diseases = db.diseases.filter((d) => d.patientId !== id);
      db.appointments = db.appointments.filter((a) => a.patientId !== id);
    }
    if (logAction) {
      addLog(logCategory || "Klinik", logAction, logDetail || "");
    }
    await persist();
  }

  async function resetDemoData() {
    db = window.createSeedDatabase();
    if (serverAvailable) {
      try {
        await fetch("/api/reset", { method: "POST" });
      } catch (_) {}
    }
    await persist();
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `vetklinik-yedek-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  window.VetStore = {
    init,
    getDb,
    isServerMode,
    getCurrentUser,
    getScopedData,
    login,
    register,
    logout,
    saveEntity,
    deleteEntity,
    addLog,
    persist,
    resetDemoData,
    exportJson,
    uid
  };
})();
