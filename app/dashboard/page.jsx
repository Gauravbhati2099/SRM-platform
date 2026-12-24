'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Clock3, FileCheck2, FileClock, FileX2 } from 'lucide-react';
import AuthGate from '../../src/AuthGate';
import PortalNav from '../../src/PortalNav';
import { getRequests, getRequestsFromApi, subscribeToRequestUpdates } from '../../src/requestStore';

const formNames = ['SAP User Creation', 'Customer Add', 'Vendor Add', 'Material Add', 'User Data Change', 'Authorization Issue', 'Employee Exit', 'Account Support', 'Emergency Access', 'Access Review'];
const statuses = ['Submitted', 'In progress', 'Approved', 'Completed', 'Rejected'];

function BarChart({ values, labels }) {
  const maximum = Math.max(...values, 1);
  return <div className="metric-bars" aria-label="Requests by form">{values.map((value, index) => <div className="metric-bars__item" key={labels[index]}><div className="metric-bars__track"><span style={{ height: `${Math.max(value / maximum * 100, value ? 9 : 2)}%` }} title={`${value} requests`} /></div><strong>{value}</strong><small>{labels[index]}</small></div>)}</div>;
}

function DashboardContent() {
  const [requests, setRequests] = useState([]);
  useEffect(() => {
    setRequests(getRequests());
    getRequestsFromApi().then(setRequests).catch(() => {});
    return subscribeToRequestUpdates((updatedRequest) => setRequests((current) => current.some((request) => request.id === updatedRequest.id) ? current.map((request) => request.id === updatedRequest.id ? { ...request, ...updatedRequest } : request) : [updatedRequest, ...current]));
  }, []);
  const statusCounts = statuses.map((status) => requests.filter((request) => request.status === status).length);
  const formCounts = formNames.map((name) => requests.filter((request) => request.title.toLowerCase().includes(name.toLowerCase())).length);
  const completed = requests.filter((request) => request.completedAt && request.durationHours != null);
  const averageHours = completed.length ? completed.reduce((total, request) => total + Number(request.durationHours), 0) / completed.length : 0;
  const completionRate = requests.length ? Math.round(requests.filter((request) => request.status === 'Completed').length / requests.length * 100) : 0;

  return <div className="analytics-page"><PortalNav /><main className="analytics-main"><section className="analytics-heading"><div><p className="eyebrow">SERVICE ANALYTICS <span /> 03</p><h1>Request dashboard.</h1><p>Monitor volume, status, and completion performance across your service forms.</p></div><Link className="tracker-new" href="/requests"><FileClock size={16} /> Track a request</Link></section><section className="analytics-kpis"><article><span>Total requests</span><strong>{requests.length}</strong><small>All recorded submissions</small></article><article><span>Completion rate</span><strong>{completionRate}%</strong><small>Completed requests</small></article><article><span>Average completion</span><strong>{averageHours ? `${averageHours.toFixed(1)}h` : '—'}</strong><small>{completed.length ? 'Based on completed requests' : 'Waiting for completion data'}</small></article><article><span>Active requests</span><strong>{statusCounts[0] + statusCounts[1]}</strong><small>Submitted or in progress</small></article></section><section className="analytics-grid"><article className="chart-panel chart-panel--wide"><div className="chart-panel__heading"><div><p className="eyebrow">FORM VOLUME <span /></p><h2>Requests by form</h2></div><span>{requests.length} total</span></div><BarChart values={formCounts} labels={formNames} /></article><article className="chart-panel"><div className="chart-panel__heading"><div><p className="eyebrow">STATUS MIX <span /></p><h2>Request status</h2></div></div><div className="status-chart">{statuses.map((status, index) => <div className="status-chart__row" key={status}><span><i className={`status-dot status-dot--${status.toLowerCase().replace(' ', '-')}`} />{status}</span><strong>{statusCounts[index]}</strong><div><b style={{ width: `${requests.length ? statusCounts[index] / requests.length * 100 : 0}%` }} /></div></div>)}</div></article><article className="chart-panel"><div className="chart-panel__heading"><div><p className="eyebrow">COMPLETION TIME <span /></p><h2>How long requests take</h2></div><Clock3 size={18} /></div><div className="duration-empty"><Clock3 size={28} /><strong>{averageHours ? `${averageHours.toFixed(1)} hours` : 'No completed requests yet'}</strong><p>Completion timing appears after IT Operations marks a request complete.</p></div></article></section><section className="analytics-note"><FileCheck2 size={20} /><div><strong>Reference-led tracking</strong><p>Every successful submission receives a unique request number. Use it in Request Tracker or the confirmation email to find the request later.</p></div><FileX2 size={20} /></section></main></div>;
}

export default function DashboardPage() {
  return <AuthGate><DashboardContent /></AuthGate>;
}
