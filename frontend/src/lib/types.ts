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

// ---------- Leadership (backend/leadership/serializers.py) ----------

export interface LeaderRef {
  id: number
  full_name: string
  department: string | null
  photo_url: string | null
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

// ---------- Auth (backend/accounts/views.py) ----------

export type Me =
  | { authenticated: false }
  | { authenticated: true; name: string; email: string; roles: string[]; can_open_admin: boolean }

// ---------- Student Voice (backend/feedback/serializers.py) ----------

export type FeedbackCategory = 'IDEA' | 'SUGGESTION' | 'COMPLAINT' | 'OTHER'
export type FeedbackStatusCode = 'RECEIVED' | 'UNDER_REVIEW' | 'RESPONDED' | 'CLOSED'

export interface FeedbackReceipt {
  tracking_id: string
  category: FeedbackCategory
  category_label: string
  target_hours: number
  response_due_by: string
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
