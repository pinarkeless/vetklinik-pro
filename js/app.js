(function () {
  let activeView = "dashboard";
  let searchQuery = "";
  let filters = {
    species: "Tümü",
    vaccineStatus: "Tümü",
    diseaseStatus: "Tümü",
    appointmentStatus: "Tümü",
    logCategory: "Tümü"
  };

  function esc(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function todayIso() {
    return new Date().toISOString().slice(0, 10);
  }

  function addDaysIso(isoDate, days) {
    const d = new Date((isoDate || todayIso()) + "T00:00:00");
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  }

  function formatDate(iso) {
    if (!iso) return "—";
    const parts = iso.slice(0, 10).split("-");
    if (parts.length !== 3) return iso;
    return `${parts[2]}.${parts[1]}.${parts[0]}`;
  }

  function formatDateTime(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString("tr-TR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function calcAge(birthDate) {
    if (!birthDate) return "Bilinmiyor";
    const b = new Date(birthDate);
    const now = new Date();
    let months = (now.getFullYear() - b.getFullYear()) * 12 + (now.getMonth() - b.getMonth());
    if (months < 1) return "1 aydan küçük";
    if (months < 12) return `${months} aylık`;
    const years = Math.floor(months / 12);
    const rem = months % 12;
    return rem > 0 ? `${years} yaş ${rem} ay` : `${years} yaş`;
  }

  function speciesIcon(species) {
    switch (species) {
      case "Kedi": return "🐱";
      case "Köpek": return "🐶";
      case "Kuş": return "🐦";
      case "Tavşan": return "🐰";
      default: return "🐾";
    }
  }

  function vaccineStatusInfo(v) {
    const today = todayIso();
    if (!v.nextDueDate) return { label: "Tamamlandı", tone: "success", key: "Tamamlandı" };
    const diffDays = Math.ceil((new Date(v.nextDueDate) - new Date(today)) / 86400000);
    if (diffDays < 0) return { label: `Gecikmiş (${Math.abs(diffDays)} gün)`, tone: "danger", key: "Gecikmiş" };
    if (diffDays <= 14) return { label: diffDays === 0 ? "Bugün!" : `${diffDays} gün kaldı`, tone: "warning", key: "Yaklaşan" };
    return { label: "Güncel", tone: "success", key: "Tamamlandı" };
  }

  function toast(message, type = "info") {
    const container = document.getElementById("toast-container");
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  function openModal(title, html, onMount) {
    document.getElementById("modal-title").textContent = title;
    const body = document.getElementById("modal-body");
    body.innerHTML = html;
    document.getElementById("modal-overlay").classList.remove("hidden");
    if (typeof onMount === "function") onMount(body);
  }

  function closeModal() {
    document.getElementById("modal-overlay").classList.add("hidden");
    document.getElementById("modal-body").innerHTML = "";
  }

  function isStaff() {
    const u = VetStore.getCurrentUser();
    return u && (u.role === "vet" || u.role === "assistant");
  }

  function getVets() {
    return VetStore.getDb().users.filter((u) => u.role === "vet");
  }

  function getPatient(id) {
    return VetStore.getDb().patients.find((p) => p.id === id);
  }

  function getOwner(id) {
    return VetStore.getDb().owners.find((o) => o.id === id);
  }

  function matchesSearch(textParts) {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toLowerCase();
    return textParts.some((t) => String(t || "").toLowerCase().includes(q));
  }

  // ---------------- AUTH ----------------
  function renderAuthScreen() {
    document.getElementById("auth-view").classList.remove("hidden");
    document.getElementById("app-shell").classList.add("hidden");
  }

  function renderAppShell() {
    const user = VetStore.getCurrentUser();
    if (!user) return renderAuthScreen();

    document.getElementById("auth-view").classList.add("hidden");
    document.getElementById("app-shell").classList.remove("hidden");

    const initials = user.name
      .split(" ")
      .map((s) => s[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
    document.getElementById("user-avatar").textContent = initials;
    document.getElementById("user-name").textContent = user.name;
    document.getElementById("user-role-label").textContent = user.title || user.role;
    document.getElementById("storage-badge").textContent = VetStore.isServerMode()
      ? "Sunucu DB (db.json)"
      : "Tarayıcı Depolama";

    updateBadges();
    renderCurrentView();
  }

  function updateBadges() {
    const data = VetStore.getScopedData();
    const dueVaccines = data.vaccines.filter((v) => {
      const s = vaccineStatusInfo(v).key;
      return s === "Gecikmiş" || s === "Yaklaşan";
    }).length;
    const vBadge = document.getElementById("badge-vaccines");
    vBadge.textContent = dueVaccines;
    vBadge.classList.toggle("hidden", dueVaccines === 0);

    const today = todayIso();
    const todayAppts = data.appointments.filter(
      (a) => a.date === today && a.status !== "Tamamlandı (Çıkış Yapıldı)" && a.status !== "İptal"
    ).length;
    const aBadge = document.getElementById("badge-appointments");
    aBadge.textContent = todayAppts;
    aBadge.classList.toggle("hidden", todayAppts === 0);
  }

  // ---------------- VIEWS ----------------
  const VIEW_META = {
    dashboard: { title: "Genel Bakış", subtitle: "Klinik günlük özeti, bugünkü randevular ve aşı uyarıları" },
    patients: { title: "Hayvanlar & Sahipler", subtitle: "Kayıtlı hayvan profilleri, çip bilgileri ve sahip rehberi" },
    vaccines: { title: "Aşı Takip Sistemi", subtitle: "Aşı karneleri, yaklaşan ve gecikmiş aşı hatırlatmaları" },
    diseases: { title: "Hastalık & Tedaviler", subtitle: "Teşhisler, klinik bulgular, reçeteler ve iyileşme durumu" },
    appointments: { title: "Randevu Yönetimi", subtitle: "Günlük randevu planı, klinik giriş-çıkış akışı" },
    logs: { title: "Giriş-Çıkış Kayıtları", subtitle: "Kullanıcı oturumları ve hasta klinik giriş-çıkış geçmişi" }
  };

  function setView(viewName) {
    activeView = viewName;
    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === viewName);
    });
    document.getElementById("sidebar").classList.remove("open");
    renderCurrentView();
  }

  function renderCurrentView() {
    const meta = VIEW_META[activeView] || VIEW_META.dashboard;
    document.getElementById("page-title").textContent = meta.title;
    document.getElementById("page-subtitle").textContent = meta.subtitle;

    updateBadges();
    const container = document.getElementById("main-content");
    switch (activeView) {
      case "dashboard": renderDashboard(container); break;
      case "patients": renderPatients(container); break;
      case "vaccines": renderVaccines(container); break;
      case "diseases": renderDiseases(container); break;
      case "appointments": renderAppointments(container); break;
      case "logs": renderLogs(container); break;
    }
  }

  // 1. DASHBOARD
  function renderDashboard(container) {
    const data = VetStore.getScopedData();
    const today = todayIso();
    const todayAppts = data.appointments
      .filter((a) => a.date === today)
      .sort((a, b) => a.time.localeCompare(b.time));
    const activeDiseases = data.diseases.filter((d) => d.status !== "İyileşti");
    const alertVaccines = data.vaccines.filter((v) => {
      const k = vaccineStatusInfo(v).key;
      return k === "Gecikmiş" || k === "Yaklaşan";
    });

    container.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">Kayıtlı Hayvan</div>
          <div class="kpi-value">${data.patients.length}</div>
          <div class="kpi-note">${data.owners.length} kayıtlı sahip</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Bugünkü Randevular</div>
          <div class="kpi-value">${todayAppts.length}</div>
          <div class="kpi-note">${todayAppts.filter((a) => a.status.includes("Klinikte")).length} hasta klinikte</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Aşı Uyarısı</div>
          <div class="kpi-value">${alertVaccines.length}</div>
          <div class="kpi-note">${alertVaccines.filter((v) => vaccineStatusInfo(v).key === "Gecikmiş").length} gecikmiş, ${alertVaccines.filter((v) => vaccineStatusInfo(v).key === "Yaklaşan").length} yaklaşan</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Aktif Tedaviler</div>
          <div class="kpi-value">${activeDiseases.length}</div>
          <div class="kpi-note">Takipteki hastalık kaydı</div>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header">
            <h3>📅 Bugünkü Randevu Akışı (${formatDate(today)})</h3>
            <button class="btn btn-outline btn-sm" data-action="go-appointments">Tümünü Gör</button>
          </div>
          ${
            todayAppts.length === 0
              ? `<div class="empty-state">Bugün için planlanmış randevu bulunmuyor.</div>`
              : `<div class="table-wrap"><table>
                  <thead><tr><th>Saat</th><th>Hasta</th><th>İşlem</th><th>Durum</th><th>Hızlı İşlem</th></tr></thead>
                  <tbody>
                    ${todayAppts.map((a) => {
                      const pet = getPatient(a.patientId);
                      const owner = getOwner(a.ownerId);
                      const badge = appointmentBadge(a.status);
                      return `<tr>
                        <td><strong>${esc(a.time)}</strong></td>
                        <td>${speciesIcon(pet?.species)} <strong>${esc(pet?.name || "—")}</strong><br><span class="muted">${esc(owner?.name || "")}</span></td>
                        <td>${esc(a.type)}</td>
                        <td><span class="badge badge-${badge}">${esc(a.status)}</span></td>
                        <td>${renderApptQuickActions(a)}</td>
                      </tr>`;
                    }).join("")}
                  </tbody>
                </table></div>`
          }
        </div>

        <div class="card">
          <div class="card-header">
            <h3>💉 Yaklaşan &amp; Gecikmiş Aşılar</h3>
            <button class="btn btn-outline btn-sm" data-action="go-vaccines">Aşı Takvimi</button>
          </div>
          ${
            alertVaccines.length === 0
              ? `<div class="empty-state">Tüm aşılar güncel görünüyor!</div>`
              : `<div class="table-wrap"><table>
                  <thead><tr><th>Hasta</th><th>Aşı</th><th>Tarih</th><th></th></tr></thead>
                  <tbody>
                    ${alertVaccines.map((v) => {
                      const pet = getPatient(v.patientId);
                      const info = vaccineStatusInfo(v);
                      return `<tr>
                        <td><strong>${esc(pet?.name || "—")}</strong></td>
                        <td>${esc(v.name)}</td>
                        <td><span class="badge badge-${info.tone}">${esc(info.label)}</span></td>
                        <td>${isStaff() ? `<button class="btn btn-success btn-sm" data-renew-vaccine="${esc(v.id)}">Uygula</button>` : ""}</td>
                      </tr>`;
                    }).join("")}
                  </tbody>
                </table></div>`
          }
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3>🔐 Son Sistem Giriş-Çıkış &amp; Klinik Hareketleri</h3>
          <button class="btn btn-outline btn-sm" data-action="go-logs">Tüm Kayıtlar</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Zaman</th><th>Kategori</th><th>İşlem</th><th>Kullanıcı</th><th>Detay</th></tr></thead>
            <tbody>
              ${data.logs.slice(0, 6).map((l) => `
                <tr>
                  <td>${formatDateTime(l.timestamp)}</td>
                  <td><span class="badge badge-neutral">${esc(l.category)}</span></td>
                  <td><strong>${esc(l.action)}</strong></td>
                  <td>${esc(l.actor)}</td>
                  <td>${esc(l.detail)}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;

    container.querySelector('[data-action="go-appointments"]')?.addEventListener("click", () => setView("appointments"));
    container.querySelector('[data-action="go-vaccines"]')?.addEventListener("click", () => setView("vaccines"));
    container.querySelector('[data-action="go-logs"]')?.addEventListener("click", () => setView("logs"));
    bindDynamicActions(container);
  }

  // 2. PATIENTS & OWNERS
  function renderPatients(container) {
    const data = VetStore.getScopedData();
    const speciesList = ["Tümü", "Kedi", "Köpek", "Kuş", "Tavşan", "Diğer"];
    const filtered = data.patients.filter((p) => {
      const owner = getOwner(p.ownerId);
      const spOk = filters.species === "Tümü" || p.species === filters.species;
      const qOk = matchesSearch([p.name, p.species, p.breed, p.chipNo, owner?.name, owner?.phone]);
      return spOk && qOk;
    });

    container.innerHTML = `
      <div class="toolbar">
        <div class="filter-pills">
          ${speciesList.map((s) => `<button class="pill ${filters.species === s ? "active" : ""}" data-species="${s}">${s}</button>`).join("")}
        </div>
        <div style="display:flex;gap:8px;">
          ${isStaff() ? `<button class="btn btn-outline btn-sm" id="add-owner-btn">+ Yeni Sahip</button>` : ""}
          <button class="btn btn-primary btn-sm" id="add-patient-btn">+ Yeni Hayvan Ekle</button>
        </div>
      </div>

      ${
        filtered.length === 0
          ? `<div class="card empty-state">Arama veya filtreye uygun hayvan kaydı bulunamadı.</div>`
          : `<div class="cards-grid">
              ${filtered.map((p) => {
                const owner = getOwner(p.ownerId);
                const vCount = data.vaccines.filter((v) => v.patientId === p.id).length;
                const dActive = data.diseases.filter((d) => d.patientId === p.id && d.status !== "İyileşti").length;
                const stTone = p.status === "Sağlıklı" ? "success" : p.status === "Tedavide" ? "warning" : "info";
                return `
                  <div class="pet-card">
                    <div class="pet-card-top">
                      <div class="pet-title">
                        <div class="pet-avatar">${speciesIcon(p.species)}</div>
                        <div>
                          <h4>${esc(p.name)}</h4>
                          <span class="muted">${esc(p.species)} • ${esc(p.breed)}</span>
                        </div>
                      </div>
                      <span class="badge badge-${stTone}">${esc(p.status)}</span>
                    </div>
                    <div class="pet-meta-list">
                      <div>Sahip: <strong>${esc(owner?.name || "—")}</strong></div>
                      <div>Tel: <strong>${esc(owner?.phone || "—")}</strong></div>
                      <div>Yaş: <strong>${calcAge(p.birthDate)}</strong></div>
                      <div>Kilo: <strong>${esc(p.weightKg)} kg</strong></div>
                      <div>Aşılar: <strong>${vCount} kayıt</strong></div>
                      <div>Aktif Hastalık: <strong>${dActive}</strong></div>
                    </div>
                    <div class="muted" style="font-size:0.78rem;">Çip/Bilezik: ${esc(p.chipNo || "Yok")}</div>
                    <div class="card-actions">
                      <button class="btn btn-primary btn-sm" data-open-patient="${esc(p.id)}">Hasta Kartı</button>
                      ${isStaff() ? `<button class="btn btn-outline btn-sm" data-edit-patient="${esc(p.id)}">Düzenle</button>` : ""}
                      ${isStaff() ? `<button class="btn btn-danger btn-sm" data-delete-patient="${esc(p.id)}">Sil</button>` : ""}
                    </div>
                  </div>
                `;
              }).join("")}
            </div>`
      }
    `;

    container.querySelectorAll("[data-species]").forEach((btn) => {
      btn.addEventListener("click", () => {
        filters.species = btn.dataset.species;
        renderCurrentView();
      });
    });
    container.querySelector("#add-patient-btn")?.addEventListener("click", () => openPatientForm());
    container.querySelector("#add-owner-btn")?.addEventListener("click", () => openOwnerForm());
    bindDynamicActions(container);
  }

  // 3. VACCINES
  function renderVaccines(container) {
    const data = VetStore.getScopedData();
    const statuses = ["Tümü", "Gecikmiş", "Yaklaşan", "Tamamlandı"];
    const filtered = data.vaccines.filter((v) => {
      const pet = getPatient(v.patientId);
      const owner = pet ? getOwner(pet.ownerId) : null;
      const info = vaccineStatusInfo(v);
      const stOk = filters.vaccineStatus === "Tümü" || info.key === filters.vaccineStatus;
      const qOk = matchesSearch([v.name, v.lotNo, v.vetName, pet?.name, owner?.name]);
      return stOk && qOk;
    });

    container.innerHTML = `
      <div class="toolbar">
        <div class="filter-pills">
          ${statuses.map((s) => `<button class="pill ${filters.vaccineStatus === s ? "active" : ""}" data-vfilter="${s}">${s}</button>`).join("")}
        </div>
        ${isStaff() ? `<button class="btn btn-primary btn-sm" id="add-vaccine-btn">+ Yeni Aşı Kaydı</button>` : ""}
      </div>
      <div class="card">
        ${
          filtered.length === 0
            ? `<div class="empty-state">Kriterlere uygun aşı kaydı bulunamadı.</div>`
            : `<div class="table-wrap"><table>
                <thead>
                  <tr><th>Hayvan / Sahip</th><th>Aşı Adı</th><th>Lot No</th><th>Uygulama</th><th>Sonraki Tarih</th><th>Durum</th><th>İşlem</th></tr>
                </thead>
                <tbody>
                  ${filtered.map((v) => {
                    const pet = getPatient(v.patientId);
                    const owner = pet ? getOwner(pet.ownerId) : null;
                    const info = vaccineStatusInfo(v);
                    return `<tr>
                      <td>${speciesIcon(pet?.species)} <strong>${esc(pet?.name || "—")}</strong><br><span class="muted">${esc(owner?.name || "")}</span></td>
                      <td><strong>${esc(v.name)}</strong><br><span class="muted">${esc(v.vetName)}</span></td>
                      <td>${esc(v.lotNo || "—")}</td>
                      <td>${formatDate(v.appliedDate)}</td>
                      <td>${formatDate(v.nextDueDate)}</td>
                      <td><span class="badge badge-${info.tone}">${esc(info.label)}</span></td>
                      <td>
                        <div style="display:flex;gap:6px;flex-wrap:wrap;">
                          ${isStaff() ? `<button class="btn btn-success btn-sm" data-renew-vaccine="${esc(v.id)}">Uygula / Yenile</button>` : ""}
                          ${isStaff() ? `<button class="btn btn-danger btn-sm" data-delete-vaccine="${esc(v.id)}">Sil</button>` : ""}
                        </div>
                      </td>
                    </tr>`;
                  }).join("")}
                </tbody>
              </table></div>`
        }
      </div>
    `;

    container.querySelectorAll("[data-vfilter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        filters.vaccineStatus = btn.dataset.vfilter;
        renderCurrentView();
      });
    });
    container.querySelector("#add-vaccine-btn")?.addEventListener("click", () => openVaccineForm());
    bindDynamicActions(container);
  }

  // 4. DISEASES & TREATMENTS
  function renderDiseases(container) {
    const data = VetStore.getScopedData();
    const statuses = ["Tümü", "Aktif Tedavi", "Kontrol Gerekli", "İyileşti"];
    const filtered = data.diseases.filter((d) => {
      const pet = getPatient(d.patientId);
      const owner = pet ? getOwner(pet.ownerId) : null;
      const stOk = filters.diseaseStatus === "Tümü" || d.status === filters.diseaseStatus;
      const qOk = matchesSearch([d.diagnosis, d.symptoms, d.treatment, pet?.name, owner?.name]);
      return stOk && qOk;
    });

    container.innerHTML = `
      <div class="toolbar">
        <div class="filter-pills">
          ${statuses.map((s) => `<button class="pill ${filters.diseaseStatus === s ? "active" : ""}" data-dfilter="${s}">${s}</button>`).join("")}
        </div>
        ${isStaff() ? `<button class="btn btn-primary btn-sm" id="add-disease-btn">+ Hastalık / Muayene Ekle</button>` : ""}
      </div>

      <div class="card">
        ${
          filtered.length === 0
            ? `<div class="empty-state">Hastalık veya tedavi kaydı bulunamadı.</div>`
            : `<div class="table-wrap"><table>
                <thead>
                  <tr><th>Tarih</th><th>Hasta</th><th>Teşhis &amp; Şikayet</th><th>Tedavi / İlaçlar</th><th>Kontrol</th><th>Durum</th><th>İşlem</th></tr>
                </thead>
                <tbody>
                  ${filtered.map((d) => {
                    const pet = getPatient(d.patientId);
                    const tone = d.status === "İyileşti" ? "success" : d.status === "Kontrol Gerekli" ? "warning" : "danger";
                    return `<tr>
                      <td>${formatDate(d.date)}</td>
                      <td>${speciesIcon(pet?.species)} <strong>${esc(pet?.name || "—")}</strong><br><span class="muted">${esc(d.vetName)}</span></td>
                      <td><strong>${esc(d.diagnosis)}</strong><br><span class="muted">${esc(d.symptoms)}</span></td>
                      <td>${esc(d.treatment)}</td>
                      <td>${formatDate(d.followUpDate)}</td>
                      <td><span class="badge badge-${tone}">${esc(d.status)}</span></td>
                      <td>
                        <div style="display:flex;gap:6px;flex-wrap:wrap;">
                          ${isStaff() && d.status !== "İyileşti" ? `<button class="btn btn-success btn-sm" data-heal-disease="${esc(d.id)}">İyileşti</button>` : ""}
                          ${isStaff() ? `<button class="btn btn-outline btn-sm" data-edit-disease="${esc(d.id)}">Düzenle</button>` : ""}
                          ${isStaff() ? `<button class="btn btn-danger btn-sm" data-delete-disease="${esc(d.id)}">Sil</button>` : ""}
                        </div>
                      </td>
                    </tr>`;
                  }).join("")}
                </tbody>
              </table></div>`
        }
      </div>
    `;

    container.querySelectorAll("[data-dfilter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        filters.diseaseStatus = btn.dataset.dfilter;
        renderCurrentView();
      });
    });
    container.querySelector("#add-disease-btn")?.addEventListener("click", () => openDiseaseForm());
    bindDynamicActions(container);
  }

  // 5. APPOINTMENTS
  function appointmentBadge(status) {
    if (status.includes("Tamamlandı")) return "success";
    if (status.includes("Klinikte") || status.includes("Muayenede")) return "info";
    if (status === "İptal") return "danger";
    return "warning";
  }

  function renderApptQuickActions(a) {
    const buttons = [];
    if (isStaff()) {
      if (a.status === "Planlandı") {
        buttons.push(`<button class="btn btn-outline btn-sm" data-appt-status="${esc(a.id)}|Klinikte (Giriş Yapıldı)">Giriş Yap</button>`);
      }
      if (a.status === "Klinikte (Giriş Yapıldı)" || a.status === "Muayenede") {
        buttons.push(`<button class="btn btn-success btn-sm" data-appt-status="${esc(a.id)}|Tamamlandı (Çıkış Yapıldı)">Çıkış Yap</button>`);
      }
    }
    if (a.status === "Planlandı") {
      buttons.push(`<button class="btn btn-danger btn-sm" data-appt-status="${esc(a.id)}|İptal">İptal</button>`);
    }
    return `<div style="display:flex;gap:5px;flex-wrap:wrap;">${buttons.join("") || "—"}</div>`;
  }

  function renderAppointments(container) {
    const data = VetStore.getScopedData();
    const today = todayIso();
    const statuses = ["Tümü", "Bugün", "Planlandı", "Klinikte (Giriş Yapıldı)", "Tamamlandı (Çıkış Yapıldı)", "İptal"];

    const filtered = data.appointments
      .filter((a) => {
        const pet = getPatient(a.patientId);
        const owner = getOwner(a.ownerId);
        const stOk =
          filters.appointmentStatus === "Tümü" ||
          (filters.appointmentStatus === "Bugün" ? a.date === today : a.status === filters.appointmentStatus);
        const qOk = matchesSearch([pet?.name, owner?.name, a.vetName, a.type, a.notes]);
        return stOk && qOk;
      })
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

    container.innerHTML = `
      <div class="toolbar">
        <div class="filter-pills">
          ${statuses.map((s) => `<button class="pill ${filters.appointmentStatus === s ? "active" : ""}" data-afilter="${s}">${s}</button>`).join("")}
        </div>
        <button class="btn btn-primary btn-sm" id="add-appt-btn">+ Yeni Randevu Oluştur</button>
      </div>

      <div class="card">
        ${
          filtered.length === 0
            ? `<div class="empty-state">Seçili filtreye uygun randevu bulunamadı.</div>`
            : `<div class="table-wrap"><table>
                <thead>
                  <tr><th>Tarih &amp; Saat</th><th>Hayvan / Sahip</th><th>Veteriner</th><th>Randevu Türü</th><th>Notlar</th><th>Durum</th><th>Giriş-Çıkış / İşlem</th></tr>
                </thead>
                <tbody>
                  ${filtered.map((a) => {
                    const pet = getPatient(a.patientId);
                    const owner = getOwner(a.ownerId);
                    return `<tr>
                      <td><strong>${formatDate(a.date)}</strong><br><span class="muted">${esc(a.time)}</span></td>
                      <td>${speciesIcon(pet?.species)} <strong>${esc(pet?.name || "—")}</strong><br><span class="muted">${esc(owner?.name || "")}</span></td>
                      <td>${esc(a.vetName)}</td>
                      <td>${esc(a.type)}</td>
                      <td>${esc(a.notes || "—")}</td>
                      <td><span class="badge badge-${appointmentBadge(a.status)}">${esc(a.status)}</span></td>
                      <td>${renderApptQuickActions(a)}</td>
                    </tr>`;
                  }).join("")}
                </tbody>
              </table></div>`
        }
      </div>
    `;

    container.querySelectorAll("[data-afilter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        filters.appointmentStatus = btn.dataset.afilter;
        renderCurrentView();
      });
    });
    container.querySelector("#add-appt-btn")?.addEventListener("click", () => openAppointmentForm());
    bindDynamicActions(container);
  }

  // 6. LOGS
  function renderLogs(container) {
    const data = VetStore.getScopedData();
    const cats = ["Tümü", "Oturum", "Klinik", "Aşı", "Hastalık"];
    const filtered = data.logs.filter((l) => {
      const cOk = filters.logCategory === "Tümü" || l.category === filters.logCategory;
      const qOk = matchesSearch([l.action, l.actor, l.detail, l.category]);
      return cOk && qOk;
    });

    container.innerHTML = `
      <div class="toolbar">
        <div class="filter-pills">
          ${cats.map((c) => `<button class="pill ${filters.logCategory === c ? "active" : ""}" data-lfilter="${c}">${c}</button>`).join("")}
        </div>
        ${isStaff() ? `<button class="btn btn-outline btn-sm" id="reset-demo-btn">Demo Verilerini Sıfırla</button>` : ""}
      </div>

      <div class="card">
        <div class="table-wrap">
          <table>
            <thead><tr><th>Tarih &amp; Saat</th><th>Kategori</th><th>İşlem</th><th>Kullanıcı</th><th>Detay</th></tr></thead>
            <tbody>
              ${
                filtered.length === 0
                  ? `<tr><td colspan="5" class="empty-state">Kayıt bulunamadı.</td></tr>`
                  : filtered.map((l) => `
                    <tr>
                      <td>${formatDateTime(l.timestamp)}</td>
                      <td><span class="badge badge-${l.category === "Oturum" ? "info" : l.category === "Klinik" ? "success" : "neutral"}">${esc(l.category)}</span></td>
                      <td><strong>${esc(l.action)}</strong></td>
                      <td>${esc(l.actor)}</td>
                      <td>${esc(l.detail)}</td>
                    </tr>
                  `).join("")
              }
            </tbody>
          </table>
        </div>
      </div>
    `;

    container.querySelectorAll("[data-lfilter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        filters.logCategory = btn.dataset.lfilter;
        renderCurrentView();
      });
    });
    container.querySelector("#reset-demo-btn")?.addEventListener("click", async () => {
      if (confirm("Tüm veriler başlangıç demo verilerine sıfırlansın mı?")) {
        await VetStore.resetDemoData();
        toast("Demo verileri sıfırlandı.", "success");
        renderCurrentView();
      }
    });
  }

  // ---------------- MODALS & FORMS ----------------
  function openPatientForm(patientId) {
    const existing = patientId ? getPatient(patientId) : null;
    const owners = VetStore.getScopedData().owners;
    const html = `
      <form id="patient-form">
        <div class="form-row">
          <div class="form-group">
            <label>Hayvan Adı</label>
            <input name="name" required value="${esc(existing?.name || "")}" placeholder="Örn. Pamuk" />
          </div>
          <div class="form-group">
            <label>Sahibi</label>
            <select name="ownerId" required>
              ${owners.map((o) => `<option value="${esc(o.id)}" ${existing?.ownerId === o.id ? "selected" : ""}>${esc(o.name)} (${esc(o.phone)})</option>`).join("")}
            </select>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Tür</label>
            <select name="species">
              ${["Kedi", "Köpek", "Kuş", "Tavşan", "Diğer"].map((sp) => `<option ${existing?.species === sp ? "selected" : ""}>${sp}</option>`).join("")}
            </select>
          </div>
          <div class="form-group">
            <label>Irk</label>
            <input name="breed" required value="${esc(existing?.breed || "")}" placeholder="Örn. Tekir, Golden" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Cinsiyet</label>
            <select name="gender">
              ${["Dişi", "Erkek"].map((g) => `<option ${existing?.gender === g ? "selected" : ""}>${g}</option>`).join("")}
            </select>
          </div>
          <div class="form-group">
            <label>Doğum Tarihi</label>
            <input type="date" name="birthDate" value="${esc(existing?.birthDate || todayIso())}" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Kilo (kg)</label>
            <input type="number" step="0.01" min="0.01" name="weightKg" required value="${esc(existing?.weightKg || 3.5)}" />
          </div>
          <div class="form-group">
            <label>Mikroçip / Bilezik No</label>
            <input name="chipNo" value="${esc(existing?.chipNo || "")}" placeholder="TR900..." />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Sağlık Durumu</label>
            <select name="status">
              ${["Sağlıklı", "Tedavide", "Kontrol Gerekli"].map((st) => `<option ${existing?.status === st ? "selected" : ""}>${st}</option>`).join("")}
            </select>
          </div>
          <div class="form-group">
            <label>Alerji / Not</label>
            <input name="allergies" value="${esc(existing?.allergies || "Yok")}" />
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline" id="cancel-modal-btn">İptal</button>
          <button type="submit" class="btn btn-primary">${existing ? "Güncelle" : "Kaydet"}</button>
        </div>
      </form>
    `;

    openModal(existing ? "Hasta Bilgisini Düzenle" : "Yeni Hayvan Kaydı", html, (body) => {
      body.querySelector("#cancel-modal-btn").addEventListener("click", closeModal);
      body.querySelector("#patient-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const rec = {
          id: existing?.id || VetStore.uid("p"),
          ownerId: fd.get("ownerId"),
          name: fd.get("name").trim(),
          species: fd.get("species"),
          breed: fd.get("breed").trim(),
          gender: fd.get("gender"),
          birthDate: fd.get("birthDate"),
          weightKg: Number(fd.get("weightKg")),
          chipNo: fd.get("chipNo").trim(),
          status: fd.get("status"),
          allergies: fd.get("allergies").trim() || "Yok"
        };
        await VetStore.saveEntity(
          "patients",
          rec,
          "Klinik",
          existing ? "Hasta Güncellendi" : "Yeni Hasta Kaydı",
          `${rec.name} (${rec.species}) kaydedildi.`
        );
        closeModal();
        toast("Hasta kaydı kaydedildi.", "success");
        renderCurrentView();
      });
    });
  }

  function openOwnerForm() {
    const html = `
      <form id="owner-form">
        <div class="form-group"><label>Ad Soyad</label><input name="name" required placeholder="Örn. Ali Veli" /></div>
        <div class="form-row">
          <div class="form-group"><label>Telefon</label><input name="phone" required placeholder="0532 000 00 00" /></div>
          <div class="form-group"><label>E-posta</label><input type="email" name="email" placeholder="ali@mail.com" /></div>
        </div>
        <div class="form-group"><label>Adres</label><input name="address" placeholder="İlçe, Şehir" /></div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline" id="cancel-modal-btn">İptal</button>
          <button type="submit" class="btn btn-primary">Sahip Ekle</button>
        </div>
      </form>
    `;
    openModal("Yeni Hayvan Sahibi Ekle", html, (body) => {
      body.querySelector("#cancel-modal-btn").addEventListener("click", closeModal);
      body.querySelector("#owner-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const rec = {
          id: VetStore.uid("o"),
          name: fd.get("name").trim(),
          phone: fd.get("phone").trim(),
          email: fd.get("email").trim(),
          address: fd.get("address").trim() || "Belirtilmedi"
        };
        await VetStore.saveEntity("owners", rec, "Klinik", "Yeni Sahip Kaydı", `${rec.name} rehbere eklendi.`);
        closeModal();
        toast("Hayvan sahibi eklendi.", "success");
        renderCurrentView();
      });
    });
  }

  function openPatientDetail(patientId) {
    const p = getPatient(patientId);
    if (!p) return;
    const owner = getOwner(p.ownerId);
    const db = VetStore.getDb();
    const vaccines = db.vaccines.filter((v) => v.patientId === p.id);
    const diseases = db.diseases.filter((d) => d.patientId === p.id);
    const appts = db.appointments.filter((a) => a.patientId === p.id);

    const html = `
      <div class="detail-tabs">
        <button class="detail-tab active" data-dtab="info">Genel Bilgiler</button>
        <button class="detail-tab" data-dtab="vac">Aşı Karnesi (${vaccines.length})</button>
        <button class="detail-tab" data-dtab="dis">Hastalıklar (${diseases.length})</button>
        <button class="detail-tab" data-dtab="apt">Randevular (${appts.length})</button>
      </div>
      <div id="dtab-info" class="dtab-pane">
        <div class="pet-meta-list" style="margin-bottom:12px;">
          <div>Tür / Irk: <strong>${esc(p.species)} / ${esc(p.breed)}</strong></div>
          <div>Cinsiyet: <strong>${esc(p.gender)}</strong></div>
          <div>Yaş: <strong>${calcAge(p.birthDate)} (${formatDate(p.birthDate)})</strong></div>
          <div>Kilo: <strong>${esc(p.weightKg)} kg</strong></div>
          <div>Mikroçip: <strong>${esc(p.chipNo || "Yok")}</strong></div>
          <div>Durum: <strong>${esc(p.status)}</strong></div>
          <div>Sahibi: <strong>${esc(owner?.name || "—")}</strong></div>
          <div>Telefon: <strong>${esc(owner?.phone || "—")}</strong></div>
        </div>
        <p class="muted"><strong>Alerjiler / Özel Not:</strong> ${esc(p.allergies || "Yok")}</p>
      </div>
      <div id="dtab-vac" class="dtab-pane hidden">
        ${vaccines.length === 0 ? `<p class="muted">Aşı kaydı yok.</p>` : vaccines.map((v) => {
          const info = vaccineStatusInfo(v);
          return `<div style="padding:8px 0;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;">
            <div><strong>${esc(v.name)}</strong><br><span class="muted">Uygulama: ${formatDate(v.appliedDate)} • Sonraki: ${formatDate(v.nextDueDate)}</span></div>
            <span class="badge badge-${info.tone}">${esc(info.label)}</span>
          </div>`;
        }).join("")}
      </div>
      <div id="dtab-dis" class="dtab-pane hidden">
        ${diseases.length === 0 ? `<p class="muted">Hastalık kaydı yok.</p>` : diseases.map((d) => `
          <div style="padding:8px 0;border-bottom:1px solid var(--border);">
            <div style="display:flex;justify-content:space-between;"><strong>${esc(d.diagnosis)}</strong><span class="badge badge-neutral">${esc(d.status)}</span></div>
            <div class="muted">${formatDate(d.date)} • ${esc(d.symptoms)}</div>
            <div style="font-size:0.85rem;margin-top:4px;">Tedavi: ${esc(d.treatment)}</div>
          </div>
        `).join("")}
      </div>
      <div id="dtab-apt" class="dtab-pane hidden">
        ${appts.length === 0 ? `<p class="muted">Randevu kaydı yok.</p>` : appts.map((a) => `
          <div style="padding:8px 0;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;">
            <div><strong>${formatDate(a.date)} ${esc(a.time)}</strong> — ${esc(a.type)}<br><span class="muted">${esc(a.vetName)}</span></div>
            <span class="badge badge-${appointmentBadge(a.status)}">${esc(a.status)}</span>
          </div>
        `).join("")}
      </div>
    `;

    openModal(`${speciesIcon(p.species)} ${p.name} — Hasta Kartı`, html, (body) => {
      body.querySelectorAll(".detail-tab").forEach((tab) => {
        tab.addEventListener("click", () => {
          body.querySelectorAll(".detail-tab").forEach((t) => t.classList.remove("active"));
          body.querySelectorAll(".dtab-pane").forEach((pane) => pane.classList.add("hidden"));
          tab.classList.add("active");
          body.querySelector("#dtab-" + tab.dataset.dtab).classList.remove("hidden");
        });
      });
    });
  }

  function openVaccineForm() {
    const patients = VetStore.getDb().patients;
    const vets = getVets();
    const html = `
      <form id="vaccine-form">
        <div class="form-row">
          <div class="form-group">
            <label>Hayvan</label>
            <select name="patientId" required>
              ${patients.map((p) => `<option value="${esc(p.id)}">${esc(p.name)} (${esc(p.species)})</option>`).join("")}
            </select>
          </div>
          <div class="form-group">
            <label>Aşı Adı</label>
            <input name="name" list="vaccine-options" required placeholder="Kuduz Aşısı..." />
            <datalist id="vaccine-options">
              ${window.VET_COMMON_VACCINES.map((v) => `<option value="${esc(v)}">`).join("")}
            </datalist>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Lot / Seri No</label><input name="lotNo" placeholder="LOT-2026-01" /></div>
          <div class="form-group">
            <label>Uygulayan Hekim</label>
            <select name="vetName">${vets.map((v) => `<option>${esc(v.name)}</option>`).join("")}</select>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Uygulama Tarihi</label><input type="date" name="appliedDate" value="${todayIso()}" required /></div>
          <div class="form-group"><label>Sonraki Doz Tarihi</label><input type="date" name="nextDueDate" value="${addDaysIso(todayIso(), 365)}" required /></div>
        </div>
        <div class="form-group"><label>Notlar</label><input name="notes" placeholder="Opsiyonel klinik notu" /></div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline" id="cancel-modal-btn">İptal</button>
          <button type="submit" class="btn btn-primary">Aşıyı Kaydet</button>
        </div>
      </form>
    `;
    openModal("Yeni Aşı Kaydı", html, (body) => {
      body.querySelector("#cancel-modal-btn").addEventListener("click", closeModal);
      body.querySelector("#vaccine-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const pet = getPatient(fd.get("patientId"));
        const rec = {
          id: VetStore.uid("v"),
          patientId: fd.get("patientId"),
          name: fd.get("name").trim(),
          lotNo: fd.get("lotNo").trim() || "STD-2026",
          appliedDate: fd.get("appliedDate"),
          nextDueDate: fd.get("nextDueDate"),
          vetName: fd.get("vetName"),
          notes: fd.get("notes").trim()
        };
        await VetStore.saveEntity("vaccines", rec, "Aşı", "Aşı Uygulandı", `${pet?.name || "Hasta"} için ${rec.name} kaydedildi.`);
        closeModal();
        toast("Aşı kaydı eklendi.", "success");
        renderCurrentView();
      });
    });
  }

  function openDiseaseForm(diseaseId) {
    const existing = diseaseId ? VetStore.getDb().diseases.find((d) => d.id === diseaseId) : null;
    const patients = VetStore.getDb().patients;
    const vets = getVets();
    const html = `
      <form id="disease-form">
        ${!existing ? `
          <div class="chip-row">
            ${window.VET_COMMON_DISEASES.map((d, idx) => `<button type="button" class="chip-btn" data-dchip="${idx}">${esc(d.name)}</button>`).join("")}
          </div>
        ` : ""}
        <div class="form-row">
          <div class="form-group">
            <label>Hayvan</label>
            <select name="patientId" required>
              ${patients.map((p) => `<option value="${esc(p.id)}" ${existing?.patientId === p.id ? "selected" : ""}>${esc(p.name)} (${esc(p.species)})</option>`).join("")}
            </select>
          </div>
          <div class="form-group">
            <label>Hekim</label>
            <select name="vetName">
              ${vets.map((v) => `<option ${existing?.vetName === v.name ? "selected" : ""}>${esc(v.name)}</option>`).join("")}
            </select>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Teşhis / Hastalık Adı</label><input name="diagnosis" required value="${esc(existing?.diagnosis || "")}" /></div>
          <div class="form-group">
            <label>Şiddet</label>
            <select name="severity">
              ${["Hafif", "Orta", "Kritik"].map((s) => `<option ${existing?.severity === s ? "selected" : ""}>${s}</option>`).join("")}
            </select>
          </div>
        </div>
        <div class="form-group"><label>Belirtiler / Şikayet</label><input name="symptoms" required value="${esc(existing?.symptoms || "")}" /></div>
        <div class="form-group"><label>Tedavi Planı &amp; İlaçlar</label><textarea name="treatment" required>${esc(existing?.treatment || "")}</textarea></div>
        <div class="form-row">
          <div class="form-group"><label>Kontrol Tarihi</label><input type="date" name="followUpDate" value="${esc(existing?.followUpDate || addDaysIso(todayIso(), 7))}" /></div>
          <div class="form-group">
            <label>Durum</label>
            <select name="status">
              ${["Aktif Tedavi", "Kontrol Gerekli", "İyileşti"].map((st) => `<option ${existing?.status === st ? "selected" : ""}>${st}</option>`).join("")}
            </select>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline" id="cancel-modal-btn">İptal</button>
          <button type="submit" class="btn btn-primary">${existing ? "Güncelle" : "Kaydet"}</button>
        </div>
      </form>
    `;

    openModal(existing ? "Tedavi Kaydını Düzenle" : "Yeni Hastalık / Muayene Kaydı", html, (body) => {
      body.querySelector("#cancel-modal-btn").addEventListener("click", closeModal);
      body.querySelectorAll("[data-dchip]").forEach((chip) => {
        chip.addEventListener("click", () => {
          const item = window.VET_COMMON_DISEASES[Number(chip.dataset.dchip)];
          body.querySelector('[name="diagnosis"]').value = item.name;
          body.querySelector('[name="symptoms"]').value = item.symptoms;
        });
      });
      body.querySelector("#disease-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const patientId = fd.get("patientId");
        const pet = getPatient(patientId);
        const status = fd.get("status");
        const rec = {
          id: existing?.id || VetStore.uid("d"),
          patientId,
          date: existing?.date || todayIso(),
          diagnosis: fd.get("diagnosis").trim(),
          symptoms: fd.get("symptoms").trim(),
          severity: fd.get("severity"),
          treatment: fd.get("treatment").trim(),
          followUpDate: fd.get("followUpDate"),
          vetName: fd.get("vetName"),
          status
        };
        await VetStore.saveEntity("diseases", rec, "Hastalık", existing ? "Tedavi Güncellendi" : "Yeni Teşhis", `${pet?.name || "Hasta"}: ${rec.diagnosis} (${status})`);
        if (pet) {
          pet.status = status === "İyileşti" ? "Sağlıklı" : status === "Kontrol Gerekli" ? "Kontrol Gerekli" : "Tedavide";
          await VetStore.persist();
        }
        closeModal();
        toast("Hastalık ve tedavi kaydı kaydedildi.", "success");
        renderCurrentView();
      });
    });
  }

  function openAppointmentForm() {
    const patients = VetStore.getScopedData().patients;
    if (patients.length === 0) {
      toast("Randevu oluşturmak için önce bir hayvan kaydı eklemelisiniz.", "error");
      return;
    }
    const vets = getVets();
    const html = `
      <form id="appt-form">
        <div class="form-row">
          <div class="form-group">
            <label>Hayvan</label>
            <select name="patientId" required>
              ${patients.map((p) => {
                const o = getOwner(p.ownerId);
                return `<option value="${esc(p.id)}">${esc(p.name)} (${esc(o?.name || "Sahip")})</option>`;
              }).join("")}
            </select>
          </div>
          <div class="form-group">
            <label>Veteriner Hekim</label>
            <select name="vetName">
              ${vets.map((v) => `<option>${esc(v.name)}</option>`).join("")}
            </select>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Tarih</label><input type="date" name="date" required value="${todayIso()}" /></div>
          <div class="form-group"><label>Saat</label><input type="time" name="time" required value="11:00" /></div>
        </div>
        <div class="form-group">
          <label>Randevu Türü</label>
          <select name="type">
            <option>Genel Muayene</option>
            <option>Aşı Uygulaması</option>
            <option>Kontrol Muayenesi</option>
            <option>Tedavi &amp; Pansuman</option>
            <option>Acil Müdahale</option>
            <option>Cerrahi / Kısırlaştırma</option>
          </select>
        </div>
        <div class="form-group"><label>Notlar</label><input name="notes" placeholder="Şikayet veya talep notu" /></div>
        <div id="appt-error" class="form-error hidden"></div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline" id="cancel-modal-btn">İptal</button>
          <button type="submit" class="btn btn-primary">Randevu Oluştur</button>
        </div>
      </form>
    `;

    openModal("Yeni Randevu Oluştur", html, (body) => {
      body.querySelector("#cancel-modal-btn").addEventListener("click", closeModal);
      body.querySelector("#appt-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const date = fd.get("date");
        const time = fd.get("time");
        const vetName = fd.get("vetName");

        const conflict = VetStore.getDb().appointments.some(
          (a) => a.date === date && a.time === time && a.vetName === vetName && a.status !== "İptal"
        );
        if (conflict) {
          const errEl = body.querySelector("#appt-error");
          errEl.textContent = `${vetName} için ${formatDate(date)} ${time} saatinde zaten aktif bir randevu var.`;
          errEl.classList.remove("hidden");
          return;
        }

        const patientId = fd.get("patientId");
        const pet = getPatient(patientId);
        const rec = {
          id: VetStore.uid("a"),
          patientId,
          ownerId: pet?.ownerId || "",
          vetName,
          date,
          time,
          type: fd.get("type"),
          status: "Planlandı",
          notes: fd.get("notes").trim()
        };
        await VetStore.saveEntity("appointments", rec, "Klinik", "Yeni Randevu", `${pet?.name || "Hasta"} için ${formatDate(date)} ${time} randevusu oluşturuldu.`);
        closeModal();
        toast("Randevu oluşturuldu.", "success");
        renderCurrentView();
      });
    });
  }

  // ---------------- DYNAMIC BUTTON HANDLERS ----------------
  function bindDynamicActions(root) {
    root.querySelectorAll("[data-open-patient]").forEach((btn) => {
      btn.addEventListener("click", () => openPatientDetail(btn.dataset.openPatient));
    });
    root.querySelectorAll("[data-edit-patient]").forEach((btn) => {
      btn.addEventListener("click", () => openPatientForm(btn.dataset.editPatient));
    });
    root.querySelectorAll("[data-delete-patient]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const p = getPatient(btn.dataset.deletePatient);
        if (confirm(`${p?.name || "Bu hasta"} ve tüm kayıtları silinsin mi?`)) {
          await VetStore.deleteEntity("patients", btn.dataset.deletePatient, "Klinik", "Hasta Silindi", `${p?.name} kaydı silindi.`);
          toast("Hasta silindi.");
          renderCurrentView();
        }
      });
    });

    root.querySelectorAll("[data-renew-vaccine]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const v = VetStore.getDb().vaccines.find((x) => x.id === btn.dataset.renewVaccine);
        if (!v) return;
        const pet = getPatient(v.patientId);
        const isParasite = v.name.toLowerCase().includes("parazit");
        const today = todayIso();
        v.appliedDate = today;
        v.nextDueDate = addDaysIso(today, isParasite ? 90 : 365);
        v.vetName = VetStore.getCurrentUser()?.name || v.vetName;
        VetStore.addLog("Aşı", "Aşı Uygulandı / Yenilendi", `${pet?.name || "Hasta"} — ${v.name} uygulandı. Sonraki: ${formatDate(v.nextDueDate)}`);
        await VetStore.persist();
        toast(`${v.name} uygulandı, sonraki tarih güncellendi.`, "success");
        renderCurrentView();
      });
    });

    root.querySelectorAll("[data-delete-vaccine]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (confirm("Aşı kaydı silinsin mi?")) {
          await VetStore.deleteEntity("vaccines", btn.dataset.deleteVaccine, "Aşı", "Aşı Kaydı Silindi", "Bir aşı kaydı kaldırıldı.");
          toast("Aşı kaydı silindi.");
          renderCurrentView();
        }
      });
    });

    root.querySelectorAll("[data-heal-disease]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const d = VetStore.getDb().diseases.find((x) => x.id === btn.dataset.healDisease);
        if (!d) return;
        const pet = getPatient(d.patientId);
        d.status = "İyileşti";
        if (pet) {
          const stillSick = VetStore.getDb().diseases.some((x) => x.patientId === pet.id && x.id !== d.id && x.status !== "İyileşti");
          if (!stillSick) pet.status = "Sağlıklı";
        }
        VetStore.addLog("Hastalık", "Tedavi Tamamlandı", `${pet?.name || "Hasta"} — ${d.diagnosis} iyileşti olarak işaretlendi.`);
        await VetStore.persist();
        toast("Hasta iyileşti olarak işaretlendi.", "success");
        renderCurrentView();
      });
    });

    root.querySelectorAll("[data-edit-disease]").forEach((btn) => {
      btn.addEventListener("click", () => openDiseaseForm(btn.dataset.editDisease));
    });

    root.querySelectorAll("[data-delete-disease]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (confirm("Hastalık kaydı silinsin mi?")) {
          await VetStore.deleteEntity("diseases", btn.dataset.deleteDisease, "Hastalık", "Hastalık Kaydı Silindi", "Bir hastalık kaydı silindi.");
          toast("Hastalık kaydı silindi.");
          renderCurrentView();
        }
      });
    });

    root.querySelectorAll("[data-appt-status]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const [id, newStatus] = btn.dataset.apptStatus.split("|");
        const appt = VetStore.getDb().appointments.find((a) => a.id === id);
        if (!appt) return;
        const pet = getPatient(appt.patientId);
        const owner = getOwner(appt.ownerId);
        appt.status = newStatus;

        let logAction = "Randevu Güncellendi";
        if (newStatus.includes("Giriş Yapıldı")) logAction = "Hasta Girişi";
        else if (newStatus.includes("Çıkış Yapıldı")) logAction = "Hasta Çıkışı";
        else if (newStatus === "İptal") logAction = "Randevu İptali";

        VetStore.addLog("Klinik", logAction, `${pet?.name || "Hasta"} (${owner?.name || ""}) — ${newStatus}`);
        await VetStore.persist();
        toast(`Randevu durumu: ${newStatus}`, "success");
        renderCurrentView();
      });
    });
  }

  // ---------------- BOOTSTRAP ----------------
  async function bootstrap() {
    await VetStore.init();

    // Auth tab switch
    document.querySelectorAll("[data-auth-tab]").forEach((tab) => {
      tab.addEventListener("click", () => {
        document.querySelectorAll("[data-auth-tab]").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        const mode = tab.dataset.authTab;
        document.getElementById("login-form").classList.toggle("hidden", mode !== "login");
        document.getElementById("register-form").classList.toggle("hidden", mode !== "register");
      });
    });

    // Login
    document.getElementById("login-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const errEl = document.getElementById("login-error");
      errEl.classList.add("hidden");
      const res = await VetStore.login(
        document.getElementById("login-email").value,
        document.getElementById("login-password").value
      );
      if (!res.ok) {
        errEl.textContent = res.error;
        errEl.classList.remove("hidden");
        return;
      }
      toast(`Hoş geldiniz, ${res.user.name}!`, "success");
      renderAppShell();
    });

    // Demo login buttons
    document.querySelectorAll(".demo-login-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const res = await VetStore.login(btn.dataset.email, btn.dataset.pass);
        if (res.ok) {
          toast(`Demo girişi: ${res.user.name}`, "success");
          renderAppShell();
        }
      });
    });

    // Register
    document.getElementById("register-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const errEl = document.getElementById("register-error");
      errEl.classList.add("hidden");
      const res = await VetStore.register({
        name: document.getElementById("reg-name").value,
        email: document.getElementById("reg-email").value,
        phone: document.getElementById("reg-phone").value,
        role: document.getElementById("reg-role").value,
        password: document.getElementById("reg-password").value
      });
      if (!res.ok) {
        errEl.textContent = res.error;
        errEl.classList.remove("hidden");
        return;
      }
      toast("Hesap oluşturuldu ve giriş yapıldı!", "success");
      renderAppShell();
    });

    // Logout
    document.getElementById("logout-btn").addEventListener("click", async () => {
      await VetStore.logout();
      toast("Oturum güvenli şekilde kapatıldı.");
      renderAuthScreen();
    });

    // Sidebar nav
    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.addEventListener("click", () => setView(btn.dataset.view));
    });

    document.getElementById("mobile-menu-btn").addEventListener("click", () => {
      document.getElementById("sidebar").classList.toggle("open");
    });

    document.getElementById("global-search").addEventListener("input", (e) => {
      searchQuery = e.target.value;
      if (activeView === "dashboard" && searchQuery.trim()) {
        setView("patients");
      } else {
        renderCurrentView();
      }
    });

    document.getElementById("quick-new-appointment").addEventListener("click", openAppointmentForm);
    document.getElementById("backup-btn").addEventListener("click", () => {
      VetStore.exportJson();
      toast("Veritabanı yedeği indirildi.", "success");
    });

    document.getElementById("modal-close").addEventListener("click", closeModal);
    document.getElementById("modal-overlay").addEventListener("click", (e) => {
      if (e.target.id === "modal-overlay") closeModal();
    });

    if (VetStore.getCurrentUser()) {
      renderAppShell();
    } else {
      renderAuthScreen();
    }
  }

  document.addEventListener("DOMContentLoaded", bootstrap);
})();
