import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import LoginModal from '../LoginModal/LoginModal';
import './CommunityModelSection.css';

const MODEL_NODES = [
  {
    id: 'members',
    label: 'Members & Heritage',
    short: 'Members',
    badge: '1,850+ Families',
    color: '#dc3545',
    soft: '#fef2f2',
    x: 50,
    y: 14,
    route: '/dashboard',
    cta: 'Open Member Portal',
    title: 'Member Directory & Digital ID',
    subtitle: 'Connecting generations across branches & gotras',
    description:
      'Every member family is indexed with their branch, gotra, and verified contact details, complete with downloadable digital ID cards.',
    highlights: [
      'Instant search by Member ID, name, or branch',
      'Digital ID Card generation & QR attendance',
      'Self-service profile updates & family records',
    ],
    metricLabel: 'Active Registry',
    metricValue: '1,850+ Members',
  },
  {
    id: 'membership',
    label: 'Annual Dues & Receipts',
    short: 'Annual Cycle',
    badge: 'Apr 1 – Mar 31',
    color: '#142b55',
    soft: '#eff6ff',
    x: 82,
    y: 32,
    route: '/dashboard',
    cta: 'Open Member Portal',
    title: 'Annual Membership & Receipts',
    subtitle: 'Transparent Apr 1 – Mar 31 contribution cycle',
    description:
      'Track annual membership contributions, pending dues, and instant digital receipts with clear year-by-year records.',
    highlights: [
      'Real-time pending due & payment history',
      'Instant printable & downloadable receipts',
      'Multi-year tracking from 2023 onwards',
    ],
    metricLabel: 'Fiscal Cycle',
    metricValue: 'Apr – Mar',
  },
  {
    id: 'services',
    label: 'Offline Services',
    short: 'Services',
    badge: 'Offline & Digital Forms',
    color: '#0f766e',
    soft: '#f0fdfa',
    x: 82,
    y: 68,
    route: '/services',
    cta: 'Open Offline Services',
    title: 'Offline Services & Community Forms',
    subtitle: 'Bilingual Tamil & English service workflows',
    description:
      'Browse and apply for official Mahasabai offline services such as Marriage Engagement Consent Forms with print-ready Tamil documentation.',
    highlights: [
      'Interactive Tamil & English form templates',
      'Live request status tracker with reference IDs',
      'Print-ready formatted official certificates',
    ],
    metricLabel: 'Workflow',
    metricValue: '100% Tracked',
  },
  {
    id: 'events',
    label: 'Events & Gatherings',
    short: 'Events',
    badge: 'Live Updates',
    color: '#d97706',
    soft: '#fffbeb',
    x: 50,
    y: 86,
    route: '/events',
    cta: 'View Events',
    title: 'Festivals, Sports & Gatherings',
    subtitle: 'Celebrating unity and community spirit',
    description:
      'Stay updated on Mahasabai gatherings, volleyball tournaments, annual general meetings, and live event announcements.',
    highlights: [
      'Upcoming & live event spotlight banners',
      'QR-based member attendance check-in',
      'Photo highlights and community milestones',
    ],
    metricLabel: 'Engagement',
    metricValue: 'Year-Round',
  },
  {
    id: 'rentals',
    label: 'Equipment Rentals',
    short: 'Rentals',
    badge: 'Community Assets',
    color: '#7c3aed',
    soft: '#f5f3ff',
    x: 18,
    y: 68,
    route: '/about',
    cta: 'About PRMCF',
    title: 'Community Asset & Hall Rentals',
    subtitle: 'Fair rates with transparent advance & settlement',
    description:
      'Members and guests can book community utensils and event equipment with clear day/month rates and itemized settlement slips.',
    highlights: [
      'Live inventory availability per item',
      'Advance tracking & automatic balance/refund calc',
      'Itemized rental booking & return receipts',
    ],
    metricLabel: 'Booking',
    metricValue: 'Itemized Billing',
  },
  {
    id: 'governance',
    label: 'Transparent Trust',
    short: 'Governance',
    badge: 'Audited Ledger',
    color: '#059669',
    soft: '#ecfdf5',
    x: 18,
    y: 32,
    route: '/about',
    cta: 'Learn Our Mission',
    title: 'Open & Accountable Governance',
    subtitle: 'Built on trust, heritage, and clarity',
    description:
      'Every rupee collected, expense recorded, and service approved carries a unique reference ID for complete institutional accountability.',
    highlights: [
      'Unique reference IDs on all receipts & expenses',
      'Role-based committee & staff access control',
      'Exportable PDF & Excel audit summaries',
    ],
    metricLabel: 'Accountability',
    metricValue: '100% Referenced',
  },
];

function NodeIcon({ id }) {
  switch (id) {
    case 'members':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case 'membership':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <line x1="2" y1="10" x2="22" y2="10" />
        </svg>
      );
    case 'services':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
        </svg>
      );
    case 'events':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
      );
    case 'rentals':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
          <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
          <line x1="12" y1="22.08" x2="12" y2="12" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <polyline points="9 12 11 14 15 10" />
        </svg>
      );
  }
}

export default function CommunityModelSection() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [activeId, setActiveId] = useState(MODEL_NODES[0].id);
  const [autoPlay, setAutoPlay] = useState(true);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [loginRedirect, setLoginRedirect] = useState(null);

  useEffect(() => {
    if (!autoPlay) return;
    const timer = setInterval(() => {
      setActiveId((prev) => {
        const idx = MODEL_NODES.findIndex((n) => n.id === prev);
        return MODEL_NODES[(idx + 1) % MODEL_NODES.length].id;
      });
    }, 3600);
    return () => clearInterval(timer);
  }, [autoPlay]);

  const activeNode = MODEL_NODES.find((n) => n.id === activeId) || MODEL_NODES[0];

  const handleStageMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const rx = ((e.clientY - rect.top) / rect.height - 0.5) * -6;
    const ry = ((e.clientX - rect.left) / rect.width - 0.5) * 6;
    setTilt({ x: rx, y: ry });
  };

  const handleStageMouseLeave = () => {
    setTilt({ x: 0, y: 0 });
  };

  const selectNode = (id) => {
    setAutoPlay(false);
    setActiveId(id);
  };

  return (
    <section className="cms-section" id="community-model">
      <div className="cms-blob cms-blob--left" aria-hidden="true" />
      <div className="cms-blob cms-blob--right" aria-hidden="true" />

      <div className="cms-inner">
        <div className="cms-header">
          <div className="cms-header-left">
            <span className="cms-eyebrow">Interactive Ecosystem Model</span>
            <h2 className="cms-heading">How PRMCF Connects Our Community</h2>
            <p className="cms-lead">
              Tap or hover any pillar in the interactive model below to see how our Mahasabai brings together members, services, events, and transparent governance.
            </p>
          </div>

          <div className="cms-controls">
            <button
              type="button"
              className={`cms-autoplay-btn ${autoPlay ? 'cms-autoplay-btn--on' : ''}`}
              onClick={() => setAutoPlay((v) => !v)}
              title={autoPlay ? 'Pause auto-explore' : 'Resume auto-explore'}
            >
              <span className="cms-autoplay-dot" />
              {autoPlay ? 'Auto-Exploring' : 'Paused'}
            </button>
          </div>
        </div>

        <div className="cms-grid">
          {/* Left: Interactive Graphical Canvas */}
          <div
            className="cms-stage"
            onMouseMove={handleStageMouseMove}
            onMouseLeave={handleStageMouseLeave}
          >
            <div
              className="cms-stage-canvas"
              style={{
                transform: `perspective(1000px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
              }}
            >
              <div className="cms-network">
                <svg className="cms-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                  <defs>
                    <radialGradient id="cmsHubGlow" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#dc3545" stopOpacity="0.16" />
                      <stop offset="100%" stopColor="#dc3545" stopOpacity="0" />
                    </radialGradient>
                  </defs>

                  <circle cx="50" cy="50" r="36" fill="url(#cmsHubGlow)" />
                  <circle cx="50" cy="50" r="24" className="cms-orbit-ring" />
                  <circle cx="50" cy="50" r="38" className="cms-orbit-ring cms-orbit-ring--outer" />

                  {MODEL_NODES.map((node) => {
                    const isActive = node.id === activeId;
                    return (
                      <g key={node.id}>
                        <line
                          x1="50"
                          y1="50"
                          x2={node.x}
                          y2={node.y}
                          className={`cms-edge ${isActive ? 'cms-edge--active' : ''}`}
                          style={isActive ? { stroke: node.color } : undefined}
                        />
                        {isActive && (
                          <circle r="1.4" fill={node.color} className="cms-pulse-packet">
                            <animateMotion
                              dur="1.6s"
                              repeatCount="indefinite"
                              path={`M 50 50 L ${node.x} ${node.y}`}
                            />
                          </circle>
                        )}
                      </g>
                    );
                  })}
                </svg>

                {/* Center Hub */}
                <div className="cms-hub" style={{ borderColor: activeNode.color }}>
                  <span className="cms-hub-tag">PRMCF</span>
                  <span className="cms-hub-sub">Mahasabai</span>
                </div>

                {/* Interactive Satellite Nodes */}
                {MODEL_NODES.map((node) => {
                  const isActive = node.id === activeId;
                  return (
                    <button
                      key={node.id}
                      type="button"
                      className={`cms-node ${isActive ? 'cms-node--active' : ''}`}
                      style={{
                        left: `${node.x}%`,
                        top: `${node.y}%`,
                        '--node-color': node.color,
                        '--node-soft': node.soft,
                      }}
                      onClick={() => selectNode(node.id)}
                      onMouseEnter={() => selectNode(node.id)}
                      aria-pressed={isActive}
                    >
                      <span className="cms-node-icon">
                        <NodeIcon id={node.id} />
                      </span>
                      <span className="cms-node-label">{node.short}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Live Interactive Inspector Card */}
          <div className="cms-inspector">
            <div
              key={activeNode.id}
              className="cms-detail-card"
              style={{ '--accent': activeNode.color, '--accent-soft': activeNode.soft }}
            >
              <div className="cms-detail-top">
                <span className="cms-detail-icon">
                  <NodeIcon id={activeNode.id} />
                </span>
                <span className="cms-detail-badge">{activeNode.badge}</span>
              </div>

              <h3 className="cms-detail-title">{activeNode.title}</h3>
              <p className="cms-detail-subtitle">{activeNode.subtitle}</p>
              <p className="cms-detail-desc">{activeNode.description}</p>

              <ul className="cms-detail-list">
                {activeNode.highlights.map((h) => (
                  <li key={h}>
                    <span className="cms-check" aria-hidden="true">✓</span>
                    <span>{h}</span>
                  </li>
                ))}
              </ul>

              <div className="cms-detail-footer">
                <div className="cms-metric">
                  <span className="cms-metric-label">{activeNode.metricLabel}</span>
                  <strong className="cms-metric-value">{activeNode.metricValue}</strong>
                </div>
                <button
                  type="button"
                  className="cms-cta-btn"
                  onClick={() => {
                    const needsAuth = activeNode.route === '/dashboard' || activeNode.route === '/services';
                    if (needsAuth && !user) {
                      setAutoPlay(false);
                      setLoginRedirect(activeNode.route);
                    } else {
                      navigate(activeNode.route);
                    }
                  }}
                >
                  {activeNode.cta} →
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
      {loginRedirect && (
        <LoginModal
          redirectTo={loginRedirect}
          onClose={() => setLoginRedirect(null)}
        />
      )}
    </section>
  );
}
