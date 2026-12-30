export interface TourStep {
  id: string
  selector: string
  title: string
  description: string
  placement?: 'top' | 'bottom' | 'left' | 'right' | 'center'
}

export interface PageTourDefinition {
  key: string
  label: string
  steps: TourStep[]
}

export const WELCOME_TOUR_KEY = 'welcome'

export function tourKeyForPath(pathname: string): string | null {
  const clean = pathname.replace(/\/+$/, '') || '/'
  if (clean === '/') return 'home'
  if (clean === '/start') return 'start'
  if (clean === '/publications') return 'publications'
  if (clean === '/departments' || clean.startsWith('/departments/')) return 'departments'
  if (clean === '/executives') return 'executives'
  if (clean === '/voting') return 'voting'
  if (clean === '/showcase') return 'showcase'
  if (clean === '/voice') return 'voice'
  if (clean === '/alert' || clean === '/scams') return 'alert'
  if (clean === '/tutorials' || clean.startsWith('/tutorials/')) return 'tutorials'
  if (clean === '/blog' || clean.startsWith('/blog/')) return 'blog'
  if (clean === '/account') return 'account'
  if (clean === '/control') return 'control'
  if (clean === '/alumni') return 'alumni'
  if (clean === '/leadership/staff' || clean.startsWith('/leadership/staff/')) return 'staff'
  if (clean === '/leadership/students' || clean.startsWith('/leadership/students/')) return 'leaders'
  if (clean === '/constitution') return 'constitution'
  return null
}

export function getWelcomeTour(authenticated: boolean): PageTourDefinition {
  if (authenticated) {
    return {
      key: WELCOME_TOUR_KEY,
      label: 'Welcome to BASSA Hub',
      steps: [
        {
          id: 'welcome-hero',
          selector: '[data-tour="hero-cta"]',
          title: 'Welcome to BASSA Hub',
          description:
            'Your all-in-one Faculty workspace for registration guides, student voice, elections, public notices, and student apps.',
          placement: 'left',
        },
        {
          id: 'welcome-nav',
          selector: '[data-tour="desktop-nav"], [data-tour="mobile-nav-bar"]',
          title: 'Workspace Navigation',
          description:
            'Use this sidebar to jump between Departments, Public Info, Student Voice, Voting, Apps & Creatives, and Search.',
          placement: 'right',
        },
        {
          id: 'welcome-notif',
          selector: '[data-tour="notifications"]',
          title: 'Live Public Notifications',
          description:
            'Official school circulars, posters, and announcements push here in real time so you never miss a campus update.',
          placement: 'right',
        },
        {
          id: 'welcome-account',
          selector: '[data-tour="account-link"], [data-tour="mobile-nav-bar"]',
          title: 'Your Profile & Theme',
          description:
            'Switch between Light and Dark themes, open your profile cover & posts, or replay any page tour from here anytime.',
          placement: 'right',
        },
      ],
    }
  }

  return {
    key: WELCOME_TOUR_KEY,
    label: 'Welcome to BASSA',
    steps: [
      {
        id: 'guest-hero',
        selector: '[data-tour="hero-cta"]',
        title: 'Welcome to BASSA',
        description:
          'Log in with your UAT Matric Number to unlock Departments, Voting Portal, Student Voice, Guides, and your Profile.',
        placement: 'left',
      },
      {
        id: 'guest-nav',
        selector: '[data-tour="top-header"]',
        title: 'Public Navigation & Live Alerts',
        description:
          'Browse Public Information, check Safety Alert to report issues anonymously, toggle Light/Dark mode, or log in here.',
        placement: 'bottom',
      },
      {
        id: 'guest-support',
        selector: '[data-tour="whatsapp-support"]',
        title: 'Quick Welfare & Group Help',
        description:
          'Need help fast? Tap WhatsApp Support anytime to join the official Faculty group or message the Director of Welfare.',
        placement: 'top',
      },
    ],
  }
}

export const PAGE_TOURS: Record<string, PageTourDefinition> = {
  home: {
    key: 'home',
    label: 'Home Overview',
    steps: [
      {
        id: 'home-hero',
        selector: '[data-tour="hero-cta"]',
        title: 'Quick Shortcuts',
        description:
          'Start with Student Hub, Portal Guides, Student Voice, or Safety Alert right from these top action cards.',
        placement: 'left',
      },
      {
        id: 'home-stats',
        selector: '[aria-label="Faculty at a glance"]',
        title: 'Live Faculty Numbers',
        description:
          'Drag or tap these live cards to view current counts for FBAS departments, degree programmes, academic staff, and notices.',
        placement: 'top',
      },
      {
        id: 'home-announcements',
        selector: '#announcements-heading',
        title: 'Latest Announcements',
        description:
          'All Faculty and BASSA updates sync here live without needing to refresh the page.',
        placement: 'bottom',
      },
    ],
  },

  start: {
    key: 'start',
    label: 'Student Hub Tour',
    steps: [
      {
        id: 'start-downloads',
        selector: '#downloads-heading',
        title: 'Download Point',
        description:
          'Grab PowerPoint portal slides, the IT/SIWES defense deck, First-Week PDF, and the BASSA Constitution here.',
        placement: 'bottom',
      },
      {
        id: 'start-formats',
        selector: '[aria-label="Portal guide learning format"]',
        title: 'Learn in 3 Formats',
        description:
          'Switch between Text Guide, PowerPoint Slides, and Video Guides for UAT portal registration and fee clearance.',
        placement: 'bottom',
      },
      {
        id: 'start-it',
        selector: '#it-defense',
        title: 'IT & SIWES Defense Tips',
        description:
          'Read real industrial training experiences and defense tips shared by graduating 400L students.',
        placement: 'bottom',
      },
    ],
  },

  publications: {
    key: 'publications',
    label: 'Public Information Wall',
    steps: [
      {
        id: 'pub-filter',
        selector: '[aria-label="Filter public information"]',
        title: 'Search & Filter Bills',
        description:
          'Search school circulars, association bills, student organisation flyers, or campus event videos by category.',
        placement: 'bottom',
      },
      {
        id: 'pub-bell',
        selector: '[data-tour="notifications"]',
        title: 'Instant Pop-Up Alerts',
        description:
          'Whenever Software Admins upload a new circular or flyer, you receive an instant alert notification here.',
        placement: 'right',
      },
    ],
  },

  departments: {
    key: 'departments',
    label: 'Academic Departments',
    steps: [
      {
        id: 'dept-grid',
        selector: '#departments-heading',
        title: 'All 10 FBAS Departments',
        description:
          'Choose any department card to open its B.Sc. programmes, lecturer list, and Head of Department contact details.',
        placement: 'bottom',
      },
    ],
  },

  executives: {
    key: 'executives',
    label: 'Executive Council',
    steps: [
      {
        id: 'exec-cards',
        selector: 'main h2, .exec-card',
        title: 'Current Executive Council',
        description:
          'Tap any executive portrait to magnify or swipe between officers, and use Contact to call or message on WhatsApp.',
        placement: 'bottom',
      },
    ],
  },

  voting: {
    key: 'voting',
    label: 'Voting Portal Tour',
    steps: [
      {
        id: 'voting-tabs',
        selector: '[data-tour="voting-tabs"]',
        title: 'Ballots & Nominations',
        description:
          'Switch between active Elections & Ballots and your submitted Candidate Applications & Screening status.',
        placement: 'bottom',
      },
      {
        id: 'voting-sections',
        selector: '[aria-label="Elections and voting section"]',
        title: 'Vote Safely Once',
        description:
          'Select Faculty, Departmental, Senate, or Class Rep elections. Live vote counts stay hidden until Electoral Admin publishes results.',
        placement: 'top',
      },
    ],
  },

  showcase: {
    key: 'showcase',
    label: 'Student App Store Tour',
    steps: [
      {
        id: 'showcase-tabs',
        selector: '[data-tour="showcase-bar"]',
        title: 'App Store & Creatives',
        description:
          'Switch between Student App Store and Meet the Creatives, or search tools and creators across the Faculty.',
        placement: 'bottom',
      },
      {
        id: 'showcase-submit',
        selector: '[data-tour="showcase-submit"]',
        title: 'Submit Your App or Brand',
        description:
          'Built an app, website, or creative brand? Submit your APK, link, or social handles for admin review right here.',
        placement: 'bottom',
      },
      {
        id: 'showcase-shelves',
        selector: '[data-tour="showcase-shelves"]',
        title: 'Explore Store Shelves',
        description:
          'Click any app tile for full details, downloads, and upvotes, or flip pages using the shelf arrow buttons.',
        placement: 'top',
      },
    ],
  },

  voice: {
    key: 'voice',
    label: 'Student Voice Tour',
    steps: [
      {
        id: 'voice-composer',
        selector: '[data-tour="voice-composer"]',
        title: 'Social-Style Composer',
        description:
          'Write a suggestion, idea, campus post, or complaint just like a social post—with optional public Campus Blog sharing.',
        placement: 'bottom',
      },
      {
        id: 'voice-actions',
        selector: '[data-tour="voice-actions"]',
        title: 'Add Pictures or Go Anonymous',
        description:
          'Attach a campus photo, toggle between posting under your name or anonymously, and track every post later from your Profile.',
        placement: 'top',
      },
      {
        id: 'voice-feed',
        selector: '#voice-feed-heading',
        title: 'Live Campus Blog Feed',
        description:
          'Public suggestions and stories from peers update here automatically alongside the full Campus Blog.',
        placement: 'top',
      },
    ],
  },

  alert: {
    key: 'alert',
    label: 'Safety Alert Tour',
    steps: [
      {
        id: 'alert-privacy',
        selector: '[aria-label="Confidentiality and protection notice"]',
        title: 'Anonymous by Default',
        description:
          'Report physical or cyber bullying, extortion, threats, or lecturer harassment safely without exposing your identity.',
        placement: 'bottom',
      },
      {
        id: 'alert-tabs',
        selector: '[aria-label="Safety Alert sections"]',
        title: 'Report, Track & Official Fees',
        description:
          'Switch tabs to file an urgent report, track an existing Alert ID, or check verified fee schedules to avoid scams.',
        placement: 'bottom',
      },
    ],
  },

  tutorials: {
    key: 'tutorials',
    label: 'Portal Guides & FAQ',
    steps: [
      {
        id: 'guides-search',
        selector: '#guide-search',
        title: 'Search Step-by-Step Guides',
        description:
          'Search guides by topic such as fees, registration, or results, or filter with the topic buttons below.',
        placement: 'bottom',
      },
      {
        id: 'guides-faq',
        selector: '#portal-faq-heading',
        title: 'UAT Portal FAQ (my.uat.edu.ng)',
        description:
          'Expand any question here for clear answers on Microsoft Authenticator sign-in, clearance stages, hostels, and course forms.',
        placement: 'top',
      },
    ],
  },

  blog: {
    key: 'blog',
    label: 'Campus Blog Tour',
    steps: [
      {
        id: 'blog-cats',
        selector: '[aria-label="Filter by category"]',
        title: 'Browse Campus Voices & News',
        description:
          'Read posts from fellow students and BASSA editors by category, or tap Share a Post to publish from Student Voice.',
        placement: 'bottom',
      },
    ],
  },

  account: {
    key: 'account',
    label: 'Your Profile Tour',
    steps: [
      {
        id: 'acct-header',
        selector: '[aria-label="Profile header"]',
        title: 'Cover & Profile Card',
        description:
          'Personalize your profile with a custom background cover image, avatar photo, and verify your matric & branch badges.',
        placement: 'bottom',
      },
      {
        id: 'acct-tabs',
        selector: '[aria-label="Profile sections"]',
        title: 'Manage Posts, Details & Security',
        description:
          'Open "My Posts & Voice" to see every suggestion and blog post you created, or switch tabs to edit your bio and password.',
        placement: 'bottom',
      },
    ],
  },

  control: {
    key: 'control',
    label: 'Control Center Tour',
    steps: [
      {
        id: 'ctrl-branches',
        selector: '[aria-label="Admin branches"]',
        title: 'Role-Based Admin Branches',
        description:
          'Switch between your authorized admin workspaces (Creative, Alert, Electoral, or Software Super Admin).',
        placement: 'bottom',
      },
      {
        id: 'ctrl-metrics',
        selector: '[aria-label="Branch live counts"]',
        title: 'Live Branch Counts',
        description:
          'Monitor open safety reports, pending app approvals, elections, and public bills updated in real time.',
        placement: 'bottom',
      },
    ],
  },
}
