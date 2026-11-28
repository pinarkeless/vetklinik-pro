(function () {
  function isoDateOffset(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  }

  function isoTimestampOffset(hoursOffset) {
    const d = new Date();
    d.setHours(d.getHours() + hoursOffset);
    return d.toISOString();
  }

  window.VET_COMMON_VACCINES = [
    "Kuduz Aşısı",
    "Karma Aşı (DHPPi-L)",
    "Kedi Karma Aşısı (FVRCP)",
    "Lösemi Aşısı (FeLV)",
    "Bronşin (Bordetella)",
    "İç Parazit Uygulaması",
    "Dış Parazit (Pire/Kene)",
    "Mantar Aşısı"
  ];

  window.VET_COMMON_DISEASES = [
    { name: "Üst Solunum Yolu Enfeksiyonu", symptoms: "Hapşırma, burun akıntısı, iştahsızlık" },
    { name: "Gastroenterit / Gastrit", symptoms: "Kusma, ishal, karın hassasiyeti" },
    { name: "Alerjik Dermatit", symptoms: "Kaşıntı, kızarıklık, tüy dökülmesi" },
    { name: "Otitis Eksterna (Kulak İltihabı)", symptoms: "Baş sallama, kulak kaşıntısı ve akıntı" },
    { name: "İdrar Yolu Enfeksiyonu", symptoms: "Sık ve ağrılı idrar yapma" },
    { name: "Parvoviral Enterit", symptoms: "Şiddetli halsizlik, kanlı ishal, ateş" },
    { name: "Göz Enfeksiyonu (Konjonktivit)", symptoms: "Gözlerde sulanma, çapaklanma" }
  ];

  window.createSeedDatabase = function () {
    const today = isoDateOffset(0);
    return {
      version: 1,
      users: [
        {
          id: "u1",
          name: "Dr. Ahmet Yılmaz",
          email: "vet@vetklinik.com",
          password: "123456",
          role: "vet",
          phone: "0532 111 22 33",
          title: "Sorumlu Veteriner Hekim"
        },
        {
          id: "u2",
          name: "Dr. Elif Arslan",
          email: "elif@vetklinik.com",
          password: "123456",
          role: "vet",
          phone: "0533 222 33 44",
          title: "Veteriner Hekim"
        },
        {
          id: "u3",
          name: "Zeynep Kaya",
          email: "asistan@vetklinik.com",
          password: "123456",
          role: "assistant",
          phone: "0534 333 44 55",
          title: "Klinik Asistanı & Resepsiyon"
        },
        {
          id: "u4",
          name: "Mehmet Demir",
          email: "sahip@vetklinik.com",
          password: "123456",
          role: "owner",
          phone: "0535 444 55 66",
          title: "Hayvan Sahibi"
        }
      ],
      owners: [
        { id: "o1", name: "Mehmet Demir", phone: "0535 444 55 66", email: "sahip@vetklinik.com", address: "Kadıköy, İstanbul" },
        { id: "o2", name: "Selin Şahin", phone: "0536 555 66 77", email: "selin@mail.com", address: "Beşiktaş, İstanbul" },
        { id: "o3", name: "Burak Özkan", phone: "0537 666 77 88", email: "burak@mail.com", address: "Üsküdar, İstanbul" },
        { id: "o4", name: "Deniz Acar", phone: "0538 777 88 99", email: "deniz@mail.com", address: "Ataşehir, İstanbul" }
      ],
      patients: [
        {
          id: "p1",
          ownerId: "o1",
          name: "Pamuk",
          species: "Kedi",
          breed: "British Shorthair",
          gender: "Dişi",
          birthDate: "2023-04-12",
          weightKg: 4.2,
          chipNo: "TR900118000451201",
          allergies: "Tavuk proteini hassasiyeti",
          status: "Sağlıklı"
        },
        {
          id: "p2",
          ownerId: "o1",
          name: "Karabaş",
          species: "Köpek",
          breed: "Golden Retriever",
          gender: "Erkek",
          birthDate: "2021-09-05",
          weightKg: 29.5,
          chipNo: "TR900118000451202",
          allergies: "Yok",
          status: "Tedavide"
        },
        {
          id: "p3",
          ownerId: "o2",
          name: "Mırmır",
          species: "Kedi",
          breed: "Tekir",
          gender: "Erkek",
          birthDate: "2024-02-20",
          weightKg: 3.1,
          chipNo: "TR900118000451203",
          allergies: "Yok",
          status: "Sağlıklı"
        },
        {
          id: "p4",
          ownerId: "o3",
          name: "Boncuk",
          species: "Kuş",
          breed: "Muhabbet Kuşu",
          gender: "Dişi",
          birthDate: "2024-06-15",
          weightKg: 0.04,
          chipNo: "Bilezik-8842",
          allergies: "Toz hassasiyeti",
          status: "Kontrol Gerekli"
        },
        {
          id: "p5",
          ownerId: "o4",
          name: "Zeytin",
          species: "Köpek",
          breed: "Poodle",
          gender: "Dişi",
          birthDate: "2022-11-10",
          weightKg: 6.4,
          chipNo: "TR900118000451205",
          allergies: "Pire ısırığı alerjisi",
          status: "Tedavide"
        }
      ],
      vaccines: [
        {
          id: "v1",
          patientId: "p1",
          name: "Kuduz Aşısı",
          lotNo: "RAB-2025-88",
          appliedDate: isoDateOffset(-360),
          nextDueDate: isoDateOffset(5),
          vetName: "Dr. Ahmet Yılmaz",
          notes: "Yıllık rapel zamanı yaklaşıyor."
        },
        {
          id: "v2",
          patientId: "p1",
          name: "Kedi Karma Aşısı (FVRCP)",
          lotNo: "FVR-2026-14",
          appliedDate: isoDateOffset(-90),
          nextDueDate: isoDateOffset(275),
          vetName: "Dr. Ahmet Yılmaz",
          notes: "Sorunsuz uygulandı."
        },
        {
          id: "v3",
          patientId: "p2",
          name: "İç Parazit Uygulaması",
          lotNo: "PAR-2026-03",
          appliedDate: isoDateOffset(-98),
          nextDueDate: isoDateOffset(-8),
          vetName: "Dr. Elif Arslan",
          notes: "3 aylık periyot geçti, acil yenilenmeli."
        },
        {
          id: "v4",
          patientId: "p3",
          name: "Lösemi Aşısı (FeLV)",
          lotNo: "FLV-2026-41",
          appliedDate: isoDateOffset(-358),
          nextDueDate: isoDateOffset(7),
          vetName: "Dr. Ahmet Yılmaz",
          notes: "Hatırlatma SMS gönderilecek."
        },
        {
          id: "v5",
          patientId: "p5",
          name: "Karma Aşı (DHPPi-L)",
          lotNo: "DHP-2026-19",
          appliedDate: isoDateOffset(-45),
          nextDueDate: isoDateOffset(320),
          vetName: "Dr. Elif Arslan",
          notes: "Reaksiyon gözlenmedi."
        }
      ],
      diseases: [
        {
          id: "d1",
          patientId: "p2",
          date: isoDateOffset(-4),
          diagnosis: "Otitis Eksterna (Kulak İltihabı)",
          symptoms: "Sağ kulakta kaşıntı, baş sallama, hafif koku",
          severity: "Orta",
          treatment: "Antiseptik kulak temizleme solüsyonu + antibiyotikli kulak damlası (7 gün, günde 2 kez)",
          followUpDate: isoDateOffset(3),
          vetName: "Dr. Ahmet Yılmaz",
          status: "Aktif Tedavi"
        },
        {
          id: "d2",
          patientId: "p5",
          date: isoDateOffset(-6),
          diagnosis: "Alerjik Dermatit",
          symptoms: "Sırt bölgesinde kızarıklık ve yoğun kaşıntı",
          severity: "Hafif",
          treatment: "Hipoalerjenik diyet + Omega-3 takviyesi + dış parazit koruması",
          followUpDate: isoDateOffset(8),
          vetName: "Dr. Elif Arslan",
          status: "Aktif Tedavi"
        },
        {
          id: "d3",
          patientId: "p4",
          date: isoDateOffset(-12),
          diagnosis: "Üst Solunum Yolu Enfeksiyonu",
          symptoms: "Hafif hırıltı ve kabarma",
          severity: "Orta",
          treatment: "Vitamin takviyesi + sıcak ortam + nebülizasyon",
          followUpDate: today,
          vetName: "Dr. Ahmet Yılmaz",
          status: "Kontrol Gerekli"
        },
        {
          id: "d4",
          patientId: "p1",
          date: isoDateOffset(-45),
          diagnosis: "Gastroenterit / Gastrit",
          symptoms: "2 kez kusma, geçici iştahsızlık",
          severity: "Hafif",
          treatment: "Probiyotik + mide koruyucu + yaş mama diyeti",
          followUpDate: isoDateOffset(-38),
          vetName: "Dr. Elif Arslan",
          status: "İyileşti"
        }
      ],
      appointments: [
        {
          id: "a1",
          patientId: "p1",
          ownerId: "o1",
          vetName: "Dr. Ahmet Yılmaz",
          date: today,
          time: "10:30",
          type: "Aşı Uygulaması",
          status: "Klinikte (Giriş Yapıldı)",
          notes: "Kuduz aşısı rapel randevusu"
        },
        {
          id: "a2",
          patientId: "p4",
          ownerId: "o3",
          vetName: "Dr. Ahmet Yılmaz",
          date: today,
          time: "14:00",
          type: "Kontrol Muayenesi",
          status: "Planlandı",
          notes: "Solunum yolu kontrolü"
        },
        {
          id: "a3",
          patientId: "p2",
          ownerId: "o1",
          vetName: "Dr. Elif Arslan",
          date: isoDateOffset(1),
          time: "11:00",
          type: "Tedavi & Pansuman",
          status: "Planlandı",
          notes: "Kulak muayenesi ve iç parazit yenileme"
        },
        {
          id: "a4",
          patientId: "p3",
          ownerId: "o2",
          vetName: "Dr. Ahmet Yılmaz",
          date: isoDateOffset(-1),
          time: "16:00",
          type: "Genel Muayene",
          status: "Tamamlandı (Çıkış Yapıldı)",
          notes: "Genel check-up tamamlandı"
        }
      ],
      logs: [
        {
          id: "l1",
          timestamp: isoTimestampOffset(-5),
          category: "Oturum",
          action: "Sisteme Giriş",
          actor: "Dr. Ahmet Yılmaz (vet)",
          detail: "Sabah vardiyası oturumu açıldı."
        },
        {
          id: "l2",
          timestamp: isoTimestampOffset(-3),
          category: "Klinik",
          action: "Hasta Girişi",
          actor: "Zeynep Kaya (asistan)",
          detail: "Pamuk (Mehmet Demir) klinik girişi yapıldı."
        },
        {
          id: "l3",
          timestamp: isoTimestampOffset(-20),
          category: "Klinik",
          action: "Hasta Çıkışı",
          actor: "Zeynep Kaya (asistan)",
          detail: "Mırmır (Selin Şahin) muayene sonrası çıkış yaptı."
        }
      ]
    };
  };
})();
