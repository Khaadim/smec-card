import Link from 'next/link';
import { redirect } from 'next/navigation';
import { admin, computeStatus, STATUS_LABELS } from '@/lib/supabase';
import { getAdmin } from '@/lib/auth';
import Icon from './icons';
import CopyButton from './CopyButton';
import { markLinkSent } from './actions';
import { waNumber } from '@/lib/phone';
import { getSite } from '@/lib/settings';

export const dynamic = 'force-dynamic';

export default async function Dashboard() {
  if (!(await getAdmin())) redirect('/admin/login');
  const sb = admin();
  const [{ count: total }, { data: pays }, { data: cards }] = await Promise.all([
    sb.from('members').select('*', { count: 'exact', head: true }),
    sb.from('payments').select('amount, status'),
    sb.from('cards').select('*, members(first_name,last_name,phone)').order('created_at', { ascending: false }).limit(500),
  ]);

  const paid = (pays || []).filter((p) => p.status === 'paid');
  const pending = (pays || []).filter((p) => p.status === 'pending').length;
  const revenue = paid.reduce((s, p) => s + p.amount, 0);
  // Demandes « retrouver ma carte » en attente de traitement
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const { data: logs } = await sb.from('audit_log').select('action, target_id, created_at').in('action', ['card_link_request', 'card_link_sent']).gte('created_at', since).limit(300);
  const lastReq = {}, lastSent = {};
  for (const l of logs || []) {
    const t = l.created_at, tgt = l.target_id, map = l.action === 'card_link_request' ? lastReq : lastSent;
    if (!map[tgt] || t > map[tgt]) map[tgt] = t;
  }
  const pendingIds = Object.keys(lastReq).filter((id) => !lastSent[id] || lastSent[id] < lastReq[id]);
  let linkRequests = [];
  if (pendingIds.length) {
    const { data: ms } = await sb.from('members').select('id, first_name, last_name, phone, cards(token)').in('id', pendingIds);
    linkRequests = ms || [];
  }
  const siteUrl = (await getSite()).siteUrl;

  const rows = (cards || []).map((c) => ({ ...c, st: computeStatus(c) }));
  const count = (s) => rows.filter((r) => r.st === s).length;
  const expired = count('expired');
  const bars = [['active', '#1e9e4f'], ['pending_payment', '#f0a020'], ['expired', '#e04545'], ['revoked', '#333']];
  const max = Math.max(1, rows.length);

  const stats = [
    { label: 'Membres', value: total ?? 0, icon: 'users', c: 'blue', hint: 'inscrits au total' },
    { label: 'Paiements validés', value: paid.length, icon: 'check', c: 'green', hint: 'encaissés' },
    { label: 'En attente', value: pending, icon: 'clock', c: 'orange', hint: 'à confirmer' },
    { label: 'Revenus', value: `${revenue.toLocaleString('fr-FR')} F`, icon: 'trend', c: 'teal', hint: 'FCFA encaissés' },
  ];
  const today = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <div className="dash">
      <header className="dash-head">
        <div>
          <p className="dash-date">{today}</p>
          <h1>Tableau de bord</h1>
          <p className="sub">Vue d'ensemble de SMEC – School of Medicine English Club</p>
        </div>
        <div className="dash-actions">
          <Link className="dash-btn solid" href="/admin/membres/nouveau">+ Nouveau membre</Link>
          <Link className="dash-btn" href="/admin/paiements?s=pending">Paiements à confirmer{pending ? ` (${pending})` : ''}</Link>
        </div>
      </header>

      <section className="dash-kpis">
        {stats.map((k) => (
          <div className="dash-kpi" key={k.label}>
            <div className={`dash-kpi-ic ${k.c}`}><Icon name={k.icon} size={20} /></div>
            <div className="dash-kpi-body">
              <span className="dash-kpi-label">{k.label}</span>
              <b className="dash-kpi-value">{k.value}</b>
              <span className="dash-kpi-hint">{k.hint}</span>
            </div>
          </div>
        ))}
      </section>

      {linkRequests.length > 0 && (
        <section className="dash-card dash-alert">
          <div className="dash-card-head">
            <h2>Demandes de lien de carte <span className="dash-count">{linkRequests.length}</span></h2>
            <p className="sub">Membres qui ont perdu le lien de leur carte. Envoyez-le sur le numéro enregistré, puis marquez la demande comme traitée.</p>
          </div>
          <div className="tablewrap">
            <table>
              <thead><tr><th>Membre</th><th>Téléphone</th><th>Action</th></tr></thead>
              <tbody>
                {linkRequests.map((m) => {
                  const link = `${siteUrl}/carte/${m.cards?.[0]?.token}`;
                  return (
                    <tr key={m.id}>
                      <td><Link className="dash-link" href={`/admin/membres/${m.id}`}>{m.first_name} {m.last_name}</Link></td>
                      <td>{m.phone}</td>
                      <td>
                        <div className="act">
                          <a className="dash-btn sm" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${waNumber(m.phone)}?text=${encodeURIComponent(`Bonjour ${m.first_name}, voici le lien de votre carte de membre SMEC : ${link}`)}`}>WhatsApp</a>
                          <CopyButton label="Copier le lien" text={link} />
                          <form action={markLinkSent}><input type="hidden" name="member_id" value={m.id} /><button className="dash-btn ghost sm">Marquer traité</button></form>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <div className="dash-grid">
        <section className="dash-card">
          <div className="dash-card-head row">
            <h2>Derniers membres</h2>
            <Link className="dash-link" href="/admin/membres">Voir tous →</Link>
          </div>
          <div className="tablewrap">
            <table>
              <thead><tr><th>N° carte</th><th>Nom</th><th>Téléphone</th><th>Statut</th></tr></thead>
              <tbody>
                {rows.slice(0, 8).map((r) => (
                  <tr key={r.id}>
                    <td className="mono">{r.card_number || '—'}</td>
                    <td><Link className="dash-link" href={`/admin/membres/${r.member_id}`}>{r.members.first_name} {r.members.last_name}</Link></td>
                    <td>{r.members.phone}</td>
                    <td><span className={`pill ${r.st}`}>{STATUS_LABELS[r.st]}</span></td>
                  </tr>
                ))}
                {rows.length === 0 && <tr><td colSpan={4} className="empty">Aucun membre pour le moment.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>

        <section className="dash-card">
          <div className="dash-card-head">
            <h2>Répartition des cartes</h2>
            <p className="sub">{rows.length} carte(s) au total</p>
          </div>
          <div className="dash-stack" aria-hidden="true">
            {bars.map(([k, color]) => (
              <i key={k} style={{ width: `${(count(k) / max) * 100}%`, background: color }} />
            ))}
          </div>
          <ul className="dash-legend">
            {bars.map(([k, color]) => (
              <li key={k}>
                <span className="dot" style={{ background: color }} />
                <span className="lbl">{STATUS_LABELS[k]}</span>
                <b>{count(k)}</b>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
