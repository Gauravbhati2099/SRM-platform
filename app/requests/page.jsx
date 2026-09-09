'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, ClipboardList, Filter, Search } from 'lucide-react';
import PortalNav from '../../src/PortalNav';
import { getRequests, subscribeToRequestUpdates } from '../../src/requestStore';

export default function RequestsPage() {
  const [requests, setRequests] = useState([]);
  const [filter, setFilter] = useState('All');
  const [reference, setReference] = useState('');

  useEffect(() => {
    setRequests(getRequests());
    return subscribeToRequestUpdates((updatedRequest) => {
      setRequests((current) => {
        const exists = current.some((request) => request.id === updatedRequest.id);
        return exists ? current.map((request) => request.id === updatedRequest.id ? { ...request, ...updatedRequest } : request) : [updatedRequest, ...current];
      });
    });
  }, []);
  const visibleRequests = requests.filter((request) => (filter === 'All' || request.status === filter) && (!reference.trim() || request.id.toLowerCase().includes(reference.trim().toLowerCase())));

  return <div className="tracker-page"><PortalNav /><main className="tracker-main"><section className="tracker-heading"><div><p className="eyebrow">REQUEST MANAGEMENT <span /> 02</p><h1>Track your requests.</h1><p>Enter the unique reference shared after submission to find a request and its current status.</p></div><Link className="tracker-new" href="/"><ArrowUpRight size={16} /> New request</Link></section><section className="tracker-lookup"><Search size={17} /><input aria-label="Request reference" value={reference} onChange={(event) => setReference(event.target.value)} placeholder="Enter request number, for example TS-ABC123" /><span>Reference lookup</span></section><section className="tracker-summary" aria-label="Request summary"><article><span>Total requests</span><strong>{requests.length}</strong></article><article><span>Submitted</span><strong>{requests.filter((request) => request.status === 'Submitted').length}</strong></article><article><span>In progress</span><strong>{requests.filter((request) => request.status === 'In progress').length}</strong></article><article><span>Completed</span><strong>{requests.filter((request) => request.status === 'Completed').length}</strong></article></section><section className="tracker-list"><div className="tracker-list__heading"><h2>{reference ? 'Matching requests' : 'My requests'}</h2><label><Filter size={15} /><span className="sr-only">Filter requests</span><select value={filter} onChange={(event) => setFilter(event.target.value)}><option>All</option><option>Submitted</option><option>In progress</option><option>Completed</option><option>Rejected</option></select></label></div>{visibleRequests.length ? <div className="request-table" role="table" aria-label="Service requests"><div className="request-table__row request-table__row--head" role="row"><span>Request</span><span>Reference</span><span>Submitted</span><span>Status</span></div>{visibleRequests.map((request) => <div className="request-table__row" role="row" key={request.id}><div><strong>{request.title}</strong><small>{request.category}{request.demo ? ' · Demo data' : ''}</small></div><span className="request-id">{request.id}</span><time dateTime={request.submittedAt}>{new Date(request.submittedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</time><span className={`request-status request-status--${request.status.toLowerCase().replace(' ', '-')}`}>{request.status}</span></div>)}</div> : <div className="tracker-empty"><ClipboardList size={24} /><h2>{reference ? 'No matching request' : 'No requests yet'}</h2><p>{reference ? 'Check the reference number in your confirmation email and try again.' : 'Submitted forms will appear here with their reference number and current status.'}</p><Link className="tracker-new" href="/"><span>Browse service forms</span> <ArrowUpRight size={16} /></Link></div>}</section></main></div>;
}
