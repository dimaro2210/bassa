// Shapes returned by the Django API (backend/faculty/serializers.py).
// Keep the two files in step when either changes.

export interface DepartmentRef {
  name: string
  slug: string
}

export interface StaffSummary {
  id: number
  display_name: string
  position: string
  is_hod: boolean
  department: DepartmentRef | null
  photo_url: string | null
}

export interface StaffDetail extends StaffSummary {
  official_email: string
  official_phone: string
  tenure_start: string | null
  tenure_end: string | null
  bio: string
}

export interface Programme {
  id: number
  name: string
  award: string
  duration_years: number
}

export interface DepartmentSummary {
  name: string
  slug: string
  /** The department's two numbers in a matric number, when known. */
  matric_code: string
  short_description: string
  hod: StaffSummary | null
  staff_count: number
  programme_count: number
}

export interface DepartmentDetail {
  name: string
  slug: string
  short_description: string
  overview: string
  contact_email: string
  contact_phone: string
  office_location: string
  hod: StaffSummary | null
  programmes: Programme[]
  staff: StaffSummary[]
}

export interface FacultyProfile {
  name: string
  association_name: string
  tagline: string
  overview: string
  vision: string
  mission: string
  dean_name: string
  dean_message: string
  dean_photo_url: string | null
  updated_at: string
}

export interface HistoryEvent {
  id: number
  year: number
  title: string
  description: string
}

export interface FacultyResponse {
  profile: FacultyProfile
  history: HistoryEvent[]
}

export interface Announcement {
  id: number
  title: string
  body: string
  published_at: string
}

export interface Constitution {
  title: string
  version_label: string
  version_date: string
  file_url: string | null
  table_of_contents: { title: string; page: number }[]
}

export interface HubStats {
  departments: number
  programmes: number
  staff: number
  announcements: number
}

export interface SearchResponse {
  query: string
  guides: GuideSummary[]
  leaders: LeaderRef[]
  posts: PostSummary[]
  departments: DepartmentSummary[]
  staff: StaffSummary[]
  announcements: Announcement[]
}

export interface Fee {
  id: number
  name: string
  applies_to: string
  amount_naira: string
  notes: string
}

export interface FeeSchedule {
  session_label: string
  effective_date: string
  source: string
  verified_by: string
  last_verified: string
  is_sample: boolean
  fees: Fee[]
}

export interface PaymentChannel {
  id: number
  name: string
  description: string
  url: string
}

export interface RedFlag {
  id: number
  title: string
  explanation: string
}

export interface ScamAwareness {
  schedule: FeeSchedule | null
  channels: PaymentChannel[]
  red_flags: RedFlag[]
}

export type SafetyCategory =
  | 'PHYSICAL_BULLYING'
  | 'CYBER_BULLYING'
  | 'THREAT_INTIMIDATION'
  | 'CHEATED_EXTORTION'
  | 'LECTURER_MISCONDUCT'
  | 'OTHER_SAFETY'

export type SafetyUrgency = 'STANDARD' | 'URGENT'

export type AccusedRole =
  | 'FELLOW_STUDENT'
  | 'LECTURER_STAFF'
  | 'GROUP_OR_OUTSIDER'
  | 'PREFER_NOT_TO_SAY'

export type SafetyReportStatusCode = 'RECEIVED' | 'UNDER_REVIEW' | 'ACTION_TAKEN' | 'CLOSED'

export interface SafetyReportReceipt {
  tracking_id: string
  category: SafetyCategory
  category_label: string
  urgency: SafetyUrgency
  urgency_label: string
  created_at: string
}

export interface SafetyReportStatus {
  tracking_id: string
  category: SafetyCategory
  category_label: string
  urgency: SafetyUrgency
  urgency_label: string
  status: SafetyReportStatusCode
  status_label: string
  public_response: string
  created_at: string
  updated_at: string
}

// ---------- Public Information & Digital Noticeboard (backend/publications/serializers.py) ----------

export type PublisherType = 'SCHOOL' | 'ASSOCIATION' | 'ORGANISATION' | 'BRAND' | 'STUDENT'
export type PublicationMediaKind = 'TEXT' | 'IMAGE' | 'VIDEO'

export interface PublicPublication {
  id: number
  title: string
  slug: string
  publisher_type: PublisherType
  publisher_type_label: string
  publisher_name: string
  summary: string
  media_kind: PublicationMediaKind
  media_kind_label: string
  /** The first photo. */
  image_url: string | null
  /** Every photo. */
  images: string[]
  /** How many photos show in the feed: 2 to 6. */
  grid: number
  video_url: string | null
  /** When a student's video goes. */
  video_until: string | null
  /** The name of a place, or empty. */
  location: string
  external_link: string
  is_pinned: boolean
  is_sample: boolean
  is_published: boolean
  /** The title was made from the text, so it is not shown as a heading. */
  auto_title: boolean
  is_official: boolean
  author_avatar_url: string | null
  /** The poster's username. BASSA's own on official posts. */
  author_handle: string | null
  /** Whether the reader follows the poster. */
  author_followed: boolean
  /** The @names in the text that belong to someone. */
  mentions: string[]
  is_mine: boolean
  /** How many people saw it. Only on your own posts. */
  views: number | null
  /** You hid it yourself, and can show it again. */
  hidden_by_author: boolean
  edited_at: string | null
  published_at: string
  social: PublicationSocial
}

/** Public numbers, also pushed live to every open page. */
export interface PublicationCounts {
  id: number
  like_count: number
  comment_count: number
  last_comment_id: number
}

/** The numbers plus what the signed-in person did. */
export interface PublicationSocial extends PublicationCounts {
  liked: boolean
  saved: boolean
}

export interface PublicationComment {
  id: number
  author_name: string
  author_avatar_url: string | null
  author_handle: string | null
  mentions: string[]
  body: string
  created_at: string
  can_delete: boolean
}

/** GET /people/<handle>/ : only what other members may see. */
export interface PersonProfile {
  handle: string
  name: string
  avatar_url: string | null
  cover_url: string | null
  bio: string
  department: string
  level: string
  joined: string
  post_count: number
  follower_count: number
  following_count: number
  is_following: boolean
  follows_me: boolean
  /** BASSA's own profile. */
  is_official: boolean
  is_me: boolean
}

/** GET /people/<handle>/followers/ and /following/ */
export interface PeopleListResponse {
  results: { handle: string; name: string; avatar_url: string | null; is_following: boolean; is_me: boolean }[]
}

/** GET /auth/notices/ : new followers, and how many people opened my profile (never who). */
export interface PeopleNotices {
  unread: number
  notices: { id: number; kind: string; text: string; link: string; in_admin: boolean; is_read: boolean; created_at: string }[]
  invitations: AdminInvitation[]
  visits: { count: number; last_at: string; is_read: boolean } | null
  followers: { id: number; name: string; handle: string | null; is_read: boolean; created_at: string }[]
}

/** One line in the list that opens after # or @. */
export interface TagSuggestion {
  value: string
  label: string
  avatar_url: string | null
}

export interface MentionNotice {
  id: number
  by: string
  in_comment: boolean
  text: string
  slug: string
  is_read: boolean
  created_at: string
}

export interface MentionsResponse {
  unread: number
  results: MentionNotice[]
}

export interface PublicationCommentsResponse {
  results: PublicationComment[]
  has_more: boolean
}

export interface NewCommentResponse {
  comment: PublicationComment
  social: PublicationSocial
}

export interface PublicationDetailResponse extends PublicPublication {
  can_manage: boolean
  more: PublicPublication[]
}

export interface PublicationListResponse {
  latest_id: number
  has_more: boolean
  can_manage: boolean
  results: PublicPublication[]
}

export interface PublicationNotificationsResponse {
  latest_id: number
  items: PublicPublication[]
}

// ---------- Leadership (backend/leadership/serializers.py) ----------

export interface LeaderRef {
  id: number
  full_name: string
  department: string | null
  level: string
  photo_url: string | null
  phone: string
  whatsapp: string
}

export interface OfficeRef {
  name: string
  slug: string
}

export interface Tenure {
  id: number
  office: OfficeRef
  leader: LeaderRef
  session_label: string
  start_date: string
  end_date: string | null
  is_current: boolean
  philosophy: string
}

export interface CurrentOffice {
  name: string
  slug: string
  description: string
  current: Tenure | null
}

export interface OfficeHistory {
  name: string
  slug: string
  description: string
  is_active: boolean
  history: Tenure[]
}

export interface LeaderDetail extends LeaderRef {
  bio: string
  tenures: Tenure[]
}

export interface Alumnus {
  id: number
  full_name: string
  department: DepartmentRef | null
  graduation_year: number
  current_role: string
  organization: string
  former_office: string
  advice: string
  photo_url: string | null
  phone: string
  whatsapp: string
  linkedin_url: string
  is_featured: boolean
  is_sample: boolean
}

export interface AlumniDirectoryResponse {
  years: number[]
  results: Alumnus[]
}

// ---------- Auth (backend/accounts/views.py) ----------

export interface StudentProfileInfo {
  matric_number: string
  department: string | null
  department_name: string | null
  level: string
  email_verified?: boolean
}

export type AdminBranch = 'software' | 'creative' | 'alert' | 'electoral'

export type Me =
  | { authenticated: false }
  | {
      authenticated: true
      id?: number
      username?: string
      /** The public @name. */
      handle?: string
      name: string
      email: string
      roles: string[]
      is_superuser?: boolean
      can_open_admin: boolean
      can_open_control?: boolean
      admin_branches?: AdminBranch[]
      membership?: Membership
      must_change_password?: boolean
      /** This device must give an emailed code before the admin page opens. */
      admin_code_needed?: boolean
      email_verified?: boolean
      branch_title?: string
      avatar_url?: string | null
      cover_url?: string | null
      bio?: string
      phone?: string
      whatsapp?: string
      date_joined?: string | null
      student?: StudentProfileInfo
    }

export interface ProfileVoicePost {
  id: number
  tracking_id: string
  category: FeedbackCategory
  category_label: string
  message: string
  image_url: string | null
  status: FeedbackStatusCode
  status_label: string
  public_response: string
  shared_to_blog: boolean
  blog_slug: string | null
  created_at: string
}

export interface ProfileBlogPost {
  id: number
  title: string
  slug: string
  excerpt: string
  category_name: string
  cover_url: string | null
  status: string
  status_label: string
  published_at: string | null
  created_at: string
}

export interface ProfileSummaryResponse {
  profile: Me
  summary: {
    votes_cast: number
    applications_count: number
    projects_count: number
    creatives_count: number
    voice_count?: number
    blog_posts_count?: number
  }
  voice_posts: ProfileVoicePost[]
  blog_posts: ProfileBlogPost[]
  applications: {
    id: number
    position_title: string
    election_title: string
    payment_status: string
    screening_status: string
    created_at: string
  }[]
  projects: {
    id: number
    title: string
    category_label: string
    status: string
    status_label: string
    created_at: string
  }[]
  creatives: {
    id: number
    brand_name: string
    craft_label: string
    status: string
    status_label: string
    created_at: string
  }[]
}

/** Whether an account belongs to a BASSA member. Separate from admin roles. */
export interface Membership {
  status: 'UNVERIFIED' | 'PENDING_REVIEW' | 'VERIFIED_BASSA_MEMBER' | 'REJECTED' | 'ALUMNI'
  label: string
  matric_number: string
  reason: string
  decided_at: string | null
}

export interface MemberRow {
  id: number
  name: string
  email: string
  matric_number: string
  department: string
  level: string
  status: Membership['status']
  status_label: string
  method: string
  reason: string
  requested_at: string | null
  decided_at: string | null
  decided_by: string
  /** While waiting: what the official student list says. */
  list_says: string
}

export interface MembersResponse {
  counts: Record<'waiting' | 'verified' | 'alumni' | 'refused' | 'guests', number>
  list_size: number
  results: MemberRow[]
  has_more: boolean
}

/** An admin role offered to the signed-in person. */
export interface AdminInvitation {
  id: number
  role: string
  does: string
  invited_by: string
  expires_at: string
  created_at: string
  is_read: boolean
}

/** The same offer, as the Super admin who sent it sees it. */
export interface SentInvitation {
  id: number
  name: string
  email: string
  role: string
  has_account: boolean
  created_at: string
  expires_at: string
}

export interface PersonToInvite {
  id: number
  name: string
  email: string
  avatar_url: string | null
}

export interface AdminAccountRecord {
  id: number
  username: string
  email: string
  full_name: string
  branch: 'CREATIVE_ADMIN' | 'ALERT_ADMIN' | 'ELECTORAL_ADMIN' | 'SUPER_ADMIN'
  branch_label: string
  branch_title: string
  branches: AdminBranch[]
  is_active: boolean
  is_superuser: boolean
  must_change_password: boolean
  /** Their personal account, so nobody else may set its password. */
  own_account: boolean
  temp_password_issued_at: string | null
  last_login: string | null
  date_joined: string
  email_sent?: boolean
  email_error?: string | null
  temporary_password?: string
}

export interface StudentAccount {
  id: number
  name: string
  email: string
  /** BASSA or Non-BASSA, in the words people see. */
  kind: string
  matric_number: string
  department: string
  level: string
  email_verified: boolean
  is_active: boolean
  is_flagged: boolean
  date_joined: string
  last_seen: string | null
  is_online: boolean
  post_count: number
  comment_count: number
}

export interface StudentListResponse {
  total: number
  page: number
  pages: number
  departments: { id: number; name: string }[]
  results: StudentAccount[]
}

/** One thing that happened, on a person's admin page. */
export interface AccountEvent {
  at: string
  kind: string
  title: string
  text: string
  slug: string
  by: string
}

export interface StudentAccountDetail extends StudentAccount {
  handle: string | null
  avatar_url: string | null
  bio: string
  phone: string
  whatsapp: string
  flag: { text: string; by: string; at: string } | null
  numbers: Record<string, number>
  timeline: AccountEvent[]
}

/** A floating announcement. */
export interface Commercial {
  id: number
  title: string
  text: string
  image_url: string | null
  video_url: string | null
  button: string
  link: string
  often: 'ONCE' | 'DAILY' | 'ALWAYS'
}

export interface ManagedCommercial extends Commercial {
  audience: 'EVERYONE' | 'BASSA' | 'NON_BASSA'
  starts_at: string
  ends_at: string | null
  is_on: boolean
  views: number
  taps: number
  created_at: string
}

/** One box in a Site records form, as the server describes it. */
export interface RecordField {
  name: string
  label: string
  help: string
  kind: 'text' | 'longtext' | 'email' | 'url' | 'number' | 'date' | 'yesno' | 'choice' | 'image' | 'file'
  required: boolean
  max_length: number | null
  default: unknown
  choices: { value: number; label: string }[] | null
}

export interface RecordRow {
  id: number
  title: string
  subtitle: string
  values: Record<string, unknown>
}

export interface RecordListResponse {
  label: string
  singular: string
  can_add: boolean
  fields: RecordField[]
  total: number
  results: RecordRow[]
}

export interface RecordTypesResponse {
  results: { key: string; label: string; count: number }[]
}

export interface AuditRow {
  id: number
  action: string
  object_type: string
  object_id: string
  actor: string
  created_at: string
}

export interface DashboardStatus {
  label: string
  tone: 'good' | 'bad' | 'wait' | 'off'
}

export interface DashboardChart {
  title: string
  subtitle: string
  /** The Monday each week starts on. */
  weeks: string[]
  series: { name: string; values: number[] }[]
}

export interface DashboardTable {
  title: string
  section: string
  columns: string[]
  rows: {
    id: number | string
    cells: (string | number)[]
    status?: DashboardStatus
    /** Activity rows say what happened as a code. */
    action?: string
    object_type?: string
    date: string
  }[]
  empty: string
}

/** GET /control/dashboard/<branch>/ */
export interface DashboardResponse {
  main: {
    label: string
    value: number
    note: string
    parts: { label: string; value: number; section: string; filter?: string }[]
  }
  tiles: { label: string; value: number; note: string; section: string; area?: string }[]
  chart: DashboardChart
  progress: { label: string; value: number; total: number; section: string }
  side: { title: string; section: string; items: { title: string; note: string; status: DashboardStatus }[]; empty: string }
  table: DashboardTable
}

// ---------- Elections & Voting (backend/elections/serializers.py) ----------

export type ElectionType = 'FACULTY' | 'DEPARTMENTAL' | 'SENATE' | 'CLASS_REP'

export interface ElectionConfigInfo {
  faculty_bank_name: string
  faculty_account_name: string
  faculty_account_number: string
  electoral_rules: string
  paystack_enabled: boolean
  paystack_public_key: string
}

export interface ElectionSummary {
  id: number
  title: string
  slug: string
  election_type: ElectionType
  election_type_label: string
  session_label: string
  description: string
  nominations_open: boolean
  voting_open: boolean
  show_results: boolean
  starts_at: string | null
  ends_at: string | null
  position_count: number
  candidate_count: number
  total_votes_cast: number
}

export interface BallotCandidate {
  id: number
  full_name: string
  department_name: string | null
  student_class: string
  office_status: 'NONE' | 'PAST' | 'CURRENT'
  prior_office_details: string
  reasons_to_apply: string
  photo_url: string | null
  /** null until the Electoral Admin publishes results */
  vote_count: number | null
}

export interface ElectoralPosition {
  id: number
  title: string
  description: string
  department_slug: string | null
  department_name: string | null
  level_requirement: string
  min_cgpa: string
  form_fee_naira: string
  rules: string
  candidates: BallotCandidate[]
  total_votes: number
  voted_candidate_id: number | null
}

export interface ElectionDetail {
  id: number
  title: string
  slug: string
  election_type: ElectionType
  election_type_label: string
  session_label: string
  description: string
  nominations_open: boolean
  voting_open: boolean
  show_results: boolean
  starts_at: string | null
  ends_at: string | null
  positions: ElectoralPosition[]
}

export interface ElectionsHubResponse {
  config: ElectionConfigInfo
  elections: ElectionSummary[]
}

export interface CandidateApplicationRecord {
  id: number
  position: number
  position_title: string
  election_title: string
  election_type: ElectionType
  full_name: string
  matric_number: string
  department_name: string | null
  student_class: string
  cgpa: string
  office_status: 'NONE' | 'PAST' | 'CURRENT'
  office_status_label: string
  prior_office_details: string
  reasons_to_apply: string
  accepted_rules: boolean
  payment_method: 'PAYSTACK' | 'BANK_TRANSFER'
  payment_method_label: string
  payment_reference: string
  amount_naira: string
  payment_status: 'PENDING' | 'PAID' | 'FAILED'
  payment_status_label: string
  paid_to_account: string
  screening_status: 'PENDING' | 'APPROVED' | 'REJECTED'
  screening_status_label: string
  screening_notes: string
  created_at: string
}

// ---------- Student Voice (backend/feedback/serializers.py) ----------

export type FeedbackCategory = 'IDEA' | 'SUGGESTION' | 'COMPLAINT' | 'OTHER'
export type FeedbackStatusCode = 'RECEIVED' | 'UNDER_REVIEW' | 'RESPONDED' | 'CLOSED'

export interface FeedbackReceipt {
  tracking_id: string
  category: FeedbackCategory
  category_label: string
  target_hours: number
  response_due_by: string
  image_url?: string | null
  shared_to_blog?: boolean
  blog_slug?: string | null
}

export interface FeedbackStatus {
  tracking_id: string
  category: FeedbackCategory
  category_label: string
  status: FeedbackStatusCode
  status_label: string
  public_response: string
  created_at: string
  updated_at: string
  response_due_by: string
}

// ---------- Portal guides (backend/guides/serializers.py) ----------

export interface GuideSummary {
  title: string
  slug: string
  summary: string
  category: string
  category_label: string
  owner: string | null
  last_verified_at: string | null
  is_stale: boolean
  is_sample: boolean
  step_count: number | null
}

export interface GuideStep {
  id: number
  title: string
  body: string
  screenshot_url: string | null
  screenshot_alt: string
}

export interface GuideDetail extends GuideSummary {
  steps: GuideStep[]
  already_voted: boolean
}

export interface GuideList {
  categories: { value: string; label: string }[]
  guides: GuideSummary[]
}

// ---------- Blog (backend/blog/serializers.py) ----------

export interface BlogCategory {
  name: string
  slug: string
}

export interface PostSummary {
  title: string
  slug: string
  excerpt: string
  category: BlogCategory
  author: string
  author_avatar_url?: string | null
  author_subtitle?: string
  author_handle?: string | null
  is_mine?: boolean
  is_student_post?: boolean
  published_at: string | null
  cover_url: string | null
  cover_alt: string
  is_sample: boolean
}

export interface PostDetail extends PostSummary {
  paragraphs: string[]
  related: PostSummary[]
}

export interface PostPage {
  categories: BlogCategory[]
  results: PostSummary[]
  page: number
  pages: number
  count: number
}

// ---------- Showcase: Student Apps & Meet Creatives (backend/showcase/serializers.py) ----------

export interface StudentProject {
  id: number
  title: string
  tagline: string
  description: string
  category: 'WEB' | 'MOBILE' | 'AI_DATA' | 'SCIENCE' | 'OTHER'
  category_label: string
  builder_name: string
  department: DepartmentRef | null
  student_level: string
  tech_stack: string
  live_url: string
  download_url: string
  download_file_url: string | null
  source_url: string
  contact_whatsapp: string
  icon_url: string | null
  banner_url: string | null
  recommend_count: number
  user_recommended: boolean
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  status_label: string
  is_featured: boolean
  is_sample: boolean
  created_at: string
}

export interface CreativeProfile {
  id: number
  full_name: string
  brand_name: string
  craft: 'GRAPHIC_DESIGN' | 'PHOTOGRAPHY' | 'VIDEO_EDITING' | 'CONTENT_CREATION' | 'FASHION' | 'UI_UX' | 'OTHER'
  craft_label: string
  department: DepartmentRef | null
  student_level: string
  bio: string
  avatar_url: string | null
  tiktok_handle: string
  instagram_handle: string
  youtube_url: string
  x_handle: string
  portfolio_url: string
  whatsapp: string
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  status_label: string
  is_featured: boolean
  is_sample: boolean
  created_at: string
}

export interface ShowcaseHubResponse {
  app_categories: { value: string; label: string }[]
  creative_crafts: { value: string; label: string }[]
  projects: StudentProject[]
  creatives: CreativeProfile[]
}

export interface MyShowcaseSubmissions {
  projects: StudentProject[]
  creatives: CreativeProfile[]
}

/** The signed-in person, once we know there is one. */
export type SignedInMe = Extract<Me, { authenticated: true }>

/** A message I sent from Help and support. */
export interface MyHelpMessage {
  id: number
  topic: string
  message: string
  reply: string
  replied_at: string | null
  created_at: string
}

export interface HelpRow extends MyHelpMessage {
  name: string
  email: string
  handle: string | null
  replied_by: string
}

export interface ReportRow {
  id: number
  person_id: number
  person: string
  person_handle: string | null
  person_active: boolean
  reporter: string
  reporter_handle: string | null
  reason: string
  details: string
  post: { slug: string; title: string } | null
  status: 'OPEN' | 'SUSPENDED' | 'WARNED' | 'DISMISSED'
  status_label: string
  note: string
  handled_by: string
  handled_at: string | null
  created_at: string
}
