'use client';

import { use, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, CircleAlert, Clock3, Pencil, Send, UserRoundCheck } from 'lucide-react';
import AuthGate, { useCurrentUser } from '../../../src/AuthGate';
import PortalNav from '../../../src/PortalNav';
import { editRequestDetails, getRequestAuditFromApi, getRequestFromApi, getTestUsersFromApi, performApproverAction } from '../../../src/requestStore';

const dateOptions = { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' };
const terminal = new Set(['Approved', 'Rejected', 'Completed']);

function RequestDetail({ params }) {
  const { id } = use(params);
  const user = useCurrentUser();
  const [request, setRequest] = useState(null);
  const [events, setEvents] = useState([]);
  const [agents, setAgents] = useState([]);
  const [remarks, setRemarks] = useState('');
  const [agentId, setAgentId] = useState('');
  const [editing, setEditing] = useState(false);
  const [details, setDetails] = useState({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const isApprover = user?.roles?.includes('approver');
  const canUpdateDetails = user?.permissions?.includes('request:update_status');
  const locked = terminal.has(request?.status);
  const actor = useMemo(() => user && ({ displayName: user.displayName, email: user.email, role: 'approver' }), [user]);

  async function load() {
    try { const [saved, audit] = await Promise.all([getRequestFromApi(id), getRequestAuditFromApi(id)]); setRequest(saved); setDetails(saved.details || {}); setEvents(audit); } catch { setNotice('This request could not be loaded. Ensure the request service is running.'); }
  }
  useEffect(() => { load(); if (isApprover) getTestUsersFromApi().then((users) => setAgents(users.filter((person) => person.roles.includes('agent')))).catch(() => {}); }, [id, isApprover]);
  async function act(action) {
    if (!remarks.trim()) { setNotice('A reason or remark is required for every decision.'); return; }
    setBusy(true); setNotice('');
    try { const agent = agents.find((person) => person.testId === agentId); const saved = await performApproverAction(id, action, { actor, remarks, assignedAgentId: agent?.testId || null, assignedAgentName: agent?.displayName || null }); setRequest(saved); setRemarks(''); setEditing(false); await load(); } catch (error) { setNotice(error.message); } finally { setBusy(false); }
  }
  async function saveEdits() {
    if (!remarks.trim()) { setNotice('Explain why these SAP details were adjusted.'); return; }
    setBusy(true); try { const saved = await editRequestDetails(id, { actor, remarks, details }); setRequest(saved); setEditing(false); setRemarks(''); await load(); } catch (error) { setNotice(error.message); } finally { setBusy(false); }
  }
  if (!request && !notice) return <main className="auth-loading">Loading request...</main>;
  if (!request) return <main className="request-detail-page"><PortalNav /><main className="request-detail-main"><Link href="/requests" className="native-form__back"><ArrowLeft size={16} /> Requests</Link><h1>Request unavailable.</h1><p>{notice}</p></main></main>;
  return <div className="request-detail-page"><PortalNav /><main className="request-detail-main"><Link href="/requests" className="native-form__back"><ArrowLeft size={16} /> All requests</Link><section className="request-detail-heading"><div><p className="eyebrow">REQUEST DETAIL <span /> {request.id}</p><h1>{request.title}</h1><p>Submitted {new Date(request.submittedAt).toLocaleString('en-IN', dateOptions)}</p></div><span className={`request-status request-status--${request.status.toLowerCase()}`}>{request.status}</span></section>
    {locked && <div className="request-lock"><Check size={18} /> This request is finalised. Request data and approver decisions are locked.</div>}
    <div className="request-detail-grid"><section className="request-panel"><div className="request-panel__heading"><div><p className="eyebrow">SAP REQUEST DATA</p><h2>Submitted details</h2></div>{canUpdateDetails && !locked && <button className="text-action" type="button" onClick={() => setEditing(!editing)}><Pencil size={15} /> {editing ? 'Cancel' : 'Adjust SAP details'}</button>}</div>
      <div className="request-fields">{Object.entries(details).map(([key, value]) => <label key={key}><span>{key.replace(/([A-Z])/g, ' $1')}</span>{editing ? <input value={Array.isArray(value) ? value.join(', ') : value ?? ''} onChange={(event) => setDetails((current) => ({ ...current, [key]: event.target.value }))} /> : <strong>{Array.isArray(value) ? value.join(', ') : String(value || '—')}</strong>}</label>)}</div>
      {editing && <button className="tracker-new" type="button" onClick={saveEdits} disabled={busy}><Send size={15} /> Save audited adjustment</button>}</section>
      <aside className="request-panel request-panel--actions"><p className="eyebrow">APPROVAL</p><h2>{isApprover ? 'Take action' : 'Approver decision'}</h2>{isApprover && !locked ? <><label className="action-field"><span>Assign agent (optional)</span><select value={agentId} onChange={(event) => setAgentId(event.target.value)}><option value="">Use default routing</option>{agents.map((agent) => <option key={agent.testId} value={agent.testId}>{agent.displayName}</option>)}</select></label><label className="action-field"><span>Remarks / reason *</span><textarea value={remarks} onChange={(event) => setRemarks(event.target.value)} placeholder="Explain the decision or adjustment" rows={5} /></label><div className="approval-actions"><button type="button" className="approve-button" disabled={busy} onClick={() => act('approve')}><Check size={16} /> Approve</button><button type="button" className="reject-button" disabled={busy} onClick={() => act('reject')}><CircleAlert size={16} /> Reject</button></div></> : <p className="muted-copy">{request.approvalRemark || 'Awaiting an approver decision.'}</p>}<p className="assignment"><UserRoundCheck size={16} /> {request.assignedAgentName ? `Assigned to ${request.assignedAgentName}` : 'Default agent routing'}</p></aside></div>
    {notice && <p className="request-notice" role="alert">{notice}</p>}
    <section className="request-panel timeline-panel"><div className="request-panel__heading"><div><p className="eyebrow">AUDIT TIMELINE</p><h2>Conversation & changes</h2></div><Clock3 size={18} /></div><div className="timeline">{events.length ? events.map((event) => <article className="timeline-event" key={event.eventId}><span className="timeline-event__avatar">{(event.actorName || event.actorUserId || 'S').slice(0, 1)}</span><div><strong>{event.actorName || event.actorUserId || 'System'} <small>{event.actorRole}</small></strong><p>{event.remarks || event.action.replaceAll('.', ' ')}</p>{Object.keys(event.changes || {}).length > 0 && <pre>{Object.entries(event.changes).map(([field, change]) => `${field}: ${typeof change === 'object' ? `${change.from || '—'} → ${change.to || '—'}` : change}`).join('\n')}</pre>}<time>{new Date(event.timestamp).toLocaleString('en-IN', dateOptions)}</time></div></article>) : <p className="muted-copy">The audit trail will appear here as actions are taken.</p>}</div></section>
  </main></div>;
}

export default function RequestDetailPage({ params }) { return <AuthGate><RequestDetail params={params} /></AuthGate>; }
