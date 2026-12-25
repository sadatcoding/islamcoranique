// Adhan et iqama programmés sur le téléphone (application Capacitor uniquement).
(() => {
  if (!window.Capacitor?.isNativePlatform()) return;
  const LN = window.Capacitor.Plugins.LocalNotifications;
  if (!LN) return console.error("Plugin LocalNotifications absent.");

  const PRIERES = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];
  const IQAMA_MINUTES = 10; // même délai que sur le site
  const JOURS = 6;          // 60 notifications (limite iOS : 64)
  const android = window.Capacitor.getPlatform() === "android";
  let derniere = null;
  let occupe = false;
  let exactDemande = false;

  function liste() {
    if (!prayerActivated) return [];
    let mois;
    try { mois = JSON.parse(localStorage.getItem("quran-prayer-month")); } catch {}
    if (!mois?.timings) return [];
    const resultat = [];
    for (let j = 0; j < JOURS; j++) {
      const jour = new Date();
      jour.setDate(jour.getDate() + j);
      const cle = [jour.getDate(), jour.getMonth() + 1].map((n) => String(n).padStart(2, "0")).join("-") + "-" + jour.getFullYear();
      const horaires = mois.timings[cle];
      if (!horaires) continue;
      PRIERES.forEach((nom, i) => {
        if (!horaires[nom]) return;
        const [h, m] = horaires[nom].slice(0, 5).split(":").map(Number);
        [false, true].forEach((iqama) => {
          const at = new Date(jour.getFullYear(), jour.getMonth(), jour.getDate(), h, m + (iqama ? IQAMA_MINUTES : 0));
          if (at <= new Date()) return;
          const son = iqama ? "iqama" : "adhan";
          resultat.push({
            id: 1000 + j * 10 + i * 2 + (iqama ? 1 : 0),
            title: (iqama ? "Iqama " : "Adhan ") + nom,
            body: iqama ? `Il est temps pour l’iqama de ${nom}.` : `Il est l’heure de la prière de ${nom}.`,
            schedule: { at, allowWhileIdle: true },
            channelId: `canal_${son}`,
            sound: android ? `${son}.mp3` : `${son}.caf`
          });
        });
      });
    }
    return resultat;
  }

  async function programmer() {
    if (occupe) return;
    const notifications = liste();
    const signature = JSON.stringify(notifications);
    if (signature === derniere) return;
    occupe = true;
    try {
      if (notifications.length) {
        const permission = await LN.requestPermissions();
        if (permission.display !== "granted") return;
        if (android) {
          for (const son of ["adhan", "iqama"]) {
            await LN.createChannel({ id: `canal_${son}`, name: son === "adhan" ? "Adhan" : "Iqama", importance: 5, sound: `${son}.mp3` });
          }
          const exact = await LN.checkExactNotificationSetting();
          if (exact.exact_alarm !== "granted" && !exactDemande) {
            exactDemande = true;
            await LN.changeExactNotificationSetting();
          }
        }
      }
      const attente = (await LN.getPending()).notifications.filter((n) => n.id >= 1000 && n.id < 1100);
      if (attente.length) await LN.cancel({ notifications: attente.map(({ id }) => ({ id })) });
      if (notifications.length) await LN.schedule({ notifications });
      derniere = signature;
    } catch (erreur) {
      console.error("Programmation de l’Adhan :", erreur);
    } finally {
      occupe = false;
    }
  }

  programmer();
  setInterval(programmer, 5000);
})();
