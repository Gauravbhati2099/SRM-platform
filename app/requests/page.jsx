'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, ClipboardList, Filter, Search } from 'lucide-react';
import AuthGate from '../../src/AuthGate';
import PortalNav from '../../src/PortalNav';
import { getRequests, getRequestsFromApi, subscribeToRequestUpdates } from '../../src/requestStore';

const statuses = ['All', 'Submitted', 'In progress', 'Approved', 'Completed', 'Rejected'];
const dateOptions = { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' };

function mergeRequest(current, updatedRequest) {
  const exists = current.some((request) => request.id === updatedRequest.id);
  return exists ? current.map((request) => request.id === updatedRequest.id ? { ...request, ...updatedRequest } : request) : [updatedRequest, ...current];
}

function RequestsTracker() {
  const [requests, setRequests] = useState([]);
  const [filter, setFilter] = useState('All');
  const [reference, setReference] = useState('');

  useEffect(() => {
    setRequests(getRequests());
    getRequestsFromApi().then(setRequests).catch(() => {});
    return subscribeToRequestUpdates((updatedRequest) => setRequests((current) => mergeRequest(current, updatedRequest)));
  }, []);

  const visibleRequests = requests.filter((request) => (filter === 'All' || request.status === filter) && (!reference.trim() || request.id.toLowerCase().includes(reference.trim().toLowerCase())));

  return <div className="tracker-page"><PortalNav /><main className="tracker-main">
    <section className="tracker-heading"><div><p className="eyebrow">REQUEST MANAGEMENT <span /> 02</p><h1>Track your requests.</h1><p>Enter the unique reference shared after submission to find a request and its current status.</p></div><Link className="tracker-new" href="/"><ArrowUpRight size={16} /> New request</Link></section>
    <section className="tracker-lookup"><Search size={17} /><input aria-label="Request reference" value={reference} onChange={(event) => setReference(event.target.value)} placeholder="Enter request number, for example TS-ABC123" /><span>Reference lookup</span></section>
    <section className="tracker-summary" aria-label="Request summary">{['Total requests', 'Submitted', 'In progress', 'Completed'].map((label) => <article key={label}><span>{label}</span><strong>{label === 'Total requests' ? requests.length : requests.filter((request) => request.status === label).length}</strong></article>)}</section>
    <section className="tracker-list"><div className="tracker-list__heading"><h2>{reference ? 'Matching requests' : 'My requests'}</h2><label><Filter size={15} /><span className="sr-only">Filter requests</span><select value={filter} onChange={(event) => setFilter(event.target.value)}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></label></div>
      {visibleRequests.length ? <div className="request-table" role="table" aria-label="Service requests"><div className="request-table__row request-table__row--head" role="row"><span>Request</span><span>Reference</span><span>Submitted</span><span>Status</span></div>{visibleRequests.map((request) => <div className="request-table__row" role="row" key={request.id}><div><Link className="request-table__link" href={`/requests/${encodeURIComponent(request.id)}`}><strong>{request.title}</strong><small>Open request <ArrowUpRight size={12} /></small></Link><small>{request.category}{request.demo ? ' · Demo data' : ''}</small></div><span className="request-id">{request.id}</span><time dateTime={request.submittedAt}>{new Date(request.submittedAt).toLocaleDateString('en-IN', dateOptions)}</time><span className={`request-status request-status--${request.status.toLowerCase().replace(' ', '-')}`}>{request.status}</span></div>)}</div> : <div className="tracker-empty"><ClipboardList size={24} /><h2>{reference ? 'No matching request' : 'No requests yet'}</h2><p>{reference ? 'Check the reference number in your confirmation email and try again.' : 'Submitted forms will appear here with their reference number and current status.'}</p><Link className="tracker-new" href="/"><span>Browse service forms</span> <ArrowUpRight size={16} /></Link></div>}
    </section>
  </main></div>;
}

export default function RequestsPage() {
  return <AuthGate><RequestsTracker /></AuthGate>;
}
