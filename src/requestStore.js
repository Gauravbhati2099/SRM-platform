const STORAGE_KEY = 'orbitdesk-service-requests';
const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

const DEMO_REQUESTS = [
  { id: 'TS-F01-2401', title: 'SAP User Creation Request Form', category: 'SAP', status: 'Completed', submittedAt: '2026-08-04T09:15:00.000Z', completedAt: '2026-08-04T14:45:00.000Z', durationHours: 5.5, demo: true },
  { id: 'TS-F01-2402', title: 'SAP User Creation Request Form', category: 'SAP', status: 'In progress', submittedAt: '2026-08-26T11:20:00.000Z', demo: true },
  { id: 'TS-F02-2403', title: 'SAP User Master Data Change Request Form', category: 'SAP', status: 'Completed', submittedAt: '2026-08-07T07:40:00.000Z', completedAt: '2026-08-08T10:10:00.000Z', durationHours: 26.5, demo: true },
  { id: 'TS-F03-2404', title: 'SAP Customer Add Request Form', category: 'SAP', status: 'Submitted', submittedAt: '2026-08-29T13:05:00.000Z', demo: true },
  { id: 'TS-F03-2405', title: 'SAP Customer Add Request Form', category: 'SAP', status: 'Rejected', submittedAt: '2026-08-12T08:30:00.000Z', completedAt: '2026-08-13T09:00:00.000Z', durationHours: 24.5, rejectionReason: 'Duplicate customer check required', demo: true },
  { id: 'TS-F04-2406', title: 'SAP Authorization Issue / Access Error Request Form', category: 'SAP', status: 'Completed', submittedAt: '2026-08-18T15:10:00.000Z', completedAt: '2026-08-18T17:25:00.000Z', durationHours: 2.25, demo: true },
  { id: 'TS-F05-2407', title: 'SAP Employee Exit / User Deactivation & Replacement Form', category: 'SAP', status: 'In progress', submittedAt: '2026-08-25T06:45:00.000Z', demo: true },
  { id: 'TS-F06-2408', title: 'SAP User Account Support Request Form', category: 'SAP', status: 'Completed', submittedAt: '2026-08-21T10:00:00.000Z', completedAt: '2026-08-21T11:15:00.000Z', durationHours: 1.25, demo: true },
  { id: 'TS-F07-2409', title: 'SAP Temporary / Emergency Access Request Form', category: 'SAP', status: 'Rejected', submittedAt: '2026-08-23T18:30:00.000Z', completedAt: '2026-08-23T19:05:00.000Z', durationHours: 0.58, rejectionReason: 'Approver confirmation missing', demo: true },
  { id: 'TS-F08-2410', title: 'SAP Periodic User Access Review / Revalidation Form', category: 'SAP', status: 'Submitted', submittedAt: '2026-08-30T09:00:00.000Z', demo: true },
  { id: 'TS-F09-2411', title: 'SAP Material Add Request Form', category: 'SAP', status: 'Completed', submittedAt: '2026-08-11T12:15:00.000Z', completedAt: '2026-08-14T08:45:00.000Z', durationHours: 68.5, demo: true },
  { id: 'TS-F10-2412', title: 'SAP Vendor Add Request Form', category: 'SAP', status: 'In progress', submittedAt: '2026-08-28T07:20:00.000Z', demo: true },
];

export function getRequests() {
  if (typeof window === 'undefined') return [];
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    const requests = stored ? JSON.parse(stored) : [];
    const existingIds = new Set(requests.map((request) => request.id));
    const missingDemoRequests = DEMO_REQUESTS.filter((request) => !existingIds.has(request.id));
    if (missingDemoRequests.length) window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...requests, ...missingDemoRequests]));
    return [...requests, ...missingDemoRequests];
  } catch {
    return [];
  }
}

export function saveRequest(request) {
  if (typeof window === 'undefined') return request;
  const requests = [request, ...getRequests()];
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(requests));
  return request;
}

export async function getRequestsFromApi() {
  const response = await fetch(`${API_URL}/api/requests`, { cache: 'no-store' });
  if (!response.ok) throw new Error('Request service unavailable');
  return response.json();
}

export async function getRequestFromApi(id) {
  const response = await fetch(`${API_URL}/api/requests/${encodeURIComponent(id)}`, { cache: 'no-store' });
  if (!response.ok) throw new Error('Request not found');
  return response.json();
}

export async function getRequestAuditFromApi(id) {
  const response = await fetch(`${API_URL}/api/requests/${encodeURIComponent(id)}/audit`, { cache: 'no-store' });
  if (!response.ok) throw new Error('Request history unavailable');
  return response.json();
}

export async function createRequestFromApi(request) {
  const response = await fetch(`${API_URL}/api/requests`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(request) });
  if (!response.ok) throw new Error('Could not submit request');
  return response.json();
}

export async function performApproverAction(id, action, payload) {
  const response = await fetch(`${API_URL}/api/requests/${encodeURIComponent(id)}/${action}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.detail || 'Action could not be saved');
  return data;
}

export async function editRequestDetails(id, payload) {
  const response = await fetch(`${API_URL}/api/requests/${encodeURIComponent(id)}/details`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.detail || 'Changes could not be saved');
  return data;
}

export async function getUserFromApi(testId) {
  const identityApiUrl = process.env.NEXT_PUBLIC_IDENTITY_API_URL || 'http://localhost:8001';
  const response = await fetch(`${identityApiUrl}/api/identity/users/${encodeURIComponent(testId)}`, { cache: 'no-store' });
  if (!response.ok) throw new Error('Identity service unavailable');
  return response.json();
}

export async function getUserByEmailFromApi(email) {
  const identityApiUrl = process.env.NEXT_PUBLIC_IDENTITY_API_URL || 'http://localhost:8001';
  const response = await fetch(`${identityApiUrl}/api/identity/user-by-email?email=${encodeURIComponent(email)}`, { cache: 'no-store' });
  if (!response.ok) throw new Error('Identity profile unavailable');
  return response.json();
}

export async function getTestUsersFromApi() {
  const identityApiUrl = process.env.NEXT_PUBLIC_IDENTITY_API_URL || 'http://localhost:8001';
  const response = await fetch(`${identityApiUrl}/api/identity/test-users`, { cache: 'no-store' });
  if (!response.ok) throw new Error('Test users unavailable');
  return response.json();
}

export async function getServiceHealth() {
  const services = [
    ['request-service', `${API_URL}/health/ready`],
    ['identity-service', `${process.env.NEXT_PUBLIC_IDENTITY_API_URL || 'http://localhost:8001'}/health/ready`],
  ];
  return Promise.all(services.map(async ([name, url]) => {
    try {
      const response = await fetch(url, { cache: 'no-store' });
      return { name, healthy: response.ok };
    } catch {
      return { name, healthy: false };
    }
  }));
}

export function subscribeToRequestUpdates(onRequest) {
  if (typeof window === 'undefined' || !window.WebSocket) return () => {};
  const socketUrl = API_URL.replace(/^http/, 'ws') + '/ws/requests';
  const socket = new window.WebSocket(socketUrl);
  socket.onmessage = (event) => {
    try {
      const message = JSON.parse(event.data);
      if (message.request) onRequest(message.request);
    } catch {
      // Ignore malformed events and keep the tracker usable.
    }
  };
  return () => socket.close();
}
