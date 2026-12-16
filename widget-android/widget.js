// Prochaine séance de JDR, lue sur la route publique du bot d'annonces.
const URL_BOT = "https://jdr-annonce-1.onrender.com/prochain-jdr";
const M = Modifier, P = ColorProvider, { Normal, SemiBold, Bold } = FontWeight, middle = Alignment.CenterVertically;
const K = { ground: P("#1A1520", "#120E16"), ink: P("#EFE6D6", "#EFE6D6"), soft: P("#C4B8A6", "#B9AE9E"), muted: P("#A89C8C", "#9C9284"), box: P("#3A3044", "#2E2636"), accent: P("#C9A45C", "#C9A45C"), track: P("#3A3044", "#2E2636") };
const DIE = ["#8E6F35", "#C9A45C", "#EBD39A"];   // le d20 : face sombre, facettes, face du dessus
const HOUR = 3600000, DAY = 86400000;

// SYSTEM, from parts.js, as it is
const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 && size < 20 ? { lineHeight: size * 1.3 } : {}), ...more });
const heroSize = (value, room, most = 34) => [48, 34, 28].find(s => s <= most && [...String(value)].reduce((w, c) => w + (/[a-z .,:]/.test(c) ? 0.52 : c > '⹿' ? 1 : 0.6), 0) * s <= room * 0.92) ?? 20;
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
const disc = (icon, says, onClick, fill, ink, m = M, size = 40, enabled = true) => FilledIconButton(m.size(size), { onClick, enabled, colors: IconButtonDefaults.filledIconButtonColors({ containerColor: fill, contentColor: ink }) }, Icon(icon, M.size(20), { bold: true, contentDescription: says }));

// DATES, from start.js, as they are
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const daysUntil = (when, now, zone) => dayOf(when, zone) - dayOf(now, zone);

// Le d20, vu de face : un hexagone, ses facettes du haut, la face du dessus.
const D20 = [[0, "M24 3L42 13.5L42 34.5L24 45L6 34.5L6 13.5Z"], [1, "M6 13.5L24 3L42 13.5L35 32L13 32Z"], [2, "M24 12L35 32L13 32Z"]];
const die = s => Canvas(M.size(s), { viewport: [48, 48] }, d => D20.forEach(([t, p]) => d.drawPath({ path: Path(p), color: DIE[t] })));

const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
const hm = (ms, zone) => { const p = {}; for (const { type, value } of formatOf("fr-FR", { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(ms))) p[type] = value; return p.hour + "h" + p.minute; };
const dateOf = (ms, zone, long) => cap(formatOf("fr-FR", { timeZone: zone, weekday: long ? "long" : "short", day: "numeric", month: "short" }).format(new Date(ms)));
const ago = ms => ms < 2 * HOUR ? Math.round(ms / 60000) + " min" : ms < 2 * DAY ? Math.round(ms / HOUR) + " h" : Math.round(ms / DAY) + " j";

widget = {
  initialState: { s: null, ok: 0 },
  refreshMinutes: 30,
  async load(ctx) {
    const r = await fetch(URL_BOT, { headers: { Accept: "application/json" } });
    if (!r.ok) throw new Error("Le bot répond " + r.status);
    const j = await r.json();
    if (!j || typeof j !== "object" || !("titre" in j)) throw new Error("Réponse inattendue");
    if (!j.titre) ctx.state.s = null;
    else {
      const debut = Date.parse(j.debut), fin = j.fin ? Date.parse(j.fin) : debut + 4 * HOUR;
      if (isNaN(debut)) throw new Error("Date illisible");
      const lien = typeof j.lien === "string" && j.lien.startsWith("https://discord.com/") ? j.lien : null;
      ctx.state.s = { titre: String(j.titre).slice(0, 120), debut, fin: isNaN(fin) ? debut + 4 * HOUR : fin, jeu: j.jeu ? String(j.jeu).slice(0, 60) : null, lien };
    }
    ctx.state.ok = ctx.now;
  },
  actions: { async refresh(ctx) { await widget.load(ctx); } },
  timeline(ctx) {
    const s = ctx.state.s, t = midnights(ctx.now, 3);
    if (s) for (const at of [s.debut, s.fin]) if (at > ctx.now && at < ctx.now + 3 * DAY) t.push({ at: at + 1000, state: {} });
    return t.sort((a, b) => a.at - b.at);
  },
  render(ctx) {
    const W = ctx.width, H = ctx.height, f = ctx.size, E = edge(ctx), z = ctx.timeZone, now = ctx.now;
    const s = ctx.state.s && now < ctx.state.s.fin ? ctx.state.s : null;
    const n = s ? daysUntil(s.debut, now, z) : 0;
    const phase = !s ? (ctx.state.ok ? "none" : "wait") : now >= s.debut ? "on" : n <= 0 ? "today" : "days";
    const wide = f === "wide" || f === "large", flat = H < 160, small = f === "small";
    const stale = ctx.state.ok && now - ctx.state.ok > 2 * 30 * 60000 ? " · il y a " + ago(now - ctx.state.ok) : "";
    const label = (phase === "today" ? "Commence dans" : phase === "on" ? "Séance" : "Prochaine séance") + (W >= 300 ? stale : "");
    const wds = Math.max(40, Math.min(H - 2 * E - 48, 96, W * 0.2)), textW = (f === "wide" && !flat ? W - 2 * E - wds - 16 : W - 2 * E), roomy = textW >= 240, brief = small || textW < 180;
    const most = H < (small ? 240 : 180) ? 28 : 34;

    // Le délai, en gros.
    const heroText = phase === "days" ? (n === 1 ? "demain" : "dans " + n + " j") : phase === "on" ? "En cours" : phase === "none" ? "Aucune séance annoncée" : "En attente";
    const hero = phase === "today"
      ? Chronometer({ base: s.debut, countDown: true, color: K.ink, fontSize: [34, 28, 20].find(x => x <= most && 7 * 0.62 * x <= textW * 0.92) ?? 20, fontWeight: Bold })
      : phase === "none" || phase === "wait"
        ? say(heroText, textW >= 300 ? 28 : 20, Bold, K.ink, M, { maxLines: 3 })
        : say(heroText, heroSize(heroText, textW, most), Bold, K.ink);
    const compact = small && H < 190;
    const wd = cap(formatOf("fr-FR", { timeZone: z, weekday: "short" }).format(new Date(s?.debut ?? now)));
    const when = s ? (phase === "on" ? "Jusqu'à " + hm(s.fin, z) : brief ? (phase === "today" ? "À " : wd + " ") + hm(s.debut, z) : dateOf(s.debut, z, roomy) + " · " + hm(s.debut, z)) + (s.jeu && roomy ? " · " + s.jeu : "") : null;
    const ts = roomy ? 17 : 15, title = s ? say(s.titre, ts, SemiBold, K.ink, M, { maxLines: 2, autoSize: TextAutoSize.StepBased({ minFontSize: 11, maxFontSize: ts }) }) : null;
    const info = m => Column(m, { verticalArrangement: Arrangement.spacedBy(compact ? 2 : 4) }, hero, s && !compact ? Spacer(M.height(2)) : null, title, when ? say(when, roomy ? 15 : 13, Normal, K.soft, M, { maxLines: 2 }) : null);
    const refresh = disc("arrowClockwise", "Rafraîchir", action("refresh"), K.box, K.ink);
    const head = (m, withDie) => Row(m.fillMaxWidth(), { verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(10) },
      withDie ? die(36) : null, say(W < 250 ? label.split(" · ")[0] : label, 15, Normal, K.soft, M.weight(1), { maxLines: 2 }), refresh);
    const root = content => Surface({ color: K.ground, contentColor: K.ink, onClick: s?.lien ? openUrl(s.lien) : null }, content);

    // Les 14 jours à venir, le jour de la séance en or.
    const today = dayOf(now, z), sd = s ? dayOf(s.debut, z) : NaN;
    const days14 = (m, cols) => Dots(m.semantics({ contentDescription: s ? heroText : "Aucune séance" }), { data: Array.from({ length: 14 }, (_, i) => (today + i === sd ? 1 : 0)), columns: cols, gap: 0.3, shape: "circle", color: K.accent, empty: K.track, today: 0 });
    const strip = cols => Column(M.fillMaxWidth().padding({ top: 16 }), { verticalArrangement: Arrangement.spacedBy(8) },
      say(cols === 7 ? "14 jours" : "Les 14 prochains jours", 13, Normal, K.muted), days14(M.fillMaxWidth(), cols));

    if (flat) return root(Row(M.fillMaxSize().padding({ horizontal: E, vertical: 12 }), { verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(12) },
      die(Math.min(H - 24, 56)), Column(M.weight(1), { verticalArrangement: Arrangement.spacedBy(2) }, hero, title), refresh));

    if (f === "wide") {
      const cal = H >= 190 && W >= 330;
      return root(Row(M.fillMaxSize().padding(E), { horizontalArrangement: Arrangement.spacedBy(16) },
        Column(M.weight(1).fillMaxHeight(), H >= 180 ? say(label, 15, Normal, K.soft, M, { maxLines: 2 }) : null, Spacer(M.weight(1)), info(M),
          cal ? Spacer(M.height(10)) : null, cal ? days14(M.fillMaxWidth(), 14) : null),
        Column(M.fillMaxHeight(), { horizontalAlignment: Alignment.End }, refresh, Spacer(M.weight(1)), die(wds))));
    }

    if (small || W < 250) {
      const top = small ? 40 : Math.max(40, Math.min(W - 2 * E - 52, H - 2 * E - 230, 96)), cal = !small && H >= 400;
      return root(Column(M.fillMaxSize().padding(E),
        Row(M.fillMaxWidth(), { verticalAlignment: Alignment.Top }, die(top), Spacer(M.weight(1)), refresh),
        Spacer(M.weight(1)), (!small || H >= 230) ? say(label, small ? 13 : 15, Normal, K.soft, M.padding({ bottom: 4 }), { maxLines: 2 }) : null, info(M), cal ? strip(7) : null));
    }

    // tall et large : le dé prend la hauteur libre, puis le délai, la table et la date.
    const xl = f === "large" && H >= 360, textH = (W < 250 ? 64 : 48) + 12 + most * 1.25 + (s ? 6 + 2 * 22 + 4 + 2 * 18 : 3 * 24) + (xl ? 60 : 0);
    const ds = Math.min(W - 2 * E, H - 2 * E - textH - 16, wide ? 132 : 120);
    return root(Column(M.fillMaxSize().padding(E), head(M, false),
      ds >= 40 ? Box(M.weight(1).fillMaxWidth(), { contentAlignment: Alignment.CenterStart }, die(ds)) : Spacer(M.weight(1)),
      info(M), xl ? strip(14) : null));
  },
};
