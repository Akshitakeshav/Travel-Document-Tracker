import { useState } from 'react';
import PageHeader from '../components/PageHeader.jsx';
import AdminCompliance from '../components/admin/AdminCompliance.jsx';
import AdminDestinations from '../components/admin/AdminDestinations.jsx';
import AdminOverview from '../components/admin/AdminOverview.jsx';
import AdminReminders from '../components/admin/AdminReminders.jsx';
import AdminSupport from '../components/admin/AdminSupport.jsx';
import AdminUsers from '../components/admin/AdminUsers.jsx';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'users', label: 'Users' },
  { id: 'compliance', label: 'Compliance' },
  { id: 'reminders', label: 'Reminder delivery' },
  { id: 'destinations', label: 'Destinations' },
  { id: 'support', label: 'Support' },
];

export default function AdminPage() {
  const [tab, setTab] = useState('overview');

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Admin panel"
        title="Operations and compliance"
        description="Manage users, review compliance and reminder delivery, enter destination requirements and answer support queries. Admin accounts cannot open travellers' files."
      />

      <div className="tabs" role="tablist" aria-label="Admin sections">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            id={`admin-tab-${item.id}`}
            aria-selected={tab === item.id}
            aria-controls={`admin-panel-${item.id}`}
            className={`tab${tab === item.id ? ' active' : ''}`}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div
        id={`admin-panel-${tab}`}
        role="tabpanel"
        aria-labelledby={`admin-tab-${tab}`}
        className="tab-panel"
      >
        {tab === 'overview' && <AdminOverview />}
        {tab === 'users' && <AdminUsers />}
        {tab === 'compliance' && <AdminCompliance />}
        {tab === 'reminders' && <AdminReminders />}
        {tab === 'destinations' && <AdminDestinations />}
        {tab === 'support' && <AdminSupport />}
      </div>
    </div>
  );
}
