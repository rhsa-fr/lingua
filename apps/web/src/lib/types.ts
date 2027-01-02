//! DTO shapes mirrored from `crates/api-contracts/src/lib.rs`.
//! Keep this file in sync with the Rust contract; breaking API changes should
//! surface here as type errors.

export interface Page<T> {
  items: T[];
  page: number;
  page_size: number;
  total: number;
}

export interface ProblemDetails {
  code: string;
  title: string;
  status: number;
  detail: string;
  errors?: Record<string, string[]>;
  request_id?: string;
}

export interface TokenPair {
  access_token: string;
  refresh_token: string;
  access_expires_at: string;
  refresh_expires_at: string;
}

export interface UserView {
  id: string;
  email: string;
  display_name: string;
  status: string;
  created_at: string;
}

export interface LoginRequest {
  email: string;
  password: string;
  device_label?: string | null;
}

export interface RegisterRequest {
  email: string;
  password: string;
  display_name: string;
}

export interface EmailRequest {
  email: string;
}

export interface VerifyEmailRequest {
  token: string;
}

export interface ResetPasswordRequest {
  token: string;
  new_password: string;
}

export interface MessageView {
  message: string;
}

// ── Profile DTOs ────────────────────────────────────────────────────────────

export interface ProfileView {
  id: string;
  email: string;
  status: string;
  display_name: string;
  bio: string | null;
  country_code: string | null;
  birth_year: number | null;
  timezone: string;
  daily_goal_minutes: number;
  new_cards_per_day: number;
  review_cards_per_day: number;
  ui_locale: string;
  theme: string;
  reduced_motion: boolean;
  audio_autoplay: boolean;
  show_romanization: boolean;
  created_at: string;
}

export interface UpdateProfileRequest {
  display_name: string;
  bio?: string | null;
  country_code?: string | null;
  birth_year?: number | null;
  timezone: string;
  daily_goal_minutes: number;
  new_cards_per_day: number;
  review_cards_per_day: number;
  ui_locale: string;
  theme: string;
  reduced_motion: boolean;
  audio_autoplay: boolean;
  show_romanization: boolean;
}

export interface ChangePasswordRequest {
  current_password: string;
  new_password: string;
}

// ── Catalog & learning DTOs ────────────────────────────────────────────────

export interface LanguageView {
  id: string;
  code: string;
  name_en: string;
  name_native: string;
  text_direction: string;
  sort_order: number;
}

export interface CourseView {
  id: string;
  language_id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  estimated_minutes: number | null;
  lesson_count: number;
  enrolled: boolean;
  completed_lessons: number;
  progress_basis_points: number;
}

export interface LessonSummaryView {
  id: string;
  slug: string;
  title: string;
  estimated_minutes: number;
  completed: boolean;
}

export interface UnitView {
  id: string;
  slug: string;
  title: string;
  lessons: LessonSummaryView[];
}

export interface CourseDetailView {
  course: CourseView;
  units: UnitView[];
}

export interface VocabularyItemView {
  id: string;
  term: string;
  reading: string | null;
  romanization: string | null;
  part_of_speech: string | null;
  definition: string;
  definition_locale: string;
  example_sentence: string | null;
  example_translation: string | null;
  illustration_key: string | null;
}

export interface LessonBlockView {
  block_type: string;
  text: string | null;
  illustration_key: string | null;
  vocabulary: VocabularyItemView[];
}

export interface ExerciseOptionView {
  id: string;
  label: string;
  sort_order: number;
}

export interface OrderTokenView {
  id: string;
  label: string;
}

export interface MatchPairItemView {
  id: string;
  label: string;
}

export interface ExerciseView {
  id: string;
  exercise_type: string;
  prompt: string;
  points: number;
  options: ExerciseOptionView[];
  tokens: OrderTokenView[];
  pairs_left: MatchPairItemView[];
  pairs_right: MatchPairItemView[];
}

export interface LessonView {
  id: string;
  course_id: string;
  title: string;
  summary: string | null;
  estimated_minutes: number;
  language_code: string;
  text_direction: string;
  blocks: LessonBlockView[];
  exercises: ExerciseView[];
}

export interface PairAnswer {
  left_id: string;
  right_id: string;
}

export interface AnswerInput {
  exercise_id: string;
  selected_option_id?: string | null;
  text?: string | null;
  tokens?: string[];
  pairs?: PairAnswer[];
}

export interface SubmitAttemptRequest {
  answers: AnswerInput[];
}

export interface ExerciseResultView {
  exercise_id: string;
  is_correct: boolean;
  awarded_percent: number;
  feedback: string;
  correct_option_id: string | null;
  correct_tokens: string[];
  correct_pairs: PairAnswer[];
}

export interface EnrollmentView {
  id: string;
  course_id: string;
  course_title: string;
  course_slug: string;
  language_code: string;
  status: string;
  completed_lessons: number;
  total_lessons: number;
  progress_basis_points: number;
  last_activity_at: string | null;
}

export interface AttemptResultView {
  attempt_id: string;
  points: number;
  max_points: number;
  score_basis_points: number;
  passed: boolean;
  xp_earned: number;
  correct_count: number;
  total_exercises: number;
  exercises: ExerciseResultView[];
  enrollment: EnrollmentView | null;
  total_xp: number;
  level: number;
  current_streak_days: number;
  longest_streak_days: number;
}

export interface StreakView {
  current_days: number;
  longest_days: number;
  last_activity_date: string | null;
}

export interface MyProgressView {
  total_xp: number;
  level: number;
  xp_today: number;
  daily_goal_xp: number;
  streak: StreakView;
  enrollments: EnrollmentView[];
}

// ── Vocabulary & review DTOs ────────────────────────────────────────────────

export interface ReviewCardView {
  id: string;
  vocabulary_entry_id: string;
  term: string;
  reading: string | null;
  romanization: string | null;
  part_of_speech: string | null;
  definition: string;
  definition_locale: string;
  example_sentence: string | null;
  example_translation: string | null;
  language_code: string;
  language_name: string | null;
  text_direction: string;
  illustration_key: string | null;
  ease_factor: number;
  interval_days: number;
  repetitions: number;
  lapses: number;
  due_at: string;
}

export interface ReviewSummaryView {
  due_count: number;
  total_cards: number;
  suspended_cards: number;
  reviewed_today: number;
  daily_limit: number;
}

export type ReviewGradeInput = "again" | "hard" | "good" | "easy";

export interface GradeReviewRequest {
  grade: ReviewGradeInput;
  response_ms?: number | null;
}

export interface ReviewResultView {
  card_id: string;
  grade: ReviewGradeInput;
  ease_factor: number;
  interval_days: number;
  repetitions: number;
  lapses: number;
  due_at: string;
  reviewed_today: number;
  due_count: number;
}
