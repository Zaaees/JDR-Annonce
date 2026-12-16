const { loadState } = require('../storage/store');
const { parseTimeInput, parisWallTimeToDate } = require('../utils/dates');

/**
 * Route publique en lecture seule : GET /prochain-jdr
 *
 * Renvoie la prochaine séance confirmée (tous serveurs confondus) qui n'est pas encore terminée,
 * pour le widget Android. Seuls ces champs sortent : aucun token, aucun pseudo, aucun ID de joueur.
 *   { titre, debut, fin, jeu, lien }   ou   { titre: null }
 *
 * Les séances sont déjà enregistrées par le bot (state.json, restauré depuis Discord après un
 * redémarrage) : statut « confirmed », date confirmedDateISO et heure time de chaque table.
 */

// Même durée que l'événement Discord natif (cf. bot/scheduledEvents.js)
const SESSION_DURATION_MS = 4 * 60 * 60 * 1000;

/** Date absolue -> "2026-12-20T20:30:00+01:00" à l'heure de Paris */
function toParisISO(date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Paris',
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  }).formatToParts(date);
  const get = type => parts.find(p => p.type === type).value;
  const wallMs = Date.UTC(+get('year'), +get('month') - 1, +get('day'), +get('hour'), +get('minute'), +get('second'));
  const offsetMin = Math.round((wallMs - Math.floor(date.getTime() / 1000) * 1000) / 60000);
  const sign = offsetMin >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMin);
  const off = `${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}:${get('second')}${off}`;
}

/** Lien vers l'annonce Discord de la séance (ping de confirmation, sinon le tableau). */
function sessionLink(guildId, guildData, campaign) {
  const channelId = guildData.channelId;
  const messageId = campaign.lastPingMessageId || guildData.dashboardMessageId;
  if (!/^\d+$/.test(String(guildId)) || !/^\d+$/.test(String(channelId || ''))) return null;
  if (!/^\d+$/.test(String(messageId || ''))) return `https://discord.com/channels/${guildId}/${channelId}`;
  return `https://discord.com/channels/${guildId}/${channelId}/${messageId}`;
}

/**
 * Cherche la prochaine séance non terminée.
 * @param {object} state - état du bot (loadState())
 * @param {number} now - horodatage courant (ms)
 */
function findNextSession(state, now = Date.now()) {
  let best = null;
  for (const [guildId, guildData] of Object.entries(state.guilds || {})) {
    for (const c of guildData.campaigns || []) {
      if (c.status !== 'confirmed' || !c.confirmedDateISO) continue;
      const { hours, minutes } = parseTimeInput(c.time);
      const start = parisWallTimeToDate(c.confirmedDateISO, hours, minutes);
      const end = new Date(start.getTime() + SESSION_DURATION_MS);
      if (Number.isNaN(start.getTime()) || end.getTime() <= now) continue;
      if (!best || start.getTime() < best.start.getTime()) {
        best = { guildId, guildData, campaign: c, start, end };
      }
    }
  }
  if (!best) return { titre: null };
  return {
    titre: best.campaign.title || null,
    debut: toParisISO(best.start),
    fin: toParisISO(best.end),
    jeu: null, // le bot n'enregistre pas le système de jeu
    lien: sessionLink(best.guildId, best.guildData, best.campaign)
  };
}

/**
 * Répond à GET /prochain-jdr. Renvoie true si la requête a été traitée.
 */
function handleNextSessionHttp(req, res) {
  const pathname = (req.url || '').split('?')[0].replace(/\/+$/, '');
  if (pathname !== '/prochain-jdr') return false;

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD', 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ erreur: 'Méthode non autorisée' }));
    return true;
  }

  let body;
  try {
    body = findNextSession(loadState());
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ erreur: 'Lecture impossible' }));
    return true;
  }

  res.writeHead(200, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*'
  });
  res.end(req.method === 'HEAD' ? undefined : JSON.stringify(body));
  return true;
}

module.exports = { handleNextSessionHttp, findNextSession, toParisISO };
