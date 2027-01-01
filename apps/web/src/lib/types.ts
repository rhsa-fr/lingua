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

export interface LessonBlockView {
  block_type: string;
  text: string | null;
}

export interface ExerciseOptionView {
  id: string;
  label: string;
  sort_order: number;
}

export interface ExerciseView {
  id: string;
  exercise_type: string;
  prompt: string;
  points: number;
  options: ExerciseOptionView[];
}

export interface LessonView {
  id: string;
  course_id: string;
  title: string;
  summary: string | null;
  estimated_minutes: number;
  blocks: LessonBlockView[];
  exercises: ExerciseView[];
}

export interface AnswerInput {
  exercise_id: string;
  selected_option_id?: string | null;
  text?: string | null;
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
