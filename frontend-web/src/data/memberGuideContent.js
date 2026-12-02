// Product-facing help content for the Member Portal User Guide.

const memberGuide = [
  {
    group: 'Member Portal',
    items: [
      {
        key: 'navigation',
        title: 'Portal Navigation & Account',
        path: '/dashboard',
        why: 'Use the consistent left sidebar (or the Menu drawer on mobile) to switch seamlessly between Dashboard, Members, Offline Services, and this User Guide without losing your place.',
        how: [
          'Click any item in the left sidebar on desktop, or tap the "Menu" button at the top on mobile phones.',
          'Use the bottom sidebar actions to return to the public website, reset your password, or log out safely.',
          'Admins and authorized office bearers also see a quick "Admin Panel" shortcut in the sidebar.',
        ],
        tips: [
          'The sidebar keeps your name, member ID, and role visible at the bottom so you always know which account is signed in.',
        ],
      },
      {
        key: 'dashboard',
        title: 'Dashboard & Receipts',
        path: '/dashboard',
        why: "Your personal home page in the portal — everything about your membership, contributions, pending dues, receipts, attendance, and rentals in one place.",
        how: [
          'Your profile sidebar card shows your initials, member ID, gotra, branch, and quick links to edit your profile, change password, or download your Digital ID Card.',
          'Payment Overview and Monthly Contribution Trend visualize your paid vs. pending amounts and year-over-year contributions.',
          'The full-width Payment History table lists every transaction with its reference ID — click "Receipt" on any row to view, print, or save a PDF receipt.',
          'If you have pending dues, click the Pending Amount bar to expand your dues list, select one or more dues, and view details.',
          'My Attendance shows your monthly check-in summary and recent logs.',
          'My Rentals lists any community assets you have rented — click "Receipt" on any rental row to view or print your itemized rental receipt.',
        ],
        tips: [
          'Click "Take a Tour" at the top of the Dashboard for an interactive step-by-step walkthrough.',
          'Check your Login History from Quick Links if you want to verify recent sign-ins to your account.',
        ],
      },
      {
        key: 'member-search',
        title: 'Members Directory',
        path: '/member-search',
        why: 'A directory of every active member in the organization — useful for finding someone\'s contact details, checking their branch or gotra, or looking someone up before an event.',
        how: [
          'Search by name, member ID, or phone number — an exact member ID or phone number gives precise results.',
          'Click "View Full Details" on any card to inspect identity, family, contact, and address details.',
          'Tap a phone number directly on mobile to dial it on your device.',
        ],
        tips: [
          'Only active members appear in this directory.',
        ],
      },
      {
        key: 'services',
        title: 'Offline Services',
        path: '/services',
        why: 'Submit community service requests (such as Marriage Engagement Consent Forms, certificates, or approvals) online and track approval progress without repeated office visits.',
        how: [
          'Browse published services and pick the service you need.',
          'Fill in the attached interactive form (including print-ready Tamil/English templates) and upload any required documents.',
          'Submit your request and track its live status (Submitted → In Progress → Approved/Completed) right from the Offline Services page.',
        ],
        tips: [
          'Mandatory fields and documents are clearly marked before submission so you can complete your request in one go.',
        ],
      },
    ],
  },
];

export default memberGuide;
